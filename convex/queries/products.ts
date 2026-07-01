import { query } from "../_generated/server";
import { secureMutation, secureQuery } from "../serverAuth";
import { v } from "convex/values";

/**
 * Product Queries
 * 
 * All database read operations related to products.
 * These queries are automatically cached and real-time.
 */

// Get all products
export const getProducts = secureQuery({
  args: { 
    categoryId: v.optional(v.id("categories")),
    limit: v.optional(v.number()),
    skip: v.optional(v.number()),
    
  },
  handler: async (ctx, args) => {
    let query = ctx.db.query("products").filter((q) => q.and(q.eq(q.field("isActive"), true), q.neq(q.field("isDeleted"), true)));

    if (args.categoryId) {
      query = query.filter((q) => q.eq(q.field("categoryId"), args.categoryId));
    }

    const allProducts = await query.order("desc").collect();
    const skipAmount = args.skip || 0;
    const limitAmount = args.limit || 100;
    const products = allProducts.slice(skipAmount, skipAmount + limitAmount);

    return products;
  },
});

// Get single product by ID
export const getProductById = secureQuery({
  args: {  id: v.id("products"),  },
  handler: async (ctx, args) => {
    return await ctx.db.get(args.id);
  },
});

// Search products by name or description
export const searchProducts = secureQuery({
  args: {  search: v.string(),  },
  handler: async (ctx, args) => {
    const products = await ctx.db
      .query("products")
      .filter((q) => q.and(q.eq(q.field("isActive"), true), q.neq(q.field("isDeleted"), true)))
      .collect();

    const searchLower = args.search.toLowerCase();
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(searchLower) ||
        (p.description && p.description.toLowerCase().includes(searchLower))
    );
  },
});

// Get low stock products
export const getLowStockProducts = secureQuery({
  args: {   },
  handler: async (ctx) => {
    const products = await ctx.db
      .query("products")
      .filter((q) => q.and(q.eq(q.field("isActive"), true), q.neq(q.field("isDeleted"), true)))
      .collect();

    return products.filter((p) => {
      const threshold = p.lowStockAlert || 10;
      return p.stock <= threshold;
    });
  },
});

// Get product by SKU
export const getProductBySku = secureQuery({
  args: {  sku: v.string(),  },
  handler: async (ctx, args) => {
    const products = await ctx.db
      .query("products")
      .withIndex("by_sku", (q) => q.eq("sku", args.sku))
      .filter((q) => q.neq(q.field("isDeleted"), true))
      .collect();

    return products[0] || null;
  },
});

// Get product by barcode
export const getProductByBarcode = secureQuery({
  args: {  barcode: v.string(),  },
  handler: async (ctx, args) => {
    const products = await ctx.db
      .query("products")
      .withIndex("by_barcode", (q) => q.eq("barcode", args.barcode))
      .filter((q) => q.neq(q.field("isDeleted"), true))
      .collect();

    return products[0] || null;
  },
});

// Get product count
export const getProductCount = secureQuery({
  args: {  categoryId: v.optional(v.id("categories")),  },
  handler: async (ctx, args) => {
    let query = ctx.db.query("products").filter((q) => q.and(q.eq(q.field("isActive"), true), q.neq(q.field("isDeleted"), true)));

    if (args.categoryId) {
      query = query.filter((q) => q.eq(q.field("categoryId"), args.categoryId));
    }

    const products = await query.collect();
    return products.length;
  },
});

// Get products with low stock and category details
export const getProductsWithDetails = secureQuery({
  args: {  categoryId: v.optional(v.id("categories")),  },
  handler: async (ctx, args) => {
    let productsQuery = ctx.db.query("products").filter((q) => q.and(q.eq(q.field("isActive"), true), q.neq(q.field("isDeleted"), true)));

    if (args.categoryId) {
      productsQuery = productsQuery.filter((q) => q.eq(q.field("categoryId"), args.categoryId));
    }

    const products = await productsQuery.collect();

    // Fetch category details for each product
    const enriched = await Promise.all(
      products.map(async (product) => ({
        ...product,
        category: await ctx.db.get(product.categoryId),
      }))
    );

    return enriched;
  },
});
