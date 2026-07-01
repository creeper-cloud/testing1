import { v } from "convex/values";
import { internalQuery } from "../_generated/server";

/**
 * Query to get all buffered activity logs (used by flushLogs action)
 */
export const getBufferedLogs = internalQuery({
  args: { token: v.optional(v.any()),},
  handler: async (ctx) => {
    return await ctx.db
      .query("activityLogs")
      .withIndex("by_timestamp")
      .order("asc")
      .collect();
  },
});
