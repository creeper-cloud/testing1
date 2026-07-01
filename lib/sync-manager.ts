/**
 * lib/sync-manager.ts — The Aggregator
 * 
 * This file replaces the massive, error-prone custom sync manager.
 * It now simply aggregates and re-exports all the methods from our 
 * modular Replicache-powered domain files.
 * 
 * By keeping this interface the same, your existing React components
 * do not need to be rewritten, but under the hood, they now use the 
 * ultra-stable modular hybrid engine.
 */

import { isOnline, clearCache, offlineStorage, setSimulatedOffline } from "./sync/core"

// Import modular domains
import * as productSync from "./sync/products"
import * as categorySync from "./sync/categories"
import * as receiptSync from "./sync/receipts"
import * as returnSync from "./sync/returns"
import * as shopkeeperSync from "./sync/shopkeepers"
import * as dashboardSync from "./sync/dashboard"
import * as dealsSync from "./sync/deals"
import * as catalogSync from "./sync/catalog"
import * as reportsSync from "./sync/reports"
import * as settingsSync from "./sync/settings"
import * as usersSync from "./sync/users"

// ─── BACKGROUND SYNC DAEMON ────────────────────────────────────────────────

/**
 * Periodically tries to flush all queues if online.
 * This runs automatically in the background.
 */
function startBackgroundSyncDaemon() {
  if (typeof window === "undefined") return

  setInterval(async () => {
    if (!isOnline()) return

    try {
      // Flush queues in parallel
      await Promise.allSettled([
        productSync.flushProductMutations(),
        categorySync.flushCategoryMutations(),
        receiptSync.flushReceiptMutations(),
        returnSync.flushReturnMutations(),
        shopkeeperSync.flushShopkeeperMutations(),
        dealsSync.flushDealMutations(),
      ])
    } catch (e) {
      console.error("[sync-daemon] Error during background flush:", e)
    }
  }, 10_000) // Every 10 seconds
}

// Start the daemon automatically in the browser
if (typeof window !== "undefined") {
  setTimeout(startBackgroundSyncDaemon, 2000)
}

// ─── LEGACY SYNC MANAGER INTERFACE ─────────────────────────────────────────

export const syncManager = {
  // Connection state
  isOnline,
  setSimulatedOffline,

  // Explicit sync trigger (for manual "Sync Now" buttons)
  syncToServer: async () => {
    if (!isOnline()) return { success: false, synced: 0, failed: 0 }
    
    let totalFlushed = 0
    try {
      const results = await Promise.all([
        productSync.flushProductMutations(),
        categorySync.flushCategoryMutations(),
        receiptSync.flushReceiptMutations(),
        returnSync.flushReturnMutations(),
        shopkeeperSync.flushShopkeeperMutations(),
        dealsSync.flushDealMutations(),
      ])
      totalFlushed = results.reduce((a, b) => a + b, 0)
      return { success: true, synced: totalFlushed, failed: 0 }
    } catch (e) {
      return { success: false, synced: totalFlushed, failed: 1 }
    }
  },

  // Pull fresh data from server into local offline storage
  syncFromServer: async () => {
    if (!isOnline()) return

    try {
      // Clear all caches so next get* call fetches fresh from Convex
      clearCache()

      // Re-populate offline storage with fresh server data
      const [products, categories, receipts, returns, shopkeepers] = await Promise.allSettled([
        productSync.getProducts(),
        categorySync.getCategories(),
        receiptSync.getReceipts(),
        returnSync.getReturns(),
        shopkeeperSync.getShopkeepers(),
      ])

      // Save fresh data to offline storage for offline access
      if (products.status === "fulfilled" && products.value) {
        for (const item of products.value) await offlineStorage.save("products", item)
      }
      if (categories.status === "fulfilled" && categories.value) {
        for (const item of categories.value) await offlineStorage.save("categories", item)
      }

      // Notify UI components to reload their data
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("data-synced-from-server"))
      }
    } catch (e) {
      console.error("[sync-manager] syncFromServer failed:", e)
    }
  },

  // Full two-way sync: push local changes, then pull fresh server data
  manualSync: async () => {
    // Step 1: Push any pending local changes to server
    const pushResult = await syncManager.syncToServer()

    // Step 2: Pull fresh data from server
    await syncManager.syncFromServer()

    // Notify UI to refresh
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("force-data-reload"))
    }

    return pushResult
  },


  // ─── Products ───
  getProducts: productSync.getProducts,
  saveProduct: productSync.saveProduct,
  deleteProduct: productSync.deleteProduct,
  updateProductStock: productSync.updateProductStock,

  // ─── Categories ───
  getCategories: categorySync.getCategories,
  saveCategory: categorySync.saveCategory,
  deleteCategory: categorySync.deleteCategory,

  // ─── Receipts ───
  getReceipts: receiptSync.getReceipts,
  createReceipt: receiptSync.createReceipt,
  deleteReceipt: receiptSync.deleteReceipt,

  // ─── Returns ───
  getReturns: returnSync.getReturns,
  createReturn: returnSync.createReturn,
  saveReturn: returnSync.createReturn, // Alias: saveReturn = createReturn (handles offline saving internally)
  deleteReturn: returnSync.deleteReturn,

  // ─── Shopkeepers ───
  getShopkeepers: shopkeeperSync.getShopkeepers,
  getShopkeeperByPhone: shopkeeperSync.getShopkeeperByPhone,
  getShopkeeperDetails: shopkeeperSync.getShopkeeperDetails,
  createOrUpdateShopkeeper: shopkeeperSync.createOrUpdateShopkeeper,
  saveShopkeeper: shopkeeperSync.saveShopkeeper,
  savePaymentHistory: shopkeeperSync.savePaymentHistory,
  deleteShopkeeper: shopkeeperSync.deleteShopkeeper,

  // ─── Dashboard ───
  getDashboardMetrics: dashboardSync.getDashboardMetrics,
  getRecentActivity: dashboardSync.getRecentActivity,

  // ─── Deals ───
  getDeals: dealsSync.getDeals,
  createDeal: dealsSync.createDeal,
  updateDeal: dealsSync.updateDeal,
  deleteDeal: dealsSync.deleteDeal,

  // ─── Catalog ───
  getCatalogProducts: catalogSync.getCatalogProducts,
  getCatalogCategories: catalogSync.getCatalogCategories,

  // ─── Reports ───
  getSalesReport: reportsSync.getSalesReport,

  // ─── Settings ───
  getSettings: settingsSync.getSettings,
  updateSettings: settingsSync.updateSettings,

  // ─── Users ───
  getUsers: usersSync.getUsers,
  createUser: usersSync.createUser,
  updateUserRole: usersSync.updateUserRole,
  deleteUser: usersSync.deleteUser,
}
