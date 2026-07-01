import { secureMutation, secureQuery } from "../serverAuth";
import { v, ConvexError } from "convex/values";

/**
 * Category Mutations
 * 
 * All database write operations related to categories.
 */

// Create new category
export const createCategory = secureMutation({
  args: { token: v.optional(v.any()),
    name: v.string(),
    description: v.optional(v.string()),
    icon: v.optional(v.string()),
    displayOrder: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    // 1. Normalizer
    const searchKey = args.name.replace(/\s+/g, ' ').trim().toLowerCase();

    // 2. Duplicate Check
    const existing = await ctx.db
      .query("categories")
      .withIndex("by_searchKey", (q) => q.eq("searchKey", searchKey))
      .first();

    if (existing) {
      throw new ConvexError(`DUPLICATE_ITEM:${existing._id}`);
    }

    const id = await ctx.db.insert("categories", {
      ...args,
      searchKey,
      displayOrder: args.displayOrder || 0,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });
    await ctx.db.insert("activityLogs", { action: "CATEGORY_CREATED", details: `Category "${args.name}" created`, timestamp: Date.now() });
    return id;
  },
});

// Update category
export const updateCategory = secureMutation({
  args: { token: v.optional(v.any()),
    id: v.id("categories"),
    name: v.optional(v.string()),
    description: v.optional(v.string()),
    icon: v.optional(v.string()),
    displayOrder: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const { id, ...updates } = args;

    const existing = await ctx.db.get(id);
    if (!existing) throw new Error("Category not found");

    let searchKey = existing.searchKey;

    if (updates.name && updates.name !== existing.name) {
      searchKey = updates.name.replace(/\s+/g, ' ').trim().toLowerCase();
      
      const duplicateName = await ctx.db
        .query("categories")
        .withIndex("by_searchKey", (q) => q.eq("searchKey", searchKey))
        .first();

      if (duplicateName && duplicateName._id !== id) {
        throw new Error(`DUPLICATE_ITEM:${duplicateName._id}`);
      }
    }

    await ctx.db.patch(id, {
      ...updates,
      searchKey,
      updatedAt: Date.now(),
    });
    await ctx.db.insert("activityLogs", { action: "CATEGORY_UPDATED", details: `Category "${existing.name}" updated${args.name ? " → \"" + args.name + "\"" : ""}`, timestamp: Date.now() });

    return await ctx.db.get(id);
  },
});

// Delete category
export const deleteCategory = secureMutation({
  args: { token: v.optional(v.any()), id: v.id("categories") },
  handler: async (ctx, args) => {
    const existing = await ctx.db.get(args.id);
    if (!existing) throw new Error("Category not found");

    // Check if category has ACTIVE products
    const products = await ctx.db
      .query("products")
      .withIndex("by_categoryId", (q) => q.eq("categoryId", args.id))
      .collect();

    const activeProducts = products.filter(p => p.isActive === true);

    if (activeProducts.length > 0) {
      throw new Error("Cannot delete category with active products");
    }

    // Instead of actual delete, we soft delete it
    await ctx.db.patch(args.id, {
      isDeleted: true,
      deletedAt: Date.now(),
      updatedAt: Date.now(),
    });
    await ctx.db.insert("activityLogs", { action: "CATEGORY_DELETED", details: `Category "${existing.name}" moved to trash`, timestamp: Date.now() });
    return args.id;
  },
});

// One-off migration script to populate searchKey on old categories
import { mutation } from "../_generated/server";
export const backfillSearchKeys = mutation({
  args: {},
  handler: async (ctx) => {
    const categories = await ctx.db.query("categories").collect();
    let count = 0;
    for (const c of categories) {
      if (!c.searchKey) {
        const searchKey = c.name.replace(/\s+/g, ' ').trim().toLowerCase();
        await ctx.db.patch(c._id, { searchKey });
        count++;
      }
    }
    return `Backfilled ${count} categories`;
  }
});

// Reorder categories
export const reorderCategories = secureMutation({
  args: {
    updates: v.array(
      v.object({
        id: v.id("categories"),
        displayOrder: v.number(),
      })
    ),
  },
  handler: async (ctx, args) => {
    const results = [];

    for (const { id, displayOrder } of args.updates) {
      const category = await ctx.db.get(id);
      if (!category) continue;

      await ctx.db.patch(id, {
        displayOrder,
        updatedAt: Date.now(),
      });

      results.push(await ctx.db.get(id));
    }

    return results;
  },
});
