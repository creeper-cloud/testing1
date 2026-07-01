const { ConvexHttpClient } = require("convex/browser");
require("dotenv").config({ path: ".env.local" });

const client = new ConvexHttpClient(process.env.NEXT_PUBLIC_CONVEX_URL);

async function run() {
  const products = await client.query("queries/products:getProducts", {});
  console.log("Active Products count:", products.length);
  // We can't query all directly from the client without a custom query.
}
run();
