/**
 * lib/sync/catalog.ts — Public Catalog Sync Module
 * 
 * Handles the public-facing product catalog (e.g., /checkout pages).
 * This module fetches product data for non-authenticated viewers.
 * Read-only — no write operations needed for the public catalog.
 */

import { api } from "@convex/_generated/api"
import { convex, isOnline, offlineStorage, fetchWithCache } from "./core"

// ─── Read Operations ────────────────────────────────────────────────────────

export async function getCatalogProducts(): Promise<any[]> {
  const serverData = await fetchWithCache("catalog_products", async () => {
    const products = await convex.query(api.queries.products.getProducts, {})
    return products
      .filter((p: any) => p.isActive)
      .map((p: any) => ({
        id: p._id,
        name: p.name,
        price: p.price,
        description: p.description,
        image: p.image,
        images: p.images,
        categoryId: p.categoryId,
        stock: p.stock,
        youtubeLink: p.youtubeLink,
        specifications: p.specifications,
      }))
  })

  if (serverData !== null) return serverData

  // Offline fallback: show cached products
  console.log("[sync/catalog] Using offline cache")
  const local = (await offlineStorage.getAll("products")) as any[]
  return local
    .filter((p: any) => p.is_active !== false)
    .map((p: any) => ({
      id: p.id,
      name: p.name,
      price: p.selling_price || p.price,
      description: p.description,
      image: p.image_url || p.image,
      images: p.images,
      categoryId: p.category_id || p.categoryId,
      stock: p.current_stock || p.stock,
      youtubeLink: p.youtube_link || p.youtubeLink,
      specifications: p.specifications,
    }))
}

export async function getCatalogCategories(): Promise<any[]> {
  const serverData = await fetchWithCache("catalog_categories", async () => {
    const categories = await convex.query(api.queries.categories.getCategories, {})
    return categories.map((c: any) => ({
      id: c._id,
      name: c.name,
      description: c.description,
      icon: c.icon,
    }))
  })

  if (serverData !== null) return serverData

  console.log("[sync/catalog] Using offline cache for categories")
  const local = (await offlineStorage.getAll("categories")) as any[]
  return local.map((c: any) => ({
    id: c.id,
    name: c.name,
    description: c.description,
    icon: c.image_url || c.icon,
  }))
}
