import { query } from "../_generated/server";
import { v } from "convex/values";

/**
 * Retrieves the base64 checkout payload mapped to a short ID
 */
export const getCheckout = query({
  args: { token: v.optional(v.any()),  
    shortId: v.string(),
    
  },
  handler: async (ctx, args) => {
    const checkout = await ctx.db
      .query("checkouts")
      .withIndex("by_shortId", (q) => q.eq("shortId", args.shortId))
      .first();

    if (!checkout) return null;

    // Links expire after 24 hours
    const ONE_DAY_MS = 24 * 60 * 60 * 1000;
    if (Date.now() - checkout.createdAt > ONE_DAY_MS) return null;

    return checkout.payload;
  },
});

/**
 * Gets all checkouts created by a specific user (their order history).
 * Queries by userId first, then falls back to customerPhone if userId yields nothing.
 */
export const getCheckoutsByUser = query({
  args: { token: v.optional(v.any()),  
    userId: v.optional(v.string()),
    customerPhone: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    // Try by userId first
    if (args.userId) {
      const byUser = await ctx.db
        .query("checkouts")
        .withIndex("by_userId", (q) => q.eq("userId", args.userId))
        .order("desc")
        .collect();

      if (byUser.length > 0) return byUser;
    }

    // Fallback: query by customerPhone
    if (args.customerPhone) {
      return await ctx.db
        .query("checkouts")
        .withIndex("by_customerPhone", (q) => q.eq("customerPhone", args.customerPhone))
        .order("desc")
        .collect();
    }

    return [];
  },
});

/**
 * Gets all checkouts by a customer phone number (for linking receipts)
 */
export const getCheckoutsByPhone = query({
  args: { token: v.optional(v.any()),  
    phone: v.string(),
    
  },
  handler: async (ctx, args) => {
    const checkouts = await ctx.db
      .query("checkouts")
      .withIndex("by_customerPhone", (q) => q.eq("customerPhone", args.phone))
      .order("desc")
      .collect();

    return checkouts;
  },
});
