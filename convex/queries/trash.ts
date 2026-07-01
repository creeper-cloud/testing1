import { secureQuery } from "../serverAuth";
import { v } from "convex/values";

const TRASHABLE_TABLES = ["products", "categories", "receipts", "returns", "shopkeepers"] as const;

export const getTrashItems = secureQuery({
  args: { token: v.optional(v.any()) },
  handler: async (ctx) => {
    let trashItems: any[] = [];

    for (const table of TRASHABLE_TABLES) {
      const items = await ctx.db
        .query(table)
        .withIndex("by_isDeleted", (q) => q.eq("isDeleted", true))
        .collect();
      
      const mapped = items.map((item: any) => ({
        id: item._id,
        tableName: table,
        name: item.name || item.receiptNumber || `Return for ${item.receiptId}` || "Unknown Item",
        deletedAt: item.deletedAt || item.updatedAt || Date.now(),
        metadata: table === "products" ? `Price: PKR ${item.price}` :
                  table === "receipts" ? `Total: PKR ${item.total}` :
                  table === "returns" ? `Refund: PKR ${item.totalRefund}` :
                  table === "categories" ? "Product Category" :
                  table === "shopkeepers" ? `Balance: PKR ${item.currentBalance || 0}` : ""
      }));

      trashItems = trashItems.concat(mapped);
    }

    // Sort by deletedAt descending
    return trashItems.sort((a, b) => b.deletedAt - a.deletedAt);
  },
});
