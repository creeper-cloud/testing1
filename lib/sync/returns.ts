/**
 * lib/sync/returns.ts — Returns Sync Module
 * 
 * Handles all product return operations:
 *   - Creating returns with items
 *   - Fetching returns with enriched product/receipt details
 *   - Deleting returns (hard delete)
 */

import { api } from "@convex/_generated/api"
import {
  convex,
  isOnline,
  offlineStorage,
  clearCache,
  enqueueMutation,
  dequeueMutation,
  markMutationFailed,
  getPendingMutations,
} from "./core"

// ─── Read Operations ────────────────────────────────────────────────────────

export async function getReturns(): Promise<any[]> {
  if (isOnline()) {
    try {
      const returns: any[] = await convex.query(api.queries.returns.getAllReturnsWithItems, {})
      const flattened = flattenReturns(returns)

      // Update offline cache
      for (const r of flattened) await offlineStorage.save("returns", r)
      return flattened
    } catch (e) {
      console.warn("[sync/returns] Failed to fetch from server:", e)
    }
  }

  console.log("[sync/returns] Using offline cache")
  return await offlineStorage.getAll("returns")
}

// ─── Write Operations ───────────────────────────────────────────────────────

export async function createReturn(returnData: any): Promise<any> {
  const returnNumber = returnData.return_number || ("RET" + Date.now())

  // Save to offline storage first for immediate UI
  const offlineEntry = {
    id: crypto.randomUUID(),
    ...returnData,
    return_number: returnNumber,
    created_at: new Date().toISOString(),
  }
  await offlineStorage.save("returns", offlineEntry)

  if (isOnline()) {
    const mutationId = enqueueMutation("returns", "create", returnData)
    try {
      const totalRefundAmt = returnData.items
        ? returnData.items.reduce((sum: number, item: any) => sum + item.total_price, 0)
        : 0

      const returnId = await convex.mutation(api.mutations.returns.createReturn, {
        receiptId: returnData.original_receipt_id as any,
        items: (returnData.items || []).map((i: any) => ({
          productId: i.product_id as any,
          quantity: i.quantity,
          refundAmount: i.total_price,
        })),
        reason: returnData.reason || "",
        totalRefund: totalRefundAmt,
        notes: returnData.description || "",
      })

      dequeueMutation(mutationId)
      clearCache("returns")
      return { id: returnId, return_number: returnNumber }
    } catch (e: any) {
      markMutationFailed(mutationId, e.message)
      console.error("[sync/returns] Failed to create return on server:", e.message)
    }
  }

  return { id: offlineEntry.id, return_number: returnNumber }
}

export async function deleteReturn(returnId: string): Promise<void> {
  await offlineStorage.delete("returns", returnId)

  if (isOnline()) {
    const mutationId = enqueueMutation("returns", "delete", { id: returnId })
    try {
      await convex.mutation(api.mutations.returns.deleteReturn, { id: returnId as any })
      dequeueMutation(mutationId)
      clearCache("returns")
    } catch (e: any) {
      markMutationFailed(mutationId, e.message)
    }
  }
}

// ─── Helpers ────────────────────────────────────────────────────────────────

function flattenReturns(returns: any[]): any[] {
  const flattened = []
  for (const r of returns) {
    if (r.items && r.items.length > 0) {
      for (const item of r.items) {
        flattened.push({
          id: r._id,
          return_number: r._id,
          receiptId: r.receiptNumber,
          customerName: r.customerName,
          customerPhone: r.customerPhone,
          productId: item.productId,
          productName: item.productName,
          productImage: item.productImage,
          quantity: item.quantity,
          amount: item.refundAmount,
          reason: r.reason,
          status: r.status,
          description: r.notes,
          notes: r.notes,
          date: new Date(r.createdAt).toISOString(),
        })
      }
    } else {
      flattened.push({
        id: r._id,
        return_number: r._id,
        receiptId: r.receiptNumber,
        customerName: r.customerName,
        customerPhone: r.customerPhone,
        amount: r.totalRefund,
        reason: r.reason,
        status: r.status,
        date: new Date(r.createdAt).toISOString(),
      })
    }
  }
  return flattened
}

// ─── Flush ──────────────────────────────────────────────────────────────────

export async function flushReturnMutations(): Promise<number> {
  const pending = getPendingMutations("returns")
  let flushed = 0

  for (const mutation of pending) {
    try {
      if (mutation.operation === "create") {
        const d = mutation.payload
        const totalRefund = d.items
          ? d.items.reduce((s: number, i: any) => s + i.total_price, 0)
          : 0
        await convex.mutation(api.mutations.returns.createReturn, {
          receiptId: d.original_receipt_id as any,
          items: (d.items || []).map((i: any) => ({
            productId: i.product_id as any,
            quantity: i.quantity,
            refundAmount: i.total_price,
          })),
          reason: d.reason || "",
          totalRefund,
          notes: d.description || "",
        })
      } else if (mutation.operation === "delete") {
        await convex.mutation(api.mutations.returns.deleteReturn, { id: mutation.payload.id as any })
      }
      dequeueMutation(mutation.id)
      flushed++
    } catch (e: any) {
      markMutationFailed(mutation.id, e.message)
    }
  }

  if (flushed > 0) clearCache("returns")
  return flushed
}
