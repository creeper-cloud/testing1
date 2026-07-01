import { secureMutation, secureQuery } from "../serverAuth";
import { v } from "convex/values";
import { Id } from "../_generated/dataModel";

/**
 * Receipt Queries
 * 
 * All database read operations related to sales receipts.
 */

// Get all receipts with pagination
export const getReceipts = secureQuery({
  args: { token: v.optional(v.any()),
    limit: v.optional(v.number()),
    skip: v.optional(v.number()),
    status: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    let query = ctx.db.query("receipts").filter((q) => q.neq(q.field("isDeleted"), true));

    if (args.status) {
      query = query.filter((q) => q.eq(q.field("status"), args.status));
    }

    const allReceipts = await query.order("desc").collect();
    const skipAmount = args.skip || 0;
    const limitAmount = args.limit || 50;
    return allReceipts.slice(skipAmount, skipAmount + limitAmount);
  },
});

// Get all receipts with items natively (for UI tables)
export const getReceiptsWithItems = secureQuery({
  args: { token: v.optional(v.any()),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const receipts = await ctx.db.query("receipts").filter((q) => q.neq(q.field("isDeleted"), true)).order("desc").take(args.limit || 100);
    return await Promise.all(
      receipts.map(async (receipt) => {
        const items = await ctx.db
          .query("receiptItems")
          .withIndex("by_receiptId", (q) => q.eq("receiptId", receipt._id))
          .collect();
          
        let customerName = receipt.customerName || "Walk-in Customer";
        let customerPhone = receipt.customerPhone || "";
        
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
        
        return {
          ...receipt,
          customerName,
          customerPhone,
          items,
        };
      })
    );
  },
});

// Get receipt by ID with items
export const getReceiptById = secureQuery({
  args: { token: v.optional(v.any()), id: v.id("receipts") },
  handler: async (ctx, args) => {
    const receipt = await ctx.db.get(args.id);
    if (!receipt) return null;

    const items = await ctx.db
      .query("receiptItems")
      .withIndex("by_receiptId", (q) => q.eq("receiptId", args.id))
      .collect();

    // Enrich items with product details
    const enrichedItems = await Promise.all(
      items.map(async (item) => ({
        ...item,
        product: await ctx.db.get(item.productId as Id<"products">),
      }))
    );

    return {
      ...receipt,
      items: enrichedItems,
    };
  },
});

// Get receipts by user
export const getReceiptsByUser = secureQuery({
  args: { token: v.optional(v.any()), userId: v.id("users"), limit: v.optional(v.number()) },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("receipts")
      .withIndex("by_userId", (q) => q.eq("userId", args.userId))
      .filter((q) => q.neq(q.field("isDeleted"), true))
      .order("desc")
      .take(args.limit || 50);
  },
});

// Get receipt statistics
export const getReceiptStats = secureQuery({
  args: { token: v.optional(v.any()), startDate: v.optional(v.number()), endDate: v.optional(v.number()) },
  handler: async (ctx, args) => {
    let query = ctx.db.query("receipts").filter((q) => q.and(q.eq(q.field("status"), "completed"), q.neq(q.field("isDeleted"), true)));

    const receipts = await query.collect();

    let filtered = receipts;
    if (args.startDate) {
      filtered = filtered.filter((r) => r.createdAt >= args.startDate!);
    }
    if (args.endDate) {
      filtered = filtered.filter((r) => r.createdAt <= args.endDate!);
    }

    const totalSales = filtered.reduce((sum, r) => sum + r.total, 0);
    const totalReceipts = filtered.length;
    const avgSale = totalReceipts > 0 ? totalSales / totalReceipts : 0;

    return {
      totalSales,
      totalReceipts,
      avgSale,
      startDate: args.startDate,
      endDate: args.endDate,
    };
  },
});

// Get receipts by date range
export const getReceiptsByDateRange = secureQuery({
  args: { token: v.optional(v.any()), startDate: v.number(), endDate: v.number() },
  handler: async (ctx, args) => {
    const receipts = await ctx.db.query("receipts").filter((q) => q.neq(q.field("isDeleted"), true)).collect();

    return receipts.filter(
      (r) => r.createdAt >= args.startDate && r.createdAt <= args.endDate
    );
  },
});

// Get daily sales summary
export const getDailySalesSummary = secureQuery({
  args: { token: v.optional(v.any()), days: v.optional(v.number()) },
  handler: async (ctx, args) => {
    const daysBack = args.days || 30;
    const cutoffDate = Date.now() - daysBack * 24 * 60 * 60 * 1000;

    const receipts = await ctx.db
      .query("receipts")
      .filter((q) => q.and(q.eq(q.field("status"), "completed"), q.neq(q.field("isDeleted"), true)))
      .collect()
      .then((all) => all.filter((r) => r.createdAt >= cutoffDate));

    // Group by day
    const byDay: Record<string, number> = {};
    receipts.forEach((receipt) => {
      const date = new Date(receipt.createdAt).toISOString().split("T")[0];
      byDay[date] = (byDay[date] || 0) + receipt.total;
    });

    return Object.entries(byDay)
      .map(([date, total]) => ({ date, total }))
      .sort((a, b) => a.date.localeCompare(b.date));
  },
});

// Get receipt count
export const getReceiptCount = secureQuery({
  args: { token: v.optional(v.any()), status: v.optional(v.string()) },
  handler: async (ctx, args) => {
    let query = ctx.db.query("receipts").filter((q) => q.neq(q.field("isDeleted"), true));

    if (args.status) {
      query = query.filter((q) => q.eq(q.field("status"), args.status));
    }

    const receipts = await query.collect();
    return receipts.length;
  },
});

/**
 * Get all receipts that belong to a customer by phone number.
 * Matches via shopkeepers.contact field.
 * Used by viewer's order history to show receipts the shop owner created from their checkout link.
 */
export const getReceiptsByCustomerPhone = secureQuery({
  args: { token: v.optional(v.any()), phone: v.string() },
  handler: async (ctx, args) => {
    if (!args.phone) return [];

    // Find all shopkeepers with this phone number
    const shopkeepers = await ctx.db
      .query("shopkeepers")
      .filter((q) => q.eq(q.field("contact"), args.phone))
      .collect();

    if (shopkeepers.length === 0) return [];

    // Fetch receipts for these shopkeepers using the by_shopkeeperId index
    const allReceipts: any[] = [];
    for (const sk of shopkeepers) {
      const recs = await ctx.db
        .query("receipts")
        .withIndex("by_shopkeeperId", (q) => q.eq("shopkeeperId", sk._id))
        .filter((q) => q.neq(q.field("isDeleted"), true))
        .order("desc")
        .take(50);
      for (const r of recs) {
        const items = await ctx.db
          .query("receiptItems")
          .withIndex("by_receiptId", (q) => q.eq("receiptId", r._id))
          .collect();
        allReceipts.push({ ...r, items, customerName: sk.name || "" });
      }
    }

    return allReceipts.sort((a, b) => b.createdAt - a.createdAt);
  },
});
