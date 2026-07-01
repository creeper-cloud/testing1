import { mutation } from "../_generated/server";
import { secureMutation, secureQuery } from "../serverAuth";
import { v } from "convex/values";

// Create a new deal
export const createDeal = secureMutation({
  args: { token: v.optional(v.any()),
    name: v.string(),
    description: v.optional(v.string()),
    discountPercent: v.number(),
    productIds: v.array(v.string()),
    isActive: v.boolean(),
    color: v.string(),
  },
  handler: async (ctx, args) => {
    const id = await ctx.db.insert("deals", {
      ...args,
      createdAt: Date.now(),
    });
    await ctx.db.insert("activityLogs", { action: "DEAL_CREATED", details: `Deal "${args.name}" created | ${args.discountPercent}% off | ${args.productIds.length} products | Active: ${args.isActive}`, timestamp: Date.now() });
    return id;
  },
});

// Update an existing deal
export const updateDeal = secureMutation({
  args: { token: v.optional(v.any()),
    id: v.id("deals"),
    name: v.string(),
    description: v.optional(v.string()),
    discountPercent: v.number(),
    productIds: v.array(v.string()),
    isActive: v.boolean(),
    color: v.string(),
  },
  handler: async (ctx, args) => {
    const { id, ...updates } = args;
    await ctx.db.patch(id, updates);
    await ctx.db.insert("activityLogs", { action: "DEAL_UPDATED", details: `Deal "${args.name}" updated | ${args.discountPercent}% off | Active: ${args.isActive}`, timestamp: Date.now() });
  },
});

// Delete a deal
export const deleteDeal = secureMutation({
  args: { token: v.optional(v.any()),
    id: v.id("deals"),
  },
  handler: async (ctx, args) => {
    const deal = await ctx.db.get(args.id);
    await ctx.db.delete(args.id);
    await ctx.db.insert("activityLogs", { action: "DEAL_DELETED", details: `Deal "${deal?.name || args.id}" deleted`, timestamp: Date.now() });
  },
});
