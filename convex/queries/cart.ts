import { query } from "../_generated/server";
import { Id } from "../_generated/dataModel";
import { v } from "convex/values";

/**
 * Cart Queries
 * 
 * All database read operations related to shopping carts.
 */

// Get cart for current user
export const getCart = query({
  args: { token: v.optional(v.any()), userId: v.id("users") },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("cartItems")
      .withIndex("by_userId", (q) => q.eq("userId", args.userId))
      .collect();
  },
});

// Get cart items with product details
export const getCartWithDetails = query({
  args: { token: v.optional(v.any()), userId: v.id("users") },
  handler: async (ctx, args) => {
    const cartItems = await ctx.db
      .query("cartItems")
      .withIndex("by_userId", (q) => q.eq("userId", args.userId))
      .collect();

    // Enrich with product details
    const enriched = await Promise.all(
      cartItems.map(async (item) => ({
        ...item,
        product: await ctx.db.get(item.productId as Id<"products">),
      }))
    );

    return enriched;
  },
});

// Calculate cart totals
export const getCartTotals = query({
  args: { token: v.optional(v.any()), userId: v.id("users") },
  handler: async (ctx, args) => {
    const cartItems = await ctx.db
      .query("cartItems")
      .withIndex("by_userId", (q) => q.eq("userId", args.userId))
      .collect();

    let subtotal = 0;
    let itemCount = 0;

    for (const item of cartItems) {
      const product = await ctx.db.get(item.productId as Id<"products">);
      if (product) {
        subtotal += product.price * item.quantity;
        itemCount += item.quantity;
      }
    }

    return {
      subtotal,
      itemCount,
      tax: subtotal * 0.1, // 10% tax
      total: subtotal * 1.1,
    };
  },
});

// Get cart item count
export const getCartItemCount = query({
  args: { token: v.optional(v.any()), userId: v.id("users") },
  handler: async (ctx, args) => {
    const cartItems = await ctx.db
      .query("cartItems")
      .withIndex("by_userId", (q) => q.eq("userId", args.userId))
      .collect();

    return cartItems.reduce((sum, item) => sum + item.quantity, 0);
  },
});

// Check if product is in cart
export const isProductInCart = query({
  args: { token: v.optional(v.any()), userId: v.id("users"), productId: v.id("products") },
  handler: async (ctx, args) => {
    const cartItems = await ctx.db
      .query("cartItems")
      .withIndex("by_userId", (q) => q.eq("userId", args.userId))
      .collect();

    return cartItems.some((item) => item.productId === args.productId);
  },
});
