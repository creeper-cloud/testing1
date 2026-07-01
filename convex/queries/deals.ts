import { query } from "../_generated/server";
import { secureMutation, secureQuery } from "../serverAuth";
import { v } from "convex/values";

// Get all deals (for admin dashboard)
export const getDeals = secureQuery({
  args: { },
  handler: async (ctx) => {
    const deals = await ctx.db.query("deals").order("desc").collect();
    // Return with mapped string IDs to match frontend interfaces
    return deals.map(deal => ({ ...deal, id: deal._id }));
  },
});

// Get only active deals (for catalog frontend)
export const getActiveDeals = secureQuery({
  args: { },
  handler: async (ctx) => {
    const deals = await ctx.db.query("deals")
      .filter((q) => q.eq(q.field("isActive"), true))
      .order("desc")
      .collect();
    return deals.map(deal => ({ ...deal, id: deal._id }));
  },
});
