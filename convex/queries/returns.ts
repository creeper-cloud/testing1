import { query } from "../_generated/server";
import { secureMutation, secureQuery } from "../serverAuth";
import { v } from "convex/values";
import { Id } from "../_generated/dataModel";

/**
 * Return Queries
 * 
 * All database read operations related to product returns.
 */

// Get all returns
export const getReturns = secureQuery({
  args: { token: v.optional(v.any()),
    status: v.optional(v.string()),
    limit: v.optional(v.number()),
    skip: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    let query = ctx.db.query("returns").filter((q) => q.neq(q.field("isDeleted"), true));

    if (args.status) {
      query = query.filter((q) => q.eq(q.field("status"), args.status));
    }

    const allReturns = await query.order("desc").collect();
    const skipAmount = args.skip || 0;
    const limitAmount = args.limit || 50;
    return allReturns.slice(skipAmount, skipAmount + limitAmount);
  },
});

// Get return by ID with items
export const getReturnById = secureQuery({
  args: { token: v.optional(v.any()), id: v.id("returns") },
  handler: async (ctx, args) => {
    const ret = await ctx.db.get(args.id);
    if (!ret) return null;

    const items = await ctx.db
      .query("returnItems")
      .withIndex("by_returnId", (q) => q.eq("returnId", args.id))
      .collect();

    // Enrich items with product details
    const enrichedItems = await Promise.all(
      items.map(async (item) => ({
        ...item,
        product: await ctx.db.get(item.productId as Id<"products">),
      }))
    );

    // Get receipt details
    const receipt = await ctx.db.get(ret.receiptId);

    return {
      ...ret,
      items: enrichedItems,
      receipt,
    };
  },
});

// Get returns by user
export const getReturnsByUser = query({
  args: { token: v.optional(v.any()), userId: v.id("users"), limit: v.optional(v.number()) },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("returns")
      .withIndex("by_userId", (q) => q.eq("userId", args.userId))
      .filter((q) => q.neq(q.field("isDeleted"), true))
      .order("desc")
      .take(args.limit || 50);
  },
});

// Get returns by receipt
export const getReturnsByReceipt = query({
  args: { token: v.optional(v.any()), receiptId: v.id("receipts") },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("returns")
      .withIndex("by_receiptId", (q) => q.eq("receiptId", args.receiptId))
      .filter((q) => q.neq(q.field("isDeleted"), true))
      .collect();
  },
});

// Get pending returns
export const getPendingReturns = query({
  args: { token: v.optional(v.any()),},
  handler: async (ctx) => {
    return await ctx.db
      .query("returns")
      .withIndex("by_status", (q) => q.eq("status", "pending"))
      .filter((q) => q.neq(q.field("isDeleted"), true))
      .collect();
  },
});

// Get return statistics
export const getReturnStats = query({
  args: { token: v.optional(v.any()), startDate: v.optional(v.number()), endDate: v.optional(v.number()) },
  handler: async (ctx, args) => {
    let query = ctx.db.query("returns").filter((q) => q.neq(q.field("isDeleted"), true));

    let returns = await query.collect();

    if (args.startDate) {
      returns = returns.filter((r) => r.createdAt >= args.startDate!);
    }
    if (args.endDate) {
      returns = returns.filter((r) => r.createdAt <= args.endDate!);
    }

    const totalRefunded = returns
      .filter((r) => r.status === "approved")
      .reduce((sum, r) => sum + r.totalRefund, 0);

    const pendingCount = returns.filter((r) => r.status === "pending").length;
    const approvedCount = returns.filter((r) => r.status === "approved").length;
    const rejectedCount = returns.filter((r) => r.status === "rejected").length;

    return {
      totalRefunded,
      pendingCount,
      approvedCount,
      rejectedCount,
      totalReturns: returns.length,
    };
  },
});

// Get return count by status
export const getReturnCountByStatus = query({
  args: { token: v.optional(v.any()),},
  handler: async (ctx) => {
    const returns = await ctx.db.query("returns").filter((q) => q.neq(q.field("isDeleted"), true)).collect();

    return {
      pending: returns.filter((r) => r.status === "pending").length,
      approved: returns.filter((r) => r.status === "approved").length,
      rejected: returns.filter((r) => r.status === "rejected").length,
      total: returns.length,
    };
  },
});

// Get all returns with items natively (for UI tables)
export const getAllReturnsWithItems = secureQuery({
  args: { token: v.optional(v.any()),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const returns = await ctx.db.query("returns").filter((q) => q.neq(q.field("isDeleted"), true)).order("desc").take(args.limit || 100);
    return await Promise.all(
      returns.map(async (ret) => {
        const items = await ctx.db
          .query("returnItems")
          .withIndex("by_returnId", (q) => q.eq("returnId", ret._id))
          .collect();
          
        const enrichedItems = await Promise.all(
          items.map(async (item) => {
            const product = await ctx.db.get(item.productId as Id<"products">);
            return {
              ...item,
              productName: product ? product.name : "Unknown Item",
              productImage: product ? product.image : undefined,
            };
          })
        );
          
        let receiptNumber = "Unknown";
        let customerName = "Walk-in Customer";
        let customerPhone = "";
        
        const receipt = await ctx.db.get(ret.receiptId);
        if (receipt) {
          receiptNumber = receipt.receiptNumber || ("RCP-" + String(receipt._id).toUpperCase().slice(-6));
          // Use stored customer info from receipt as default
          customerName = receipt.customerName || customerName;
          customerPhone = receipt.customerPhone || customerPhone;
          // Override with live shopkeeper data if still available
          if (receipt.shopkeeperId) {
            try {
              const shopkeeper = await ctx.db.get(receipt.shopkeeperId);
              if (shopkeeper) {
                customerName = shopkeeper.name;
                customerPhone = shopkeeper.contact || "";
              }
            } catch (e) {
              // Shopkeeper deleted — use stored name/phone from receipt
            }
          }
        }
        
        return {
          ...ret,
          receiptNumber,
          customerName,
          customerPhone,
          items: enrichedItems,
        };
      })
    );
  },
});
