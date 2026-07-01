import { mutation } from "../_generated/server";
import { v } from "convex/values";

// Log a single product edit
export const logProductEdit = mutation({
  args: { token: v.optional(v.any()),
    productId: v.string(),
    field: v.string(),
    oldValue: v.string(),
    newValue: v.string(),
  },
  handler: async (ctx, args) => {
    const id = await ctx.db.insert("productEditHistory", {
      ...args,
      editedAt: Date.now(),
    });
    await ctx.db.insert("activityLogs", { action: "PRODUCT_EDIT_LOGGED", details: `Product ${args.productId} field "${args.field}" changed: "${args.oldValue}" → "${args.newValue}"`, timestamp: Date.now() });
    return id;
  },
});

// Log multiple product edits at once (batch)
export const logProductEdits = mutation({
  args: { token: v.optional(v.any()),
    edits: v.array(
      v.object({
        productId: v.string(),
        field: v.string(),
        oldValue: v.string(),
        newValue: v.string(),
      })
    ),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    for (const edit of args.edits) {
      await ctx.db.insert("productEditHistory", {
        ...edit,
        editedAt: now,
      });
    }
    if (args.edits.length > 0) {
      const fields = args.edits.map(e => e.field).join(", ");
      await ctx.db.insert("activityLogs", { action: "PRODUCT_EDITS_BATCH", details: `Product ${args.edits[0].productId} batch edit: ${args.edits.length} fields changed (${fields})`, timestamp: now });
    }
  },
});
