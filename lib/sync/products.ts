/**
 * lib/sync/products.ts — Product Sync Module
 * 
 * Handles all product-related data operations:
 *   - CRUD operations (online-first, offline fallback)
 *   - Stock updates with atomic delta tracking
 *   - Hard delete (not soft delete — fixes zombie resurrection)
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

export async function getProducts(categoryId?: string): Promise<any[]> {
  // Online-first: try server, fall back to IndexedDB
  const serverData = await fetchWithCache("products", async () => {
    const products = await convex.query(api.queries.products.getProducts, {})
    return products.map((p: any) => ({
      id: p._id,
      name: p.name,
      sku: p.sku || "",
      description: p.description,
      cost_price: p.costPrice || 0,
      selling_price: p.price,
      current_stock: p.stock,
      min_stock_level: p.lowStockAlert || 5,
      is_active: p.isActive,
      category_id: p.categoryId,
      image_url: p.image,
      images: p.images,
      youtube_link: p.youtubeLink,
      specifications: p.specifications,
      created_at: p._creationTime.toString(),
      updated_at: new Date(p.updatedAt).toISOString(),
    }))
  })

  if (serverData !== null) {
    // Update offline cache with fresh server data
    for (const p of serverData) {
      await offlineStorage.save("products", p as any)
    }
    const filtered = categoryId
      ? serverData.filter((p: any) => p.category_id === categoryId)
      : serverData
    return filtered
  }

  // Offline fallback
  console.log("[sync/products] Using offline cache")
  const local = await offlineStorage.getAll("products")
  return categoryId
    ? (local as any[]).filter((p: any) => p.category_id === categoryId)
    : local
}

// ─── Write Operations ───────────────────────────────────────────────────────

export async function saveProduct(product: any): Promise<void> {
  if (!product.id) {
    product.id = crypto.randomUUID()
  }

  // Always save locally first (instant UI update)
  await offlineStorage.save("products", product)

  if (isOnline()) {
    const mutationId = enqueueMutation("products", "upsert", product)
    try {
      await pushProductToServer(product)
      dequeueMutation(mutationId)
      clearCache("products")
    } catch (e: any) {
      if (e.message.includes("DUPLICATE_ITEM")) {
        dequeueMutation(mutationId)
        await offlineStorage.delete("products", product.id)
        throw e
      }
      markMutationFailed(mutationId, e.message)
      console.error("[sync/products] Failed to push product, queued for retry:", e.message)
    }
  }
}

export async function deleteProduct(productId: string): Promise<void> {
  // Remove from local cache immediately
  await offlineStorage.delete("products", productId)

  if (isOnline()) {
    const mutationId = enqueueMutation("products", "delete", { id: productId })
    try {
      // Use HARD delete on server (not soft delete — fixes zombie resurrection)
      await convex.mutation(api.mutations.products.deleteProduct, { id: productId as any })
      dequeueMutation(mutationId)
      clearCache("products")
    } catch (e: any) {
      markMutationFailed(mutationId, e.message)
    }
  }
}

export async function updateProductStock(productId: string, quantityChange: number): Promise<void> {
  // Update local cache
  const products = await getProducts()
  const product = products.find((p) => p.id === productId)

  if (!product) {
    throw new Error(`Product with ID ${productId} not found`)
  }

  const updatedProduct = {
    ...product,
    current_stock: Math.max(0, (product.current_stock || 0) + quantityChange),
    updated_at: new Date().toISOString(),
  }
  await offlineStorage.save("products", updatedProduct)

  if (isOnline()) {
    const mutationId = enqueueMutation("products", "stock_update", { id: productId, quantity: quantityChange })
    try {
      // Use atomic stock update (not absolute overwrite — fixes multi-admin conflicts)
      await convex.mutation(api.mutations.products.updateProductStock, {
        id: productId as any,
        quantity: quantityChange,
      })
      dequeueMutation(mutationId)
      clearCache("products")
    } catch (e: any) {
      markMutationFailed(mutationId, e.message)
    }
  }
}

// ─── Internal: Push product to Convex ───────────────────────────────────────

async function pushProductToServer(product: any): Promise<void> {
  const { id, _id, createdAt, created_at, updated_at, synced, ...basePayload } = product

  const payload: any = {
    ...basePayload,
    categoryId: basePayload.category_id,
    stock: basePayload.current_stock,
    lowStockAlert: basePayload.min_stock_level,
    price: basePayload.selling_price,
    costPrice: basePayload.cost_price,
    isActive: basePayload.is_active,
  }

  // Clean up mapped field names
  delete payload.category_id
  delete payload.current_stock
  delete payload.min_stock_level
  delete payload.selling_price
  delete payload.cost_price
  delete payload.is_active
  delete payload._stockDelta
  delete payload._originalStock
  delete payload.image_url
  if (basePayload.image_url) payload.image = basePayload.image_url
  delete payload.youtube_link
  if (basePayload.youtube_link) payload.youtubeLink = basePayload.youtube_link

  // Determine if update or create
  if (id && !id.includes("-")) {
    // Existing Convex record — update
    await convex.mutation(api.mutations.products.updateProduct, {
      id,
      ...payload,
      clientUpdatedAt: new Date(updated_at).getTime() || Date.now(),
    })
  } else {
    // New record — create
    await convex.mutation(api.mutations.products.createProduct, payload)
  }
}

// ─── Flush: Process pending product mutations ───────────────────────────────

export async function flushProductMutations(): Promise<number> {
  const pending = getPendingMutations("products")
  let flushed = 0

  for (const mutation of pending) {
    try {
      if (mutation.operation === "upsert") {
        await pushProductToServer(mutation.payload)
      } else if (mutation.operation === "delete") {
        await convex.mutation(api.mutations.products.deleteProduct, { id: mutation.payload.id as any })
      } else if (mutation.operation === "stock_update") {
        await convex.mutation(api.mutations.products.updateProductStock, {
          id: mutation.payload.id as any,
          quantity: mutation.payload.quantity,
        })
      }
      dequeueMutation(mutation.id)
      flushed++
    } catch (e: any) {
      // Per-item error isolation: this failure does NOT block the next item
      markMutationFailed(mutation.id, e.message)
    }
  }

  if (flushed > 0) clearCache("products")
  return flushed
}
