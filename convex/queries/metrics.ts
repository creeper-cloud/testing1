import { v } from "convex/values";
import { query } from "../_generated/server";
import { secureMutation, secureQuery } from "../serverAuth";

export const getDashboardMetrics = secureQuery({
  args: { token: v.optional(v.any()),},
  handler: async (ctx) => {
    const products = await ctx.db.query("products").filter((q) => q.eq(q.field("isActive"), true)).collect();
    const categories = await ctx.db.query("categories").collect();
    const shopkeepers = await ctx.db.query("shopkeepers").filter((q) => q.eq(q.field("isActive"), true)).collect();
    const receipts = await ctx.db.query("receipts").collect();

    // Today's receipts
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayMs = today.getTime();
    
    const todayReceipts = receipts.filter((r) => r.createdAt >= todayMs);
    const todayRevenue = todayReceipts.reduce((sum, r) => sum + r.total, 0);

    // Low stock items
    const lowStockItemsCount = products.filter((p) => p.stock <= (p.lowStockAlert || 5)).length;

    // Monthly growth logic
    const thisMonth = new Date();
    thisMonth.setDate(1);
    thisMonth.setHours(0, 0, 0, 0);
    const thisMonthStart = thisMonth.getTime();

    const lastMonth = new Date(thisMonth);
    lastMonth.setMonth(lastMonth.getMonth() - 1);
    const lastMonthStart = lastMonth.getTime();

    const thisMonthSales = receipts.filter((r) => r.createdAt >= thisMonthStart);
    const lastMonthSales = receipts.filter((r) => r.createdAt >= lastMonthStart && r.createdAt < thisMonthStart);

    const thisMonthTotal = thisMonthSales.reduce((sum, r) => sum + r.total, 0);
    const lastMonthTotal = lastMonthSales.reduce((sum, r) => sum + r.total, 0);
    const monthlyGrowth = lastMonthTotal > 0 ? ((thisMonthTotal - lastMonthTotal) / lastMonthTotal) * 100 : 0;

    return {
      totalProducts: products.length,
      totalCategories: categories.length,
      todayReceipts: todayReceipts.length,
      todayRevenue,
      lowStockItems: lowStockItemsCount,
      activeShopkeepers: shopkeepers.length,
      monthlyGrowth: Math.round(monthlyGrowth * 10) / 10,
      lowStockProducts: products.filter((p) => p.stock <= (p.lowStockAlert || 5)),
    };
  },
});
