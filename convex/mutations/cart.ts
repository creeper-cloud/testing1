import { Id } from "../_generated/dataModel";
import { secureMutation } from "../serverAuth";
import { v } from "convex/values";

/**
 * Cart Mutations
 * 
 * All database write operations related to shopping carts.
 */

// Add item to cart — userId derived from authenticated session
export const addToCart = secureMutation({
  args: {
    productId: v.id("products"),
    quantity: v.number(),
  },
  handler: async (ctx, args, user) => {
    const userId = user.id;
    if (args.quantity <= 0) {
      throw new Error("Quantity must be positive");
    }

    // Check if product exists and has stock
    const product = await ctx.db.get(args.productId);
    if (!product) throw new Error("Product not found");
    if (product.stock < args.quantity) {
      throw new Error("Insufficient stock");
    }

    // Check if item already in cart
    const existing = await ctx.db
      .query("cartItems")
      .withIndex("by_userId", (q) => q.eq("userId", userId))
      .collect();

    const cartItem = existing.find((ci) => ci.productId === args.productId);

    if (cartItem) {
      // Update quantity
      const newQuantity = cartItem.quantity + args.quantity;
      if (product.stock < newQuantity) {
        throw new Error("Insufficient stock");
      }

      await ctx.db.patch(cartItem._id, {
        quantity: newQuantity,
        addedAt: Date.now(),
      });

      return cartItem._id;
    } else {
      // Create new cart item
      return await ctx.db.insert("cartItems", {
        userId,
        productId: args.productId,
        quantity: args.quantity,
        addedAt: Date.now(),
      });
    }
  },
});

// Update cart item quantity
export const updateCartItemQuantity = secureMutation({
  args: {
    itemId: v.id("cartItems"),
    quantity: v.number(),
  },
  handler: async (ctx, args) => {
    if (args.quantity <= 0) {
      // Delete if quantity is 0 or negative
      await ctx.db.delete(args.itemId);
      return null;
    }

    const item = await ctx.db.get(args.itemId);
    if (!item) throw new Error("Cart item not found");

    // Check stock
    const product = await ctx.db.get(item.productId as Id<"products">);
    if (product && product.stock < args.quantity) {
      throw new Error("Insufficient stock");
    }

    await ctx.db.patch(args.itemId, {
      quantity: args.quantity,
      addedAt: Date.now(),
    });

    return await ctx.db.get(args.itemId);
  },
});

// Remove item from cart
export const removeFromCart = secureMutation({
  args: { itemId: v.id("cartItems") },
  handler: async (ctx, args) => {
    const item = await ctx.db.get(args.itemId);
    if (!item) throw new Error("Cart item not found");

    await ctx.db.delete(args.itemId);
    return args.itemId;
  },
});

// Clear entire cart — userId derived from authenticated session
export const clearCart = secureMutation({
  args: {},
  handler: async (ctx, args, user) => {
    const items = await ctx.db
      .query("cartItems")
      .withIndex("by_userId", (q) => q.eq("userId", user.id))
      .collect();

    for (const item of items) {
      await ctx.db.delete(item._id);
    }

    return items.length;
  },
});

// Remove multiple items from cart
export const removeMultipleFromCart = secureMutation({
  args: {
    itemIds: v.array(v.id("cartItems")),
  },
  handler: async (ctx, args) => {
    const results = [];

    for (const itemId of args.itemIds) {
      const item = await ctx.db.get(itemId);
      if (item) {
        await ctx.db.delete(itemId);
        results.push(itemId);
      }
    }

    return results;
  },
});
