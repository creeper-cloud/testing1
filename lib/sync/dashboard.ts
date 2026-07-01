/**
 * lib/sync/dashboard.ts — Dashboard Sync Module
 * 
 * Handles dashboard-specific data fetching:
 *   - Metrics (total sales, revenue, stock alerts)
 *   - Recent activity feed
 *   - All read-only, no write operations
 */

import { api } from "@convex/_generated/api"
import { convex, isOnline, offlineStorage, fetchWithCache } from "./core"

// ─── Helper ─────────────────────────────────────────────────────────────────

function formatTimeAgo(dateString: string): string {
  const now = new Date()
  const date = new Date(dateString)
  const diffInMinutes = Math.floor((now.getTime() - date.getTime()) / (1000 * 60))
  if (diffInMinutes < 1) return "Just now"
  if (diffInMinutes < 60) return `${diffInMinutes} minutes ago`
  const diffInHours = Math.floor(diffInMinutes / 60)
  if (diffInHours < 24) return `${diffInHours} hours ago`
  const diffInDays = Math.floor(diffInHours / 24)
  return `${diffInDays} days ago`
}

// ─── Dashboard Metrics ──────────────────────────────────────────────────────

export async function getDashboardMetrics(): Promise<any> {
  if (!isOnline()) {
    console.log("[sync/dashboard] Offline — computing metrics from IndexedDB cache")
    try {
      const products = await offlineStorage.getAll("products") as any[]
      const receipts = await offlineStorage.getAll("receipts") as any[]
      const lowStockProducts = products.filter((p: any) => 
        p.is_active !== false && (p.current_stock || p.stock || 0) <= (p.min_stock_level || p.lowStockAlert || 5)
      )
      const totalRevenue = receipts.reduce((sum: number, r: any) => sum + (r.total || r.final_total || 0), 0)
      return {
        totalSales: receipts.length,
        totalRevenue,
        totalProducts: products.filter((p: any) => p.is_active !== false).length,
        lowStockCount: lowStockProducts.length,
        lowStockProducts: lowStockProducts.map((p: any) => ({
          id: p.id || p._id,
          name: p.name,
          current_stock: p.current_stock || p.stock || 0,
          min_stock_level: p.min_stock_level || p.lowStockAlert || 0,
        })),
        recentSales: receipts.slice(-5).reverse(),
      }
    } catch (e) {
      console.warn("[sync/dashboard] Failed to read offline cache:", e)
      return { totalSales: 0, totalRevenue: 0, totalProducts: 0, lowStockCount: 0, lowStockProducts: [], recentSales: [] }
    }
  }

  const data = await convex.query(api.queries.metrics.getDashboardMetrics)
  return {
    ...data,
    lowStockProducts: data.lowStockProducts.map((p: any) => ({
      id: p._id,
      name: p.name,
      current_stock: p.stock || 0,
      min_stock_level: p.lowStockAlert || 0,
    })),
  }
}

// ─── Recent Activity ────────────────────────────────────────────────────────

export async function getRecentActivity(limit = 5): Promise<any[]> {
  if (!isOnline()) {
    console.log("[sync/dashboard] Offline — no recent activity available")
    return []
  }

  try {
    const activityData: any = await convex.query((api as any).stockMovements?.getRecentActivity || (() => null), { limit })
    
    if (!activityData) return []

    const activities = [
      ...(activityData.receipts || []).map((r: any) => ({
        id: `receipt-${r._id}`,
        type: "sale" as const,
        description: `Receipt - PKR ${(r.total || 0).toLocaleString()}`,
        time: formatTimeAgo(new Date(r.createdAt).toISOString()),
        status: "completed" as const,
      })),
      ...(activityData.returns || []).map((r: any) => ({
        id: `return-${r._id}`,
        type: "return" as const,
        description: `Return - PKR ${(r.totalRefund || 0).toLocaleString()}`,
        time: formatTimeAgo(new Date(r.createdAt).toISOString()),
        status: r.status as "pending" | "completed" | "cancelled",
      })),
      ...(activityData.lowStockAlerts || []).map((p: any) => ({
        id: `stock-${p._id}`,
        type: "stock" as const,
        description: `Low stock alert: ${p.name}`,
        time: formatTimeAgo(new Date(p.updatedAt).toISOString()),
        status: "warning" as const,
      })),
    ]

    return activities
      .sort((a, b) => new Date(b.time).getTime() - new Date(a.time).getTime())
      .slice(0, limit)
  } catch {
    return []
  }
}
