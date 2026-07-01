import { secureMutation, secureQuery } from "../serverAuth";
import { v } from "convex/values";
import { Id } from "../_generated/dataModel";

/**
 * Receipt Mutations
 * 
 * All database write operations related to sales receipts.
 */

// Create new receipt with items
export const createReceipt = secureMutation({
  args: { token: v.optional(v.any()),
    userId: v.optional(v.id("users")),
    shopkeeperId: v.optional(v.id("shopkeepers")),
    customerName: v.optional(v.string()),
    customerPhone: v.optional(v.string()),
    customerLocation: v.optional(v.string()),
    receiptNumber: v.optional(v.string()),
    items: v.array(
      v.object({
        productId: v.string(),
        productName: v.string(),
        quantity: v.number(),
        unitPrice: v.number(),
      })
    ),
    subtotal: v.number(),
    returnTotal: v.optional(v.number()),
    tax: v.optional(v.number()),
    discount: v.optional(v.number()),
    total: v.number(),
    amountReceived: v.optional(v.number()),
    pendingAmount: v.optional(v.number()),
    paymentMethod: v.optional(v.string()),
    inlineReturnItems: v.optional(v.array(v.object({
      productId: v.string(),
      productName: v.string(),
      quantity: v.number(),
      amount: v.number()
    }))),
    notes: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    // 1. Recalculate financial totals securely on the server
    let computedSubtotal = 0;
    for (const item of args.items) {
      computedSubtotal += (item.unitPrice * item.quantity);
    }

    let computedReturnTotal = 0;
    if (args.inlineReturnItems) {
      for (const retItem of args.inlineReturnItems) {
        computedReturnTotal += retItem.amount;
      }
    }

    const discount = args.discount || 0;
    const tax = args.tax || 0;
    // final total formula
    const computedTotal = computedSubtotal + tax - discount - computedReturnTotal;
    
    // Determine status based on recalculated total
    const rawPendingAmount = Math.max(0, computedTotal - (args.amountReceived || 0));
    
    // Look up shopkeeper advance BEFORE inserting the receipt
    // so we can store the NET pending amount (after advance deduction)
    let netPendingAmount = rawPendingAmount;
    let advanceApplied = 0;
    if (args.shopkeeperId && rawPendingAmount > 0) {
      try {
        const sk = await ctx.db.get(args.shopkeeperId);
        if (sk && (sk.currentBalance || 0) < 0) {
          const advanceAvailable = Math.abs(sk.currentBalance || 0);
          advanceApplied = Math.min(advanceAvailable, rawPendingAmount);
          netPendingAmount = Math.max(0, rawPendingAmount - advanceApplied);
        }
      } catch (e) {
        // Fallback: if shopkeeper lookup fails, use raw pending
      }
    }

    // Determine status + paymentMethod based on NET pending (after advance)
    let initialStatus = "completed";
    let computedPaymentMethod = args.paymentMethod || "cash";
    if (netPendingAmount > 0) {
      initialStatus = "partial";
      computedPaymentMethod = netPendingAmount >= computedTotal ? "udhaar" : "partial";
    } else if (advanceApplied > 0) {
      // Advance fully covered the bill
      initialStatus = "completed";
      computedPaymentMethod = "advance";
    }

    // Create receipt with NET pending amount
    const receiptId = await ctx.db.insert("receipts", {
      userId: args.userId,
      shopkeeperId: args.shopkeeperId,
      customerName: args.customerName,
      customerPhone: args.customerPhone,
      customerLocation: args.customerLocation,
      receiptNumber: args.receiptNumber,
      subtotal: computedSubtotal,
      returnTotal: computedReturnTotal,
      tax: tax,
      discount: discount,
      total: computedTotal,
      amountReceived: (args.amountReceived || 0) + advanceApplied, // Include advance as "received"
      pendingAmount: netPendingAmount, // NET pending after advance
      paymentMethod: computedPaymentMethod,
      status: initialStatus as any,
      inlineReturnItems: args.inlineReturnItems,
      notes: args.notes ? (advanceApplied > 0 
        ? `${args.notes}\n[Auto: PKR ${advanceApplied} advance applied from khata]`
        : args.notes) 
        : (advanceApplied > 0 ? `PKR ${advanceApplied} advance applied from khata` : undefined),
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });

    // Create receipt items and update product stock
    for (const item of args.items) {
      await ctx.db.insert("receiptItems", {
        receiptId,
        productId: item.productId,
        productName: item.productName,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        subtotal: item.unitPrice * item.quantity,
      });

      // Safely update product stock assuming productId might be a valid id string or purely offline UUID
      try {
        const product = await ctx.db.get(item.productId as Id<"products">);
        if (product) {
          await ctx.db.patch(product._id, {
            stock: Math.max(0, product.stock - item.quantity),
          });
        }
      } catch (e) {
        // Ignored. Useful if offline artifact item ID comes through that isn't native to convex UUID scheme yet
      }
    }

    // Note: Stock restoration for return items is NO LONGER handled automatically here.
    // The frontend simultaneously creates a "pending" Return document. 
    // The shopkeeper must explicitly "Approve" that return in the Returns dashboard 
    // to finalize the physical inventory restock.
    // Update shopkeeper balance with pending amount (Khata/Loan system)
    if (args.shopkeeperId) {
      const shopkeeper = await ctx.db.get(args.shopkeeperId);
      if (shopkeeper) {
        const currentBalance = shopkeeper.currentBalance || 0;
        // Use rawPendingAmount (server-computed, before advance) for balance math
        // because advance is already reflected in currentBalance
        const pendingAmt = rawPendingAmount;
        const extraPayment = Math.max(0, (args.amountReceived || 0) - computedTotal);
        
        // pendingAmt > 0 means customer underpaid → increase their debt
        // extraPayment > 0 means customer overpaid → reduce their existing debt
        const balanceChange = pendingAmt - extraPayment;
        
        await ctx.db.patch(args.shopkeeperId, {
          currentBalance: currentBalance + balanceChange,
          totalPurchases: (shopkeeper.totalPurchases || 0) + computedTotal,
          updatedAt: Date.now(),
        });

        // Log payment history entries for receipt-level tracking
        if (pendingAmt > 0) {
          // Check if advance covers part/all of this bill
          if (currentBalance < 0) {
            const advanceAvailable = Math.abs(currentBalance);
            const advanceApplied = Math.min(advanceAvailable, pendingAmt);
            const netUdhaar = Math.max(0, pendingAmt - advanceApplied);
            
            // Log the advance being applied
            await ctx.db.insert("paymentHistory", {
              shopkeeperId: args.shopkeeperId,
              amount: advanceApplied,
              type: "payment_received",
              receiptNumber: args.receiptNumber || undefined,
              notes: `Advance applied to receipt ${args.receiptNumber || ""}. Used: PKR ${advanceApplied} of PKR ${advanceAvailable} advance. Bill: PKR ${computedTotal}`,
              createdAt: Date.now(),
            });
            
            // Only log udhaar for the NET amount not covered by advance
            if (netUdhaar > 0) {
              await ctx.db.insert("paymentHistory", {
                shopkeeperId: args.shopkeeperId,
                amount: netUdhaar,
                type: "credit_given",
                receiptNumber: args.receiptNumber || undefined,
                notes: `Udhaar from receipt ${args.receiptNumber || ""} (after advance). Bill: PKR ${computedTotal}, Advance Used: PKR ${advanceApplied}, Remaining Udhaar: PKR ${netUdhaar}`,
                createdAt: Date.now(),
              });
            }
          } else {
            // No advance — standard udhaar logging
            await ctx.db.insert("paymentHistory", {
              shopkeeperId: args.shopkeeperId,
              amount: pendingAmt,
              type: "credit_given",
              receiptNumber: args.receiptNumber || undefined,
              notes: `Udhaar from receipt ${args.receiptNumber || ""}. Bill: PKR ${computedTotal}, Received: PKR ${args.amountReceived || 0}`,
              createdAt: Date.now(),
            });
          }
        }
        if (extraPayment > 0) {
          await ctx.db.insert("paymentHistory", {
            shopkeeperId: args.shopkeeperId,
            amount: extraPayment,
            type: "payment_received",
            receiptNumber: args.receiptNumber || undefined,
            notes: `Overpayment from receipt ${args.receiptNumber || ""} added to khata. Paid: PKR ${args.amountReceived || 0}, Bill: PKR ${computedTotal}`,
            createdAt: Date.now(),
          });
        }
      }
    }
    // Log activity
    const shopkeeper = args.shopkeeperId ? await ctx.db.get(args.shopkeeperId) : null;
    const customerName = shopkeeper?.name || "Unknown";
    await ctx.db.insert("activityLogs", {
      action: "RECEIPT_CREATED",
      details: `Receipt #${args.receiptNumber || receiptId} | Customer: ${customerName} | Items: ${args.items.length} | Total: PKR ${computedTotal} | Received: PKR ${args.amountReceived || 0} | Pending: PKR ${netPendingAmount} | Payment: ${computedPaymentMethod}${args.inlineReturnItems && args.inlineReturnItems.length > 0 ? " | Returns: " + args.inlineReturnItems.length + " items" : ""}`,
      timestamp: Date.now(),
    });

    return receiptId;
  },
});

// Update receipt status
export const updateReceiptStatus = secureMutation({
  args: { token: v.optional(v.any()),
    id: v.id("receipts"),
    status: v.union(v.literal("completed"), v.literal("cancelled"), v.literal("pending"), v.literal("partial")),
    clientUpdatedAt: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const receipt = await ctx.db.get(args.id);
    if (!receipt) throw new Error("Receipt not found");

    if (args.clientUpdatedAt && receipt.updatedAt && receipt.updatedAt > args.clientUpdatedAt) {
       return receipt; 
    }

    // If cancelling, restore stock
    if (args.status === "cancelled" && receipt.status !== "cancelled") {
      const items = await ctx.db
        .query("receiptItems")
        .withIndex("by_receiptId", (q) => q.eq("receiptId", args.id))
        .collect();

      for (const item of items) {
        try {
          const product = await ctx.db.get(item.productId as Id<"products">);
          if (product) {
            await ctx.db.patch(product._id, {
              stock: product.stock + item.quantity,
            });
          }
        } catch (e) {
          // Ignored format bypass
        }
      }
    }

    await ctx.db.patch(args.id, {
      status: args.status,
      updatedAt: Date.now(),
    });
    await ctx.db.insert("activityLogs", { action: "RECEIPT_STATUS_UPDATED", details: `Receipt #${receipt.receiptNumber || args.id} status changed: ${receipt.status} → ${args.status}`, timestamp: Date.now() });

    return await ctx.db.get(args.id);
  },
});

// Delete receipt — also restores shopkeeper balance
export const deleteReceipt = secureMutation({
  args: { token: v.optional(v.any()), id: v.id("receipts") },
  handler: async (ctx, args) => {
    const receipt = await ctx.db.get(args.id);
    if (!receipt) return args.id; // Already deleted, idempotent

    // Reverse shopkeeper balance changes if this receipt was linked to a shopkeeper
    if (receipt.shopkeeperId) {
      try {
        const shopkeeper = await ctx.db.get(receipt.shopkeeperId);
        if (shopkeeper) {
          const currentBalance = shopkeeper.currentBalance || 0;
          const receiptPending = receipt.pendingAmount || 0;
          const receiptTotal = receipt.total || 0;
          const receiptReceived = receipt.amountReceived || 0;
          const extraPayment = Math.max(0, receiptReceived - receiptTotal);

          // Reverse: subtract the pending that was added, add back the overpayment that was subtracted
          const balanceReversal = -(receiptPending - extraPayment);
          const purchasesReversal = -(receiptTotal);

          await ctx.db.patch(receipt.shopkeeperId, {
            currentBalance: currentBalance + balanceReversal,
            totalPurchases: Math.max(0, (shopkeeper.totalPurchases || 0) + purchasesReversal),
            updatedAt: Date.now(),
          });

          await ctx.db.insert("paymentHistory", {
            shopkeeperId: receipt.shopkeeperId,
            amount: Math.abs(balanceReversal),
            type: balanceReversal < 0 ? "credit_given" : "payment_received",
            receiptNumber: receipt.receiptNumber || undefined,
            notes: `Balance reversed due to receipt #${receipt.receiptNumber || args.id} deletion. Total was PKR ${receiptTotal}`,
            createdAt: Date.now(),
          });
        }
      } catch (e) {
        // Log but don't block deletion
        console.error("Failed to reverse shopkeeper balance on receipt deletion:", e);
      }
    }

    // Instead of deleting items and the receipt, we soft delete the receipt
    await ctx.db.patch(args.id, {
      isDeleted: true,
      deletedAt: Date.now(),
      updatedAt: Date.now(),
    });
    await ctx.db.insert("activityLogs", { action: "RECEIPT_DELETED", details: `Receipt #${receipt.receiptNumber || args.id} moved to trash | Total: PKR ${receipt.total || 0} | Shopkeeper balance restored`, timestamp: Date.now() });
    return args.id;
  },
});

// Add item to existing receipt
export const addReceiptItem = secureMutation({
  args: {
    receiptId: v.id("receipts"),
    productId: v.string(),
    productName: v.string(),
    quantity: v.number(),
    unitPrice: v.number(),
  },
  handler: async (ctx, args) => {
    const receipt = await ctx.db.get(args.receiptId);
    if (!receipt) throw new Error("Receipt not found");

    const itemId = await ctx.db.insert("receiptItems", {
      receiptId: args.receiptId,
      productId: args.productId,
      productName: args.productName,
      quantity: args.quantity,
      unitPrice: args.unitPrice,
      subtotal: args.unitPrice * args.quantity,
    });

    try {
      const product = await ctx.db.get(args.productId as Id<"products">);
      if (product) {
        await ctx.db.patch(product._id, {
          stock: Math.max(0, product.stock - args.quantity),
        });
      }
    } catch (e) {
    }

    return itemId;
  },
});

// Remove item from receipt
export const removeReceiptItem = secureMutation({
  args: { itemId: v.id("receiptItems") },
  handler: async (ctx, args) => {
    const item = await ctx.db.get(args.itemId);
    if (!item) throw new Error("Receipt item not found");

    try {
      const product = await ctx.db.get(item.productId as Id<"products">);
      if (product) {
        await ctx.db.patch(product._id, {
          stock: product.stock + item.quantity,
        });
      }
    } catch (e) {
    }

    await ctx.db.delete(args.itemId);
    return args.itemId;
  },
});
