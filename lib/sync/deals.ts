/**
 * lib/sync/deals.ts — Deals Sync Module
 * 
 * Handles all deal/promotion operations:
 *   - CRUD operations for deals
 *   - Online-first with offline fallback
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

export async function getDeals(): Promise<any[]> {
  const serverData = await fetchWithCache("deals", async () => {
    const deals = await convex.query(api.queries.deals.getDeals, {})
    return deals.map((d: any) => ({
      id: d._id,
      name: d.name,
      description: d.description,
      discountPercent: d.discountPercent,
      productIds: d.productIds,
      isActive: d.isActive,
      color: d.color,
      createdAt: new Date(d.createdAt).toISOString(),
    }))
  })

  if (serverData !== null) {
    for (const d of serverData) await offlineStorage.save("deals", d as any)
    return serverData
  }

  console.log("[sync/deals] Using offline cache")
  return await offlineStorage.getAll("deals") as any[]
}

// ─── Write Operations ───────────────────────────────────────────────────────

export async function createDeal(dealData: any): Promise<any> {
  if (isOnline()) {
    const mutationId = enqueueMutation("deals", "create", dealData)
    try {
      const id = await convex.mutation(api.mutations.deals.createDeal, {
        name: dealData.name,
        description: dealData.description,
        discountPercent: dealData.discountPercent,
        productIds: dealData.productIds,
        isActive: dealData.isActive,
        color: dealData.color,
      })
      dequeueMutation(mutationId)
      clearCache("deals")
      return { id, ...dealData }
    } catch (e: any) {
      markMutationFailed(mutationId, e.message)
    }
  }
  return dealData
}

export async function updateDeal(dealData: any): Promise<void> {
  if (isOnline()) {
    const mutationId = enqueueMutation("deals", "update", dealData)
    try {
      await convex.mutation(api.mutations.deals.updateDeal, {
        id: dealData.id as any,
        name: dealData.name,
        description: dealData.description,
        discountPercent: dealData.discountPercent,
        productIds: dealData.productIds,
        isActive: dealData.isActive,
        color: dealData.color,
      })
      dequeueMutation(mutationId)
      clearCache("deals")
    } catch (e: any) {
      markMutationFailed(mutationId, e.message)
    }
  }
}

export async function deleteDeal(dealId: string): Promise<void> {
  if (isOnline()) {
    const mutationId = enqueueMutation("deals", "delete", { id: dealId })
    try {
      await convex.mutation(api.mutations.deals.deleteDeal, { id: dealId as any })
      dequeueMutation(mutationId)
      clearCache("deals")
    } catch (e: any) {
      markMutationFailed(mutationId, e.message)
    }
  }
}

// ─── Flush ──────────────────────────────────────────────────────────────────

export async function flushDealMutations(): Promise<number> {
  const pending = getPendingMutations("deals")
  let flushed = 0

  for (const mutation of pending) {
    try {
      if (mutation.operation === "create") {
        await convex.mutation(api.mutations.deals.createDeal, mutation.payload)
      } else if (mutation.operation === "update") {
        await convex.mutation(api.mutations.deals.updateDeal, mutation.payload)
      } else if (mutation.operation === "delete") {
        await convex.mutation(api.mutations.deals.deleteDeal, { id: mutation.payload.id as any })
      }
      dequeueMutation(mutation.id)
      flushed++
    } catch (e: any) {
      markMutationFailed(mutation.id, e.message)
    }
  }

  if (flushed > 0) clearCache("deals")
  return flushed
}
