const { ConvexHttpClient } = require("convex/browser");
require("dotenv").config({ path: ".env.local" });
const client = new ConvexHttpClient(process.env.NEXT_PUBLIC_CONVEX_URL);
async function run() {
  const result = await client.query("queries/trash:getTrashItems", {});
  console.log("Trash items:", result.length);
}
run();
