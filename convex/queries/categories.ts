import { query } from "../_generated/server";
import { secureMutation, secureQuery } from "../serverAuth";
import { v } from "convex/values";

/**
 * Category Queries
 * 
 * All database read operations related to product categories.
 */

// Get all categories ordered by displayOrder
export const getCategories = secureQuery({
  args: { },
  handler: async (ctx) => {
    return await ctx.db
      .query("categories")
      .withIndex("by_displayOrder")
      .filter((q) => q.neq(q.field("isDeleted"), true))
      .order("asc")
      .collect();
  },
});

// Get single category by ID
export const getCategoryById = secureQuery({
  args: {  id: v.id("categories") },
  handler: async (ctx, args) => {
    return await ctx.db.get(args.id);
  },
});

// Get category with product count
export const getCategoryWithCount = secureQuery({
  args: {  id: v.id("categories") },
  handler: async (ctx, args) => {
    const category = await ctx.db.get(args.id);
    if (!category) return null;

    const products = await ctx.db
      .query("products")
      .withIndex("by_categoryId", (q) => q.eq("categoryId", args.id))
      .filter((q) => q.eq(q.field("isActive"), true))
      .collect();

    return {
      ...category,
      productCount: products.length,
    };
  },
});

// Get all categories with product counts
export const getCategoriesWithCounts = secureQuery({
  args: { },
  handler: async (ctx) => {
    const categories = await ctx.db.query("categories").withIndex("by_displayOrder").filter((q) => q.neq(q.field("isDeleted"), true)).order("asc").collect();

    const withCounts = await Promise.all(
      categories.map(async (category) => {
        const products = await ctx.db
          .query("products")
          .withIndex("by_categoryId", (q) => q.eq("categoryId", category._id))
          .filter((q) => q.eq(q.field("isActive"), true))
          .collect();

        return {
          ...category,
          productCount: products.length,
        };
      })
    );

    return withCounts;
  },
});

// Search categories by name
export const searchCategories = secureQuery({
  args: {  search: v.string() },
  handler: async (ctx, args) => {
    const categories = await ctx.db.query("categories").filter((q) => q.neq(q.field("isDeleted"), true)).collect();
    const searchLower = args.search.toLowerCase();

    return categories.filter((c) => c.name.toLowerCase().includes(searchLower));
  },
});
