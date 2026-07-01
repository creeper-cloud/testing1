import { secureMutation } from "../serverAuth";
import { v } from "convex/values";
import { Id, TableNames } from "../_generated/dataModel";

const TRASHABLE_TABLES = ["products", "categories", "receipts", "returns", "shopkeepers"] as const;
type TrashableTableName = typeof TRASHABLE_TABLES[number];

export const restoreItem = secureMutation({
  args: { 
    token: v.optional(v.any()),
    id: v.string(),
    tableName: v.string(),
  },
  handler: async (ctx, args) => {
    if (!TRASHABLE_TABLES.includes(args.tableName as any)) {
      throw new Error("Invalid table name for restore");
    }
    const table = args.tableName as TrashableTableName;
    const docId = args.id as Id<typeof table>;

    const existing = await ctx.db.get(docId);
    if (!existing) throw new Error("Item not found");

    await ctx.db.patch(docId, {
      isDeleted: false,
      deletedAt: undefined,
      updatedAt: Date.now(),
    });

    await ctx.db.insert("activityLogs", { 
      action: "TRASH_RESTORED", 
      details: `Restored item from ${table}`, 
      timestamp: Date.now() 
    });

    return true;
  },
});

export const permanentlyDeleteItem = secureMutation({
  args: { 
    token: v.optional(v.any()),
    id: v.string(),
    tableName: v.string(),
  },
  handler: async (ctx, args) => {
    if (!TRASHABLE_TABLES.includes(args.tableName as any)) {
      throw new Error("Invalid table name for deletion");
    }
    const table = args.tableName as TrashableTableName;
    const docId = args.id as Id<typeof table>;

    const existing = await ctx.db.get(docId);
    if (!existing) return true; // Already deleted

    // Clean up associated items for receipts and returns
    if (table === "receipts") {
      const items = await ctx.db
        .query("receiptItems")
        .withIndex("by_receiptId", (q) => q.eq("receiptId", docId as Id<"receipts">))
        .collect();
      for (const item of items) {
        await ctx.db.delete(item._id);
      }
    } else if (table === "returns") {
      const items = await ctx.db
        .query("returnItems")
        .withIndex("by_returnId", (q) => q.eq("returnId", docId as Id<"returns">))
        .collect();
      for (const item of items) {
        await ctx.db.delete(item._id);
      }
    }

    await ctx.db.delete(docId);

    await ctx.db.insert("activityLogs", { 
      action: "TRASH_PERMANENTLY_DELETED", 
      details: `Permanently deleted item from ${table}`, 
      timestamp: Date.now() 
    });

    return true;
  },
});

export const emptyTrash = secureMutation({
  args: { token: v.optional(v.any()) },
  handler: async (ctx) => {
    let count = 0;
    
    for (const table of TRASHABLE_TABLES) {
      const items = await ctx.db
        .query(table)
        .withIndex("by_isDeleted", (q) => q.eq("isDeleted", true))
        .collect();
        
      for (const item of items) {
        // Clean up associated items for receipts and returns
        if (table === "receipts") {
          const rItems = await ctx.db
            .query("receiptItems")
            .withIndex("by_receiptId", (q) => q.eq("receiptId", item._id as Id<"receipts">))
            .collect();
          for (const rItem of rItems) {
            await ctx.db.delete(rItem._id);
          }
        } else if (table === "returns") {
          const retItems = await ctx.db
            .query("returnItems")
            .withIndex("by_returnId", (q) => q.eq("returnId", item._id as Id<"returns">))
            .collect();
          for (const retItem of retItems) {
            await ctx.db.delete(retItem._id);
          }
        }

        await ctx.db.delete(item._id);
        count++;
      }
    }

    if (count > 0) {
      await ctx.db.insert("activityLogs", { 
        action: "TRASH_EMPTIED", 
        details: `Emptied ${count} items from trash`, 
        timestamp: Date.now() 
      });
    }

    return count;
  },
});

import { mutation } from "../_generated/server";

export const migrateInactiveProducts = mutation({
  args: { token: v.optional(v.any()) },
  handler: async (ctx) => {
    const products = await ctx.db.query("products").collect();
    const inactiveProducts = products.filter(p => p.isActive === false);
      
    let count = 0;
    for (const p of inactiveProducts) {
      if (!p.isDeleted) {
        await ctx.db.patch(p._id, {
          isDeleted: true,
          deletedAt: p.updatedAt || Date.now()
        });
        count++;
      }
    }
    
    return `Migrated ${count} inactive products to the trashbin`;
  }
});


