/**
 * lib/sync/receipts.ts — Receipt Sync Module
 * 
 * Handles all receipt/checkout operations:
 *   - Creating receipts (online with offline fallback)
 *   - Fetching receipts with item details
 *   - Deleting receipts with shopkeeper balance restoration
 *   - Duplicate prevention via mutation IDs
 */

import { api } from "@convex/_generated/api"
import {
  convex,
  isOnline,
  offlineStorage,
  fetchWithCache,
  clearCache,
  enqueueMutation,
  dequeueMutation,
  markMutationFailed,
  getPendingMutations,
} from "./core"

// ─── Read Operations ────────────────────────────────────────────────────────

export async function getReceipts(): Promise<any[]> {
  if (isOnline()) {
    try {
      const receipts = await convex.query(api.queries.receipts.getReceiptsWithItems, {})
      const mapped = receipts.map((r: any) => mapReceiptFromServer(r))
      for (const r of mapped) await offlineStorage.save("receipts", r)
      return mapped
    } catch (e) {
      console.warn("[sync/receipts] Failed to fetch from server:", e)
    }
  }

  console.log("[sync/receipts] Using offline cache")
  return await offlineStorage.getAll("receipts")
}

// ─── Write Operations ───────────────────────────────────────────────────────

export async function createReceipt(receiptData: any): Promise<any> {
  const receiptNumber = "RCP-" + Date.now().toString().slice(-4) + Math.floor(Math.random() * 1000).toString().padStart(3, "0")

  const payload = {
    receiptNumber,
    shopkeeperId: receiptData.shopkeeper_id as any,
    customerName: receiptData.customer_name || undefined,
    customerPhone: receiptData.customer_phone || undefined,
    subtotal: receiptData.subtotal,
    returnTotal: receiptData.return_total || 0,
    discount: receiptData.discount || 0,
    total: receiptData.final_total,
    amountReceived: receiptData.amount_received || 0,
    pendingAmount: receiptData.pending_amount || 0,
    paymentMethod:
      (receiptData.pending_amount || 0) >= (receiptData.final_total || 1)
        ? "udhaar"
        : (receiptData.pending_amount || 0) > 0
          ? "partial"
          : "cash",
    inlineReturnItems: receiptData.return_items?.map((i: any) => ({
      productId: i.product_id,
      productName: i.product_name,
      quantity: i.quantity,
      amount: i.amount,
    })) || undefined,
    notes: receiptData.notes || "",
    items: receiptData.items.map((i: any) => ({
      productId: i.product_id,
      productName: i.product_name,
      quantity: i.quantity,
      unitPrice: i.unit_price,
    })),
  }

  if (isOnline()) {
    const mutationId = enqueueMutation("receipts", "create", payload)
    try {
      const receiptId = await convex.mutation(api.mutations.receipts.createReceipt, payload)

      // Save locally for immediate UI display
      await offlineStorage.save("receipts", {
        id: receiptId,
        _id: receiptId,
        ...payload,
        createdAt: Date.now(),
        synced: true,
      })

      dequeueMutation(mutationId)
      clearCache("receipts")
      return { id: receiptId, receipt_number: receiptNumber, created_at: new Date().toISOString() }
    } catch (e: any) {
      markMutationFailed(mutationId, e.message)
      console.log("[sync/receipts] Online create failed, saving offline:", e.message)
    }
  }

  // Offline fallback
  const offlineId = "offline-" + Date.now()
  await offlineStorage.save("receipts", {
    id: offlineId,
    _id: offlineId,
    ...payload,
    createdAt: Date.now(),
  })

  enqueueMutation("receipts", "create", payload)
  return { id: offlineId, receipt_number: receiptNumber, created_at: new Date().toISOString() }
}

export async function deleteReceipt(receiptId: string): Promise<void> {
  await offlineStorage.delete("receipts", receiptId)

  if (isOnline()) {
    const mutationId = enqueueMutation("receipts", "delete", { id: receiptId })
    try {
      await convex.mutation(api.mutations.receipts.deleteReceipt, { id: receiptId as any })
      dequeueMutation(mutationId)
      clearCache("receipts")
    } catch (e: any) {
      markMutationFailed(mutationId, e.message)
    }
  }
}

// ─── Helpers ────────────────────────────────────────────────────────────────

function mapReceiptFromServer(r: any): any {
  return {
    id: r._id,
    receiptNumber: r.receiptNumber || ("RCP-" + String(r._id).toUpperCase().slice(-6)),
    customerName: r.customerName || "Walk-in Customer",
    customerPhone: r.customerPhone || "",
    total: r.total,
    receivedAmount: r.amountReceived || r.total,
    changeAmount: 0,
    pendingAmount: r.pendingAmount || 0,
    balance: 0,
    items: r.items
      ? r.items.map((i: any) => ({
          productId: i.productId,
          productName: i.productName || "Unknown Item",
          quantity: i.quantity,
          price: i.unitPrice,
          total: i.subtotal,
        }))
      : [],
    returnItems: r.inlineReturnItems
      ? r.inlineReturnItems.map((i: any) => ({
          productId: i.productId,
          productName: i.productName || "Unknown Item",
          quantity: i.quantity,
          amount: i.amount,
          originalPrice: i.amount / Math.max(1, i.quantity),
        }))
      : [],
    date: new Date(r.createdAt).toISOString(),
    status: r.status,
    final_total: r.total,
    amount_received: r.amountReceived || 0,
    pending_amount: r.pendingAmount || 0,
    discount: r.discount || 0,
    subtotal: r.subtotal || r.total,
    returnTotal: r.returnTotal || 0,
    notes: r.notes || "",
    paymentMethod: r.paymentMethod || (
      (r.pendingAmount || 0) >= (r.total || 1) ? "udhaar" :
      (r.pendingAmount || 0) > 0 ? "partial" :
      "cash"
    ),
    shopkeeper_id: r.shopkeeperId || "",
  }
}

// ─── Flush pending receipt mutations ────────────────────────────────────────

export async function flushReceiptMutations(): Promise<number> {
  const pending = getPendingMutations("receipts")
  let flushed = 0

  for (const mutation of pending) {
    try {
      if (mutation.operation === "create") {
        await convex.mutation(api.mutations.receipts.createReceipt, mutation.payload)
      } else if (mutation.operation === "delete") {
        await convex.mutation(api.mutations.receipts.deleteReceipt, { id: mutation.payload.id as any })
      }
      dequeueMutation(mutation.id)
      flushed++
    } catch (e: any) {
      markMutationFailed(mutation.id, e.message)
    }
  }

  if (flushed > 0) clearCache("receipts")
  return flushed
}
