import { mutation, query } from "../_generated/server";
import { v } from "convex/values";

export const insertPaymentHistory = mutation({
  args: { token: v.optional(v.any()),
    shopkeeperId: v.union(v.id("shopkeepers"), v.string()),
    amount: v.number(),
    type: v.union(v.literal("payment_received"), v.literal("credit_given")),
    receiptNumber: v.optional(v.string()),
    notes: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    return await ctx.db.insert("paymentHistory", {
      ...args,
      createdAt: Date.now(),
    });
  },
});

export const getSettings = query({
  args: { token: v.optional(v.any()),},
  handler: async (ctx) => {
    return await ctx.db.query("settings").collect();
  },
});
