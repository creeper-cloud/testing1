import { mutation } from "../_generated/server";
import { secureMutation, secureQuery } from "../serverAuth";
import { v, ConvexError } from "convex/values";

/**
 * Product Mutations
 * 
 * All database write operations related to products.
 */

// Create new product
export const createProduct = secureMutation({
  args: { token: v.optional(v.any()),
    name: v.string(),
    description: v.optional(v.string()),
    price: v.number(),
    costPrice: v.optional(v.number()),
    categoryId: v.id("categories"),
    stock: v.number(),
    lowStockAlert: v.optional(v.number()),
    sku: v.optional(v.string()),
    barcode: v.optional(v.string()),
    image: v.optional(v.string()),
    images: v.optional(v.array(v.string())),
    youtubeLink: v.optional(v.string()),
    specifications: v.optional(v.record(v.string(), v.string())),
  },
  handler: async (ctx, args) => {
    if (args.youtubeLink && !args.youtubeLink.match(/^(https?:\/\/)?(www\.)?(youtube\.com|youtu\.?be)\/.+$/)) {
      throw new Error("Invalid YouTube link formatting");
    }

    // 1. The Normalizer: Strip accidental spaces and lowercase
    const searchKey = args.name.replace(/\s+/g, ' ').trim().toLowerCase();

    // 2. Strict Deduplication Check
    const existing = await ctx.db
      .query("products")
      .withIndex("by_searchKey", (q) => q.eq("searchKey", searchKey))
      .filter((q) => q.eq(q.field("isActive"), true))
      .first();

    if (existing) {
      throw new ConvexError(`DUPLICATE_ITEM:${existing._id}`);
    }

    // Optional: Barcode deduplication
    if (args.barcode) {
      const existingBarcode = await ctx.db
        .query("products")
        .withIndex("by_barcode", (q) => q.eq("barcode", args.barcode))
        .filter((q) => q.eq(q.field("isActive"), true))
        .first();
      if (existingBarcode) {
        throw new ConvexError(`DUPLICATE_ITEM:${existingBarcode._id}`);
      }
    }

    const id = await ctx.db.insert("products", {
      ...args,
      searchKey,
      isActive: true,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });
    await ctx.db.insert("activityLogs", { action: "PRODUCT_CREATED", details: `Product "${args.name}" created | Price: ${args.price} | Stock: ${args.stock}`, timestamp: Date.now() });
    return id;
  },
});

// Update product
export const updateProduct = secureMutation({
  args: { token: v.optional(v.any()),
    id: v.id("products"),
    name: v.optional(v.string()),
    description: v.optional(v.string()),
    price: v.optional(v.number()),
    costPrice: v.optional(v.number()),
    categoryId: v.optional(v.id("categories")),
    stock: v.optional(v.number()),
    lowStockAlert: v.optional(v.number()),
    sku: v.optional(v.string()),
    barcode: v.optional(v.string()),
    image: v.optional(v.string()),
    images: v.optional(v.array(v.string())),
    youtubeLink: v.optional(v.string()),
    specifications: v.optional(v.record(v.string(), v.string())),
    isActive: v.optional(v.boolean()),
    clientUpdatedAt: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const { id, clientUpdatedAt, ...updates } = args;
    
    if (updates.youtubeLink && !updates.youtubeLink.match(/^(https?:\/\/)?(www\.)?(youtube\.com|youtu\.?be)\/.+$/)) {
      throw new Error("Invalid YouTube link formatting");
    }

    const existing = await ctx.db.get(id);
    if (!existing) throw new Error("Product not found");

    // Sync conflict resolution: if offline client edited ancient data, reject overwrite
    if (clientUpdatedAt && existing.updatedAt && existing.updatedAt > clientUpdatedAt) {
       return existing; 
    }

    let searchKey = existing.searchKey;
    
    // If name is being updated, we must normalize it and check for duplicates
    if (updates.name && updates.name !== existing.name) {
      searchKey = updates.name.replace(/\s+/g, ' ').trim().toLowerCase();
      
      const duplicateName = await ctx.db
        .query("products")
        .withIndex("by_searchKey", (q) => q.eq("searchKey", searchKey))
        .filter((q) => q.eq(q.field("isActive"), true))
        .first();
        
      if (duplicateName && duplicateName._id !== id) {
        throw new Error(`DUPLICATE_ITEM:${duplicateName._id}`);
      }
    }

    // Optional barcode check during updates
    if (updates.barcode && updates.barcode !== existing.barcode) {
      const duplicateBarcode = await ctx.db
        .query("products")
        .withIndex("by_barcode", (q) => q.eq("barcode", updates.barcode))
        .filter((q) => q.eq(q.field("isActive"), true))
        .first();
        
      if (duplicateBarcode && duplicateBarcode._id !== id) {
        throw new Error(`DUPLICATE_ITEM:${duplicateBarcode._id}`);
      }
    }

    await ctx.db.patch(id, {
      ...updates,
      searchKey,
      updatedAt: Date.now(),
    });
    const changed = Object.keys(updates).filter(k => k !== "id").join(", ");
    await ctx.db.insert("activityLogs", { action: "PRODUCT_UPDATED", details: `Product "${existing.name}" updated | Fields: ${changed}`, timestamp: Date.now() });

    return await ctx.db.get(id);
  },
});

// Delete product (soft delete)
export const deleteProduct = secureMutation({
  args: { token: v.optional(v.any()), id: v.id("products") },
  handler: async (ctx, args) => {
    const existing = await ctx.db.get(args.id);
    if (!existing) throw new Error("Product not found");

    await ctx.db.patch(args.id, {
      isDeleted: true,
      deletedAt: Date.now(),
      updatedAt: Date.now(),
    });
    await ctx.db.insert("activityLogs", { action: "PRODUCT_DELETED", details: `Product "${existing.name}" moved to trash`, timestamp: Date.now() });

    return args.id;
  },
});

// Update product stock
export const updateProductStock = secureMutation({
  args: { token: v.optional(v.any()),
    id: v.id("products"),
    quantity: v.number(), // Can be positive or negative
  },
  handler: async (ctx, args) => {
    const product = await ctx.db.get(args.id);
    if (!product) throw new Error("Product not found");

    const newStock = Math.max(0, product.stock + args.quantity);

    await ctx.db.patch(args.id, {
      stock: newStock,
      updatedAt: Date.now(),
    });
    await ctx.db.insert("activityLogs", { action: "STOCK_UPDATED", details: `Product "${product.name}" stock ${args.quantity >= 0 ? "+" : ""}${args.quantity} → ${newStock}`, timestamp: Date.now() });

    return await ctx.db.get(args.id);
  },
});

// Set product stock to specific amount
export const setProductStock = secureMutation({
  args: { token: v.optional(v.any()),
    id: v.id("products"),
    stock: v.number(),
  },
  handler: async (ctx, args) => {
    const product = await ctx.db.get(args.id);
    if (!product) throw new Error("Product not found");

    await ctx.db.patch(args.id, {
      stock: Math.max(0, args.stock),
      updatedAt: Date.now(),
    });

    return await ctx.db.get(args.id);
  },
});

// Bulk update product prices
export const updateProductPrices = secureMutation({
  args: { token: v.optional(v.any()),
    products: v.array(
      v.object({
        id: v.id("products"),
        price: v.number(),
      })
    ),
  },
  handler: async (ctx, args) => {
    const results = [];

    for (const { id, price } of args.products) {
      const product = await ctx.db.get(id);
      if (!product) continue;

      await ctx.db.patch(id, {
        price,
        updatedAt: Date.now(),
      });

      results.push(await ctx.db.get(id));
    }

    return results;
  },
});

// Bulk update product stock
export const bulkUpdateProductStock = secureMutation({
  args: { token: v.optional(v.any()),
    updates: v.array(
      v.object({
        id: v.id("products"),
        quantity: v.number(),
      })
    ),
  },
  handler: async (ctx, args) => {
    const results = [];

    for (const { id, quantity } of args.updates) {
      const product = await ctx.db.get(id);
      if (!product) continue;

      const newStock = Math.max(0, product.stock + quantity);
      await ctx.db.patch(id, {
        stock: newStock,
        updatedAt: Date.now(),
      });

      results.push(await ctx.db.get(id));
    }

    return results;
  },
});

// One-off migration script to populate searchKey on old products
export const backfillSearchKeys = mutation({
  args: {},
  handler: async (ctx) => {
    const products = await ctx.db.query("products").collect();
    let count = 0;
    for (const p of products) {
      if (!p.searchKey) {
        const searchKey = p.name.replace(/\s+/g, ' ').trim().toLowerCase();
        await ctx.db.patch(p._id, { searchKey });
        count++;
      }
    }
    return `Backfilled ${count} products`;
  }
});
