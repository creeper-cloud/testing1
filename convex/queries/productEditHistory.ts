import { query } from "../_generated/server";
import { v } from "convex/values";

// Get edit history for a specific product
export const getProductEditHistory = query({
  args: { token: v.optional(v.any()),
    productId: v.string(),
  },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("productEditHistory")
      .withIndex("by_productId", (q) => q.eq("productId", args.productId))
      .order("desc")
      .collect();
  },
});
