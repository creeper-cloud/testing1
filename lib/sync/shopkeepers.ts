/**
 * lib/sync/shopkeepers.ts — Shopkeeper/Customer Sync Module
 * 
 * Handles all shopkeeper (customer) data operations:
 *   - CRUD with deduplication (fixes duplicate shopkeepers)
 *   - Balance and payment tracking
 *   - Phone-based lookup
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

export async function getShopkeepers(): Promise<any[]> {
  const serverData = await fetchWithCache("shopkeepers", async () => {
    const shopkeepers = await convex.query(api.queries.shopkeepers.getShopkeepers)
    return shopkeepers.map((s: any) => ({
      id: s._id,
      name: s.name,
      contact: s.contact,
      address: s.address,
      credit_limit: s.creditLimit || 0,
      current_balance: s.currentBalance || 0,
      total_purchases: s.totalPurchases || 0,
      created_at: new Date(s.createdAt).toISOString(),
      updated_at: new Date(s.updatedAt).toISOString(),
    }))
  })

  if (serverData !== null) {
    for (const s of serverData) await offlineStorage.save("shopkeepers", s as any)
    return serverData.map((s: any) => ({
      ...s,
      current_balance: s.current_balance || 0,
      total_purchases: s.total_purchases || 0,
    }))
  }

  // Offline fallback with deduplication (fixes duplicate shopkeepers)
  console.log("[sync/shopkeepers] Using offline cache")
  const shopkeepers = (await offlineStorage.getAll("shopkeepers")) as any[]
  return deduplicateShopkeepers(shopkeepers)
}

export async function getShopkeeperByPhone(phone: string): Promise<any | null> {
  const shopkeepers = await getShopkeepers()
  return shopkeepers.find((s: any) => s.contact === phone) || null
}

export async function getShopkeeperDetails(shopkeeperId: string): Promise<any> {
  if (isOnline()) {
    try {
      const s: any = await convex.query(api.queries.shopkeepers.getShopkeeperById, { id: shopkeeperId as any })
      if (!s) throw new Error("Not found")
      return {
        id: s._id,
        name: s.name,
        contact: s.contact,
        address: s.address,
        credit_limit: s.creditLimit || 0,
        current_balance: s.currentBalance || 0,
        total_purchases: s.totalPurchases || 0,
        created_at: new Date(s.createdAt).toISOString(),
        updated_at: new Date(s.updatedAt).toISOString(),
        receipts: [],
        totalOrders: 0,
        totalReceived: 0,
        totalPending: 0,
      }
    } catch (e) {
      console.warn("[sync/shopkeepers] Failed to fetch details from server:", e)
    }
  }

  const local = await offlineStorage.get("shopkeepers", shopkeeperId)
  if (!local) throw new Error("Shopkeeper not found")
  return local
}

// ─── Write Operations ───────────────────────────────────────────────────────

export async function saveShopkeeper(shopkeeper: any): Promise<void> {
  if (!shopkeeper.id) shopkeeper.id = crypto.randomUUID()
  await offlineStorage.save("shopkeepers", shopkeeper)

  if (isOnline()) {
    const mutationId = enqueueMutation("shopkeepers", "upsert", shopkeeper)
    try {
      await convex.mutation(api.mutations.shopkeepers.upsertShopkeeper, {
        name: shopkeeper.name,
        contact: shopkeeper.contact,
        address: shopkeeper.address,
        creditLimit: shopkeeper.credit_limit,
        currentBalance: shopkeeper.current_balance,
        totalPurchases: shopkeeper.total_purchases,
        clientUpdatedAt: new Date(shopkeeper.updated_at).getTime() || Date.now(),
      })
      dequeueMutation(mutationId)
      clearCache("shopkeepers")
    } catch (e: any) {
      markMutationFailed(mutationId, e.message)
    }
  }
}

export async function deleteShopkeeper(shopkeeperId: string): Promise<void> {
  await offlineStorage.delete("shopkeepers", shopkeeperId)

  if (isOnline()) {
    const mutationId = enqueueMutation("shopkeepers", "delete", { id: shopkeeperId })
    try {
      await convex.mutation(api.mutations.shopkeepers.deleteShopkeeper, { id: shopkeeperId as any })
      dequeueMutation(mutationId)
      clearCache("shopkeepers")
    } catch (e: any) {
      markMutationFailed(mutationId, e.message)
    }
  }
}

export async function createOrUpdateShopkeeper(shopkeeperData: {
  name: string
  phone: string
  receiptNumber: string
  receiptDate: string
  totalAmount: number
  amountReceived: number
  pendingAmount: number
}): Promise<string> {
  const existingShopkeepers = await getShopkeepers()
  const existing = existingShopkeepers.find(
    (s) => s.name === shopkeeperData.name && s.contact === shopkeeperData.phone,
  )

  if (existing) {
    const updated = {
      ...existing,
      current_balance: (existing.current_balance || 0) + shopkeeperData.pendingAmount,
      total_purchases: (existing.total_purchases || 0) + shopkeeperData.totalAmount,
      updated_at: new Date().toISOString(),
    }
    await saveShopkeeper(updated)
    return existing.id
  } else {
    const newShopkeeper = {
      id: crypto.randomUUID(),
      name: shopkeeperData.name,
      contact: shopkeeperData.phone,
      address: "",
      credit_limit: 0,
      current_balance: shopkeeperData.pendingAmount,
      total_purchases: shopkeeperData.totalAmount,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }
    await saveShopkeeper(newShopkeeper)
    return newShopkeeper.id
  }
}

export async function savePaymentHistory(history: any): Promise<void> {
  if (!history.id) history.id = crypto.randomUUID()
  await offlineStorage.save("payment_history", history)
}

// ─── Helpers ────────────────────────────────────────────────────────────────

function deduplicateShopkeepers(shopkeepers: any[]): any[] {
  const deduped = new Map<string, any>()
  for (const sk of shopkeepers) {
    const key = (sk.name || "").toLowerCase().trim()
    if (!key) continue
    const existing = deduped.get(key)
    if (!existing) {
      deduped.set(key, sk)
    } else {
      const existingIsOffline = String(existing.id).includes("-")
      const currentIsOffline = String(sk.id).includes("-")
      if (existingIsOffline && !currentIsOffline) {
        deduped.set(key, sk)
      } else if ((sk.current_balance || 0) > (existing.current_balance || 0)) {
        deduped.set(key, sk)
      }
    }
  }

  return Array.from(deduped.values()).map((s: any) => ({
    ...s,
    current_balance: s.current_balance || 0,
    total_purchases: s.total_purchases || 0,
  }))
}

// ─── Flush ──────────────────────────────────────────────────────────────────

export async function flushShopkeeperMutations(): Promise<number> {
  const pending = getPendingMutations("shopkeepers")
  let flushed = 0

  for (const mutation of pending) {
    try {
      if (mutation.operation === "upsert") {
        const d = mutation.payload
        await convex.mutation(api.mutations.shopkeepers.upsertShopkeeper, {
          name: d.name,
          contact: d.contact,
          address: d.address,
          creditLimit: d.credit_limit,
          currentBalance: d.current_balance,
          totalPurchases: d.total_purchases,
          clientUpdatedAt: new Date(d.updated_at).getTime() || Date.now(),
        })
      } else if (mutation.operation === "delete") {
        await convex.mutation(api.mutations.shopkeepers.deleteShopkeeper, { id: mutation.payload.id as any })
      }
      dequeueMutation(mutation.id)
      flushed++
    } catch (e: any) {
      markMutationFailed(mutation.id, e.message)
    }
  }

  if (flushed > 0) clearCache("shopkeepers")
  return flushed
}
