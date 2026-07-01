import { Id } from "../_generated/dataModel";
import { secureMutation, secureQuery } from "../serverAuth";
import { v } from "convex/values";

/**
 * Return Mutations
 * 
 * All database write operations related to product returns.
 */

// Create return request
export const createReturn = secureMutation({
  args: { token: v.optional(v.any()),
    receiptId: v.id("receipts"),
    userId: v.optional(v.id("users")),
    items: v.array(
      v.object({
        productId: v.id("products"),
        quantity: v.number(),
        refundAmount: v.number(),
      })
    ),
    reason: v.string(),
    totalRefund: v.number(),
    notes: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    // Create return
    const returnId = await ctx.db.insert("returns", {
      receiptId: args.receiptId,
      userId: args.userId,
      reason: args.reason,
      status: "pending",
      totalRefund: args.totalRefund,
      notes: args.notes,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });

    // Create return items
    for (const item of args.items) {
      await ctx.db.insert("returnItems", {
        returnId,
        productId: item.productId,
        quantity: item.quantity,
        refundAmount: item.refundAmount,
      });
    }

    await ctx.db.insert("activityLogs", { action: "RETURN_CREATED", details: `Return for Receipt #${args.receiptId} | Items: ${args.items.length} | Refund: PKR ${args.totalRefund} | Reason: ${args.reason}`, timestamp: Date.now() });
    return returnId;
  },
});

// Approve return — approvedBy is derived from authenticated user
export const approveReturn = secureMutation({
  args: {
    id: v.id("returns"),
  },
  handler: async (ctx, args, user) => {
    const ret = await ctx.db.get(args.id);
    if (!ret) throw new Error("Return not found");

    if (ret.status !== "pending") {
      throw new Error("Can only approve pending returns");
    }

    // Get return items
    const items = await ctx.db
      .query("returnItems")
      .withIndex("by_returnId", (q) => q.eq("returnId", args.id))
      .collect();

    // Update product stock (restore returned items)
    for (const item of items) {
      const product = await ctx.db.get(item.productId as Id<"products">);
      if (product) {
        await ctx.db.patch(item.productId as Id<"products">, {
          stock: product.stock + item.quantity,
          updatedAt: Date.now(),
        });
      }
    }

    await ctx.db.patch(args.id, {
      status: "approved",
      approvedBy: user.id,
      updatedAt: Date.now(),
    });
    await ctx.db.insert("activityLogs", { action: "RETURN_APPROVED", details: `Return ${args.id} approved by ${user.name || user.email} | Refund: PKR ${ret.totalRefund}`, timestamp: Date.now() });

    return await ctx.db.get(args.id);
  },
});

// Reject return
export const rejectReturn = secureMutation({
  args: { id: v.id("returns") },
  handler: async (ctx, args) => {
    const ret = await ctx.db.get(args.id);
    if (!ret) throw new Error("Return not found");

    if (ret.status !== "pending") {
      throw new Error("Can only reject pending returns");
    }

    await ctx.db.patch(args.id, {
      status: "rejected",
      updatedAt: Date.now(),
    });
    await ctx.db.insert("activityLogs", { action: "RETURN_REJECTED", details: `Return ${args.id} rejected`, timestamp: Date.now() });

    return await ctx.db.get(args.id);
  },
});

// Update return item quantity
export const updateReturnItemQuantity = secureMutation({
  args: {
    itemId: v.id("returnItems"),
    quantity: v.number(),
    refundAmount: v.number(),
  },
  handler: async (ctx, args) => {
    const item = await ctx.db.get(args.itemId);
    if (!item) throw new Error("Return item not found");

    await ctx.db.patch(args.itemId, {
      quantity: args.quantity,
      refundAmount: args.refundAmount,
    });

    return await ctx.db.get(args.itemId);
  },
});

// Cancel return request
export const cancelReturn = secureMutation({
  args: { id: v.id("returns") },
  handler: async (ctx, args) => {
    const ret = await ctx.db.get(args.id);
    if (!ret) throw new Error("Return not found");

    if (ret.status !== "pending") {
      throw new Error("Can only cancel pending returns");
    }

    // Delete return items
    const items = await ctx.db
      .query("returnItems")
      .withIndex("by_returnId", (q) => q.eq("returnId", args.id))
      .collect();

    for (const item of items) {
      await ctx.db.delete(item._id);
    }

    // Delete return
    await ctx.db.delete(args.id);
    await ctx.db.insert("activityLogs", { action: "RETURN_CANCELLED", details: `Return ${args.id} cancelled and deleted`, timestamp: Date.now() });
    return args.id;
  },
});

// Hard delete return (including completed/processed ones)
export const deleteReturn = secureMutation({
  args: { token: v.optional(v.any()), id: v.id("returns") },
  handler: async (ctx, args) => {
    const ret = await ctx.db.get(args.id);
    if (!ret) return args.id; // Already deleted, idempotent

    // Instead of deleting items and the return, we soft delete the return
    await ctx.db.patch(args.id, {
      isDeleted: true,
      deletedAt: Date.now(),
      updatedAt: Date.now(),
    });
    await ctx.db.insert("activityLogs", { action: "RETURN_DELETED", details: `Return ${args.id} moved to trash | Refund: PKR ${ret.totalRefund || 0}`, timestamp: Date.now() });
    return args.id;
  },
});
