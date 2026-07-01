import { mutation } from "../_generated/server";
import { secureMutation, secureQuery } from "../serverAuth";
import { v } from "convex/values";

export const upsertShopkeeper = secureMutation({
  args: { token: v.optional(v.any()),
    id: v.optional(v.id("shopkeepers")),
    name: v.string(),
    contact: v.optional(v.string()),
    address: v.optional(v.string()),
    creditLimit: v.optional(v.number()),
    currentBalance: v.optional(v.number()),
    totalPurchases: v.optional(v.number()),
    clientUpdatedAt: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const { id, ...data } = args;
    
    // Check if shopkeeper already exists (match by name first, then by contact)
    if (!id) {
      // Match by name
      let existing = await ctx.db
        .query("shopkeepers")
        .withIndex("by_name", (q) => q.eq("name", data.name))
        .first();
      
      // If not found by name, try matching by contact number
      if (!existing && data.contact) {
        const allShopkeepers = await ctx.db.query("shopkeepers").collect();
        existing = allShopkeepers.find(s => s.contact === data.contact) || null;
      }
        
      if (existing) {
        // Sync conflict resolution: if offline client edited ancient data, reject overwrite
        if (args.clientUpdatedAt && existing.updatedAt && existing.updatedAt > args.clientUpdatedAt) {
          return existing._id;
        }

        // Only update contact/address if provided and not already set
        const updates: any = { updatedAt: Date.now() };
        if (data.contact && !existing.contact) updates.contact = data.contact;
        if (data.address && !existing.address) updates.address = data.address;
        // Don't overwrite balance or purchases on upsert
        await ctx.db.patch(existing._id, updates);
        return existing._id;
      }
    }
    
    if (id) {
      const existingById = await ctx.db.get(id);
      if (existingById && args.clientUpdatedAt && existingById.updatedAt && existingById.updatedAt > args.clientUpdatedAt) {
        return id;
      }

      await ctx.db.patch(id, {
        ...data,
        updatedAt: Date.now(),
      });
      await ctx.db.insert("activityLogs", { action: "SHOPKEEPER_UPDATED", details: `Shopkeeper "${data.name}" updated`, timestamp: Date.now() });
      return id;
    } else {
      const newId = await ctx.db.insert("shopkeepers", {
        ...data,
        isActive: true,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      });
      await ctx.db.insert("activityLogs", { action: "SHOPKEEPER_CREATED", details: `Shopkeeper "${data.name}" created | Contact: ${data.contact || "N/A"}`, timestamp: Date.now() });
      return newId;
    }
  },
});

export const updateShopkeeperBalance = secureMutation({
  args: { token: v.optional(v.any()),
    id: v.id("shopkeepers"),
    amountChange: v.number(),
    purchasesChange: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const shopkeeper = await ctx.db.get(args.id);
    if (!shopkeeper) throw new Error("Shopkeeper not found");

    await ctx.db.patch(args.id, {
      currentBalance: (shopkeeper.currentBalance || 0) + args.amountChange,
      totalPurchases: (shopkeeper.totalPurchases || 0) + (args.purchasesChange || 0),
      updatedAt: Date.now(),
    });
    await ctx.db.insert("activityLogs", { action: "SHOPKEEPER_BALANCE", details: `"${shopkeeper.name}" balance ${args.amountChange >= 0 ? "+" : ""}${args.amountChange} | New balance: PKR ${(shopkeeper.currentBalance || 0) + args.amountChange}`, timestamp: Date.now() });
    
    return args.id;
  },
});

export const deleteShopkeeper = secureMutation({
  args: { token: v.optional(v.any()), id: v.id("shopkeepers") },
  handler: async (ctx, args) => {
    const shopkeeper = await ctx.db.get(args.id);
    if (!shopkeeper) return args.id;
    await ctx.db.patch(args.id, {
      isDeleted: true,
      deletedAt: Date.now(),
      updatedAt: Date.now(),
    });
    await ctx.db.insert("activityLogs", { action: "SHOPKEEPER_DELETED", details: `Shopkeeper "${shopkeeper.name}" moved to trash`, timestamp: Date.now() });
    return args.id;
  },
});

// Add manual payment entry (You Gave / You Received)
export const addPaymentEntry = secureMutation({
  args: { token: v.optional(v.any()),
    shopkeeperId: v.id("shopkeepers"),
    amount: v.number(),
    type: v.union(v.literal("payment_received"), v.literal("credit_given")),
    notes: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const shopkeeper = await ctx.db.get(args.shopkeeperId);
    if (!shopkeeper) throw new Error("Shopkeeper not found");

    const currentBalance = shopkeeper.currentBalance || 0;
    
    // credit_given = "You Gave" → increases debt (customer owes more)
    // payment_received = "You Received" → decreases debt (customer paid back)
    const balanceChange = args.type === "credit_given" ? args.amount : -args.amount;
    
    // Update shopkeeper balance (negative = advance/overpayment)
    await ctx.db.patch(args.shopkeeperId, {
      currentBalance: currentBalance + balanceChange,
      updatedAt: Date.now(),
    });

    // Create payment history entry
    const entryId = await ctx.db.insert("paymentHistory", {
      shopkeeperId: args.shopkeeperId,
      amount: args.amount,
      type: args.type,
      notes: args.notes,
      createdAt: Date.now(),
    });
    const typeLabel = args.type === "credit_given" ? "You Gave" : "You Got";
    const newBalance = currentBalance + balanceChange;
    const balanceLabel = newBalance < 0 ? `PKR ${Math.abs(newBalance)} (Advance)` : `PKR ${newBalance}`;
    await ctx.db.insert("activityLogs", { action: "PAYMENT_ENTRY", details: `${typeLabel} PKR ${args.amount} for "${shopkeeper.name}" | New balance: ${balanceLabel}${args.notes ? " | Notes: " + args.notes : ""}`, timestamp: Date.now() });

    return entryId;
  },
});
