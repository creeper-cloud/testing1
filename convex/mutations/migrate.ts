import { mutation } from "../_generated/server";

export const backfillLocations = mutation({
  args: {},
  handler: async (ctx) => {
    // 1. Backfill system users
    const users = await ctx.db.query("users").collect();
    let usersUpdated = 0;
    for (const user of users) {
      if (!user.location) {
        await ctx.db.patch(user._id, { location: "Gojra" });
        usersUpdated++;
      }
    }

    // 2. Backfill shopkeepers (customers)
    const shopkeepers = await ctx.db.query("shopkeepers").collect();
    let shopkeepersUpdated = 0;
    for (const sk of shopkeepers) {
      if (!sk.address) {
        await ctx.db.patch(sk._id, { address: "Gojra" });
        shopkeepersUpdated++;
      }
    }

    // 3. Backfill receipts
    const receipts = await ctx.db.query("receipts").collect();
    let receiptsUpdated = 0;
    for (const receipt of receipts) {
      if (!receipt.customerLocation) {
        let loc = "Gojra";
        if (receipt.shopkeeperId) {
          const sk = await ctx.db.get(receipt.shopkeeperId);
          if (sk && sk.address) loc = sk.address;
        }
        await ctx.db.patch(receipt._id, { customerLocation: loc });
        receiptsUpdated++;
      }
    }

    return {
      success: true,
      usersUpdated,
      shopkeepersUpdated,
      receiptsUpdated
    };
  }
});
