/**
 * lib/sync/reports.ts — Reports Sync Module
 * 
 * Handles fetching reports data (sales summaries, inventory value, etc).
 * Read-only operations with offline cache.
 */

import { api } from "@convex/_generated/api"
import { convex, isOnline, offlineStorage, fetchWithCache } from "./core"

// ─── Read Operations ────────────────────────────────────────────────────────

export async function getSalesReport(startDate?: string, endDate?: string): Promise<any> {
  const cacheKey = `sales_report_${startDate || "all"}_${endDate || "all"}`
  
  const serverData = await fetchWithCache(cacheKey, async () => {
    // In a real app, you might pass dates to the query. For now, fetch all receipts and filter.
    const receipts = await convex.query(api.queries.receipts.getReceiptsWithItems, {})
    return processReceiptsForReport(receipts, startDate, endDate)
  })

  if (serverData !== null) return serverData

  console.log("[sync/reports] Using offline cache for sales report")
  const localReceipts = (await offlineStorage.getAll("receipts")) as any[]
  return processReceiptsForReport(localReceipts, startDate, endDate)
}

// Helper to calculate totals from receipts
function processReceiptsForReport(receipts: any[], startDate?: string, endDate?: string) {
  let filtered = receipts
  
  if (startDate) {
    const start = new Date(startDate).getTime()
    filtered = filtered.filter(r => new Date(r.createdAt || r.created_at || r.date).getTime() >= start)
  }
  
  if (endDate) {
    const end = new Date(endDate).getTime()
    filtered = filtered.filter(r => new Date(r.createdAt || r.created_at || r.date).getTime() <= end)
  }

  const totalRevenue = filtered.reduce((sum, r) => sum + (r.total || r.final_total || 0), 0)
  const totalReceived = filtered.reduce((sum, r) => sum + (r.amountReceived || r.amount_received || 0), 0)
  const totalPending = filtered.reduce((sum, r) => sum + (r.pendingAmount || r.pending_amount || 0), 0)

  return {
    totalRevenue,
    totalReceived,
    totalPending,
    receiptCount: filtered.length,
    receipts: filtered
  }
}
