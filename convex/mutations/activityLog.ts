import { mutation, internalMutation } from "../_generated/server";
import { v } from "convex/values";

/**
 * Activity Logger — Buffer Mutations
 * 
 * addLog: Public mutation to buffer a log entry (called from other mutations or frontend).
 * addLogInternal: Internal mutation for use within actions/crons.
 * clearFlushedLogs: Internal mutation to delete logs after they've been pushed to GitHub.
 */

// Public: Add a log entry to the buffer
export const addLog = mutation({
  args: { token: v.optional(v.any()),
    action: v.string(),
    details: v.string(),
    userId: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    await ctx.db.insert("activityLogs", {
      action: args.action,
      details: args.details,
      userId: args.userId,
      timestamp: Date.now(),
    });
  },
});

// Internal: Add a log entry (for use within other server-side code)
export const addLogInternal = internalMutation({
  args: { token: v.optional(v.any()),
    action: v.string(),
    details: v.string(),
    userId: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    await ctx.db.insert("activityLogs", {
      action: args.action,
      details: args.details,
      userId: args.userId,
      timestamp: Date.now(),
    });
  },
});

// Internal: Delete flushed logs by their IDs
export const clearFlushedLogs = internalMutation({
  args: { token: v.optional(v.any()),
    logIds: v.array(v.id("activityLogs")),
  },
  handler: async (ctx, args) => {
    for (const id of args.logIds) {
      try {
        await ctx.db.delete(id);
      } catch (e) {
        // Already deleted, ignore
      }
    }
  },
});
