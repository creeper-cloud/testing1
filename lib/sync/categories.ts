/**
 * lib/sync/categories.ts — Category Sync Module
 * 
 * Handles all category-related data operations:
 *   - CRUD operations (online-first, offline fallback)
 *   - Product count aggregation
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

export async function getCategories(): Promise<any[]> {
  const serverData = await fetchWithCache("categories", async () => {
    const categories = await convex.query(api.queries.categories.getCategories, {})
    const products = await convex.query(api.queries.products.getProducts, {})
    return categories.map((c: any) => ({
      id: c._id,
      name: c.name,
      description: c.description,
      image_url: c.icon,
      created_at: new Date(c.createdAt).toISOString(),
      updated_at: new Date(c.updatedAt).toISOString(),
      product_count: products.filter((p: any) => p.categoryId === c._id).length,
    }))
  })

  if (serverData !== null) {
    for (const c of serverData) await offlineStorage.save("categories", c as any)
    return serverData
  }

  console.log("[sync/categories] Using offline cache")
  return await offlineStorage.getAll("categories")
}

// ─── Write Operations ───────────────────────────────────────────────────────

export async function saveCategory(category: any): Promise<void> {
  if (!category.id) category.id = crypto.randomUUID()
  await offlineStorage.save("categories", category)

  if (isOnline()) {
    const mutationId = enqueueMutation("categories", "upsert", category)
    try {
      await convex.mutation(api.mutations.categories.createCategory, {
        name: category.name,
        description: category.description,
        icon: category.image_url,
      })
      dequeueMutation(mutationId)
      clearCache("categories")
    } catch (e: any) {
      if (e.message.includes("DUPLICATE_ITEM")) {
        dequeueMutation(mutationId)
        await offlineStorage.delete("categories", category.id)
        throw e
      }
      markMutationFailed(mutationId, e.message)
    }
  }
}

export async function deleteCategory(categoryId: string): Promise<void> {
  await offlineStorage.delete("categories", categoryId)

  if (isOnline()) {
    const mutationId = enqueueMutation("categories", "delete", { id: categoryId })
    try {
      await convex.mutation(api.mutations.categories.deleteCategory, { id: categoryId as any })
      dequeueMutation(mutationId)
      clearCache("categories")
    } catch (e: any) {
      markMutationFailed(mutationId, e.message)
    }
  }
}

// ─── Flush pending category mutations ───────────────────────────────────────

export async function flushCategoryMutations(): Promise<number> {
  const pending = getPendingMutations("categories")
  let flushed = 0

  for (const mutation of pending) {
    try {
      if (mutation.operation === "upsert") {
        await convex.mutation(api.mutations.categories.createCategory, {
          name: mutation.payload.name,
          description: mutation.payload.description,
          icon: mutation.payload.image_url,
        })
      } else if (mutation.operation === "delete") {
        await convex.mutation(api.mutations.categories.deleteCategory, { id: mutation.payload.id as any })
      }
      dequeueMutation(mutation.id)
      flushed++
    } catch (e: any) {
      markMutationFailed(mutation.id, e.message)
    }
  }

  if (flushed > 0) clearCache("categories")
  return flushed
}
