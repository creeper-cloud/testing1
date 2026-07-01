import { query } from "../_generated/server";
import { secureMutation, secureQuery } from "../serverAuth";
import { v } from "convex/values";

export const getShopkeepers = secureQuery({
  args: { token: v.optional(v.any()),},
  handler: async (ctx) => {
    return await ctx.db.query("shopkeepers").filter((q) => q.neq(q.field("isDeleted"), true)).order("desc").collect();
  },
});

export const getShopkeeperById = secureQuery({
  args: { token: v.optional(v.any()), id: v.id("shopkeepers") },
  handler: async (ctx, args) => {
    return await ctx.db.get(args.id);
  },
});

export const getPaymentHistory = secureQuery({
  args: { token: v.optional(v.any()), shopkeeperId: v.union(v.id("shopkeepers"), v.string()) },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("paymentHistory")
      .withIndex("by_shopkeeperId", (q) => q.eq("shopkeeperId", args.shopkeeperId))
      .order("desc")
      .collect();
  },
});
