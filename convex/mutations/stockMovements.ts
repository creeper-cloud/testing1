import { mutation, query } from "../_generated/server";
import { v } from "convex/values";

export const getRecentActivity = query({
  args: { token: v.optional(v.any()),   limit: v.optional(v.number()),  },
  handler: async (ctx, args) => {
    const limit = args.limit || 5;
    
    // Fetch receipts, returns, low stock
    const receipts = await ctx.db.query("receipts").order("desc").take(limit);
    const returns = await ctx.db.query("returns").order("desc").take(limit);
    const lowStock = await ctx.db.query("products")
      .filter((q) => q.eq(q.field("isActive"), true))
      .collect()
      .then(products => products.filter(p => p.stock <= (p.lowStockAlert || 5)));
      
    // Combine and format - this simplifies to what the UI expects
    // The mapping handles enriching the UI with `type` and `description`
    return {
      receipts,
      returns,
      lowStockAlerts: lowStock.slice(0, limit),
    };
  },
});

export const insertStockMovement = mutation({
  args: { token: v.optional(v.any()),  
    productId: v.union(v.id("products"), v.string()),
    type: v.union(v.literal("in"), v.literal("out")),
    quantity: v.number(),
    reason: v.string(),
  },
  handler: async (ctx, args) => {
    return await ctx.db.insert("stockMovements", {
      productId: args.productId,
      type: args.type,
      quantity: args.quantity,
      reason: args.reason,
      createdAt: Date.now(),
    });
  },
});
