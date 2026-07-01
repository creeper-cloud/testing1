import { mutation } from "../_generated/server";
import { secureMutation } from "../serverAuth";
import { v } from "convex/values";

/**
 * Creates a checkout payload record
 * Maps a short unique ID (generated on client for offline sync) to the full base64 checkout payload
 * Also stores the userId, customerName, and customerPhone for history lookups
 */
export const createCheckout = secureMutation({
  args: { 
    shortId: v.string(),
    payload: v.string(),
    userId: v.optional(v.string()),
    customerName: v.optional(v.string()),
    customerPhone: v.optional(v.string()),
    
  },
  handler: async (ctx, args) => {
    // Check if it already exists (offline retries might cause duplicates if not handled)
    const existing = await ctx.db
      .query("checkouts")
      .withIndex("by_shortId", (q) => q.eq("shortId", args.shortId))
      .first();

    if (existing) {
      return existing.shortId;
    }

    await ctx.db.insert("checkouts", {
      shortId: args.shortId,
      payload: args.payload,
      userId: args.userId,
      customerName: args.customerName,
      customerPhone: args.customerPhone,
      createdAt: Date.now(),
    });
    await ctx.db.insert("activityLogs", { action: "CHECKOUT_LINK_CREATED", details: `Checkout link created: ${args.shortId} | Customer: ${args.customerName || "N/A"} (${args.customerPhone || "N/A"})${args.userId ? " | By user: " + args.userId : ""}`, timestamp: Date.now() });

    return args.shortId;
  },
});
