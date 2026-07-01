/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";
import type * as actions_activityLogger from "../actions/activityLogger.js";
import type * as crons from "../crons.js";
import type * as mutations_activityLog from "../mutations/activityLog.js";
import type * as mutations_auth from "../mutations/auth.js";
import type * as mutations_cart from "../mutations/cart.js";
import type * as mutations_categories from "../mutations/categories.js";
import type * as mutations_checkout from "../mutations/checkout.js";
import type * as mutations_deals from "../mutations/deals.js";
import type * as mutations_migrate from "../mutations/migrate.js";
import type * as mutations_paymentHistory from "../mutations/paymentHistory.js";
import type * as mutations_productEditHistory from "../mutations/productEditHistory.js";
import type * as mutations_products from "../mutations/products.js";
import type * as mutations_receipts from "../mutations/receipts.js";
import type * as mutations_returns from "../mutations/returns.js";
import type * as mutations_shopkeepers from "../mutations/shopkeepers.js";
import type * as mutations_stockMovements from "../mutations/stockMovements.js";
import type * as mutations_trash from "../mutations/trash.js";
import type * as mutations_users from "../mutations/users.js";
import type * as queries_activityLogs from "../queries/activityLogs.js";
import type * as queries_cart from "../queries/cart.js";
import type * as queries_categories from "../queries/categories.js";
import type * as queries_checkout from "../queries/checkout.js";
import type * as queries_deals from "../queries/deals.js";
import type * as queries_metrics from "../queries/metrics.js";
import type * as queries_productEditHistory from "../queries/productEditHistory.js";
import type * as queries_products from "../queries/products.js";
import type * as queries_receipts from "../queries/receipts.js";
import type * as queries_returns from "../queries/returns.js";
import type * as queries_shopkeepers from "../queries/shopkeepers.js";
import type * as queries_trash from "../queries/trash.js";
import type * as queries_users from "../queries/users.js";
import type * as serverAuth from "../serverAuth.js";

/**
 * A utility for referencing Convex functions in your app's API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
declare const fullApi: ApiFromModules<{
  "actions/activityLogger": typeof actions_activityLogger;
  crons: typeof crons;
  "mutations/activityLog": typeof mutations_activityLog;
  "mutations/auth": typeof mutations_auth;
  "mutations/cart": typeof mutations_cart;
  "mutations/categories": typeof mutations_categories;
  "mutations/checkout": typeof mutations_checkout;
  "mutations/deals": typeof mutations_deals;
  "mutations/migrate": typeof mutations_migrate;
  "mutations/paymentHistory": typeof mutations_paymentHistory;
  "mutations/productEditHistory": typeof mutations_productEditHistory;
  "mutations/products": typeof mutations_products;
  "mutations/receipts": typeof mutations_receipts;
  "mutations/returns": typeof mutations_returns;
  "mutations/shopkeepers": typeof mutations_shopkeepers;
  "mutations/stockMovements": typeof mutations_stockMovements;
  "mutations/trash": typeof mutations_trash;
  "mutations/users": typeof mutations_users;
  "queries/activityLogs": typeof queries_activityLogs;
  "queries/cart": typeof queries_cart;
  "queries/categories": typeof queries_categories;
  "queries/checkout": typeof queries_checkout;
  "queries/deals": typeof queries_deals;
  "queries/metrics": typeof queries_metrics;
  "queries/productEditHistory": typeof queries_productEditHistory;
  "queries/products": typeof queries_products;
  "queries/receipts": typeof queries_receipts;
  "queries/returns": typeof queries_returns;
  "queries/shopkeepers": typeof queries_shopkeepers;
  "queries/trash": typeof queries_trash;
  "queries/users": typeof queries_users;
  serverAuth: typeof serverAuth;
}>;
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;
