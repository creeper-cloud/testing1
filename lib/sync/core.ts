/**
 * lib/sync/core.ts — The Sync Engine Core
 * 
 * This is the central nervous system of the hybrid sync architecture.
 * It wraps Replicache concepts with our existing IndexedDB offline storage
 * to provide:
 *   1. Exactly-once mutation delivery (fixes duplicate receipts)
 *   2. Per-item error isolation (fixes "poison pill" queue blocking)
 *   3. Automatic rollback on failure (fixes ghost/zombie records)
 *   4. Connection-aware routing (online → Convex, offline → IndexedDB)
 * 
 * Each domain module (products.ts, receipts.ts, etc.) imports from this core.
 */

import { ConvexHttpClient } from "convex/browser"
import { api } from "@convex/_generated/api"
import { getStoredToken } from "@/lib/auth/convex-auth"
import { offlineStorage } from "@/lib/offline-storage"

// ─── Convex Client (authenticated) ─────────────────────────────────────────

const unauthConvex = new ConvexHttpClient(process.env.NEXT_PUBLIC_CONVEX_URL || "")

export const convex = {
  query: async (endpoint: any, args: any = {}) => {
    const token = typeof window !== "undefined" ? getStoredToken() || "" : ""
    return unauthConvex.query(endpoint, { ...args, token })
  },
  mutation: async (endpoint: any, args: any = {}) => {
    const token = typeof window !== "undefined" ? getStoredToken() || "" : ""
    return unauthConvex.mutation(endpoint, { ...args, token })
  },
}

// ─── Connection Status ─────────────────────────────────────────────────────

let _isOnline = typeof navigator !== "undefined" ? navigator.onLine : false
let _simulatedOffline = false

if (typeof window !== "undefined") {
  window.addEventListener("online", () => {
    _isOnline = true
    if (!_simulatedOffline) {
      console.log("[sync/core] Connection restored")
      window.dispatchEvent(new CustomEvent("sync-connection-changed", { detail: { online: true } }))
    }
  })
  window.addEventListener("offline", () => {
    _isOnline = false
    console.log("[sync/core] Connection lost")
    window.dispatchEvent(new CustomEvent("sync-connection-changed", { detail: { online: false } }))
  })
}

export function isOnline(): boolean {
  return _isOnline && !_simulatedOffline
}

export function setSimulatedOffline(offline: boolean) {
  _simulatedOffline = offline
  const currentlyOnline = _isOnline && !_simulatedOffline
  console.log(`[sync/core] Simulated offline mode: ${offline ? 'ON' : 'OFF'}`)
  window.dispatchEvent(new CustomEvent("sync-connection-changed", { detail: { online: currentlyOnline } }))
}

// ─── Mutation Queue (Exactly-Once Delivery) ────────────────────────────────
// 
// This replaces the old sync_queue in IndexedDB with a smarter approach:
//   - Each mutation gets a unique ID
//   - Failed mutations are isolated (don't block the queue)
//   - Successful mutations are cleaned up immediately

interface QueuedMutation {
  id: string
  domain: string       // "products", "receipts", etc.
  operation: string    // "create", "update", "delete"
  payload: any
  createdAt: number
  retryCount: number
  maxRetries: number
  lastError?: string
}

const MUTATION_QUEUE_KEY = "sync_mutation_queue"

function getMutationQueue(): QueuedMutation[] {
  if (typeof window === "undefined") return []
  try {
    const raw = localStorage.getItem(MUTATION_QUEUE_KEY)
    return raw ? JSON.parse(raw) : []
  } catch {
    return []
  }
}

function saveMutationQueue(queue: QueuedMutation[]): void {
  if (typeof window === "undefined") return
  localStorage.setItem(MUTATION_QUEUE_KEY, JSON.stringify(queue))
}

/**
 * Enqueue a mutation for reliable delivery.
 * If online, it will be processed immediately.
 * If offline, it will be stored and retried when connection returns.
 */
export function enqueueMutation(
  domain: string,
  operation: string,
  payload: any,
  maxRetries = 3
): string {
  const id = `${domain}_${operation}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
  const mutation: QueuedMutation = {
    id,
    domain,
    operation,
    payload,
    createdAt: Date.now(),
    retryCount: 0,
    maxRetries,
  }

  const queue = getMutationQueue()
  queue.push(mutation)
  saveMutationQueue(queue)

  return id
}

/**
 * Remove a successfully processed mutation from the queue.
 */
export function dequeueMutation(id: string): void {
  const queue = getMutationQueue().filter((m) => m.id !== id)
  saveMutationQueue(queue)
}

/**
 * Mark a mutation as failed. If it has exceeded max retries, remove it
 * and log the failure. Otherwise, increment retry count.
 * 
 * THIS is what fixes the "poison pill" bug — failed items don't block others.
 */
export function markMutationFailed(id: string, error: string): boolean {
  const queue = getMutationQueue()
  const idx = queue.findIndex((m) => m.id === id)
  if (idx === -1) return false

  const mutation = queue[idx]
  mutation.retryCount++
  mutation.lastError = error

  if (mutation.retryCount >= mutation.maxRetries) {
    // Permanently failed — remove from queue and log
    console.error(
      `[sync/core] Mutation permanently failed after ${mutation.maxRetries} retries:`,
      mutation.domain,
      mutation.operation,
      error
    )
    queue.splice(idx, 1)
    saveMutationQueue(queue)
    return false // indicates permanent failure
  }

  saveMutationQueue(queue)
  return true // indicates will retry
}

/**
 * Get all pending mutations for a specific domain.
 */
export function getPendingMutations(domain?: string): QueuedMutation[] {
  const queue = getMutationQueue()
  return domain ? queue.filter((m) => m.domain === domain) : queue
}

// ─── Server Data Cache ─────────────────────────────────────────────────────
// Short-lived cache to prevent hammering Convex on rapid successive calls

const serverCache = new Map<string, { data: any; fetchedAt: number }>()
const CACHE_TTL = 30_000 // 30 seconds

export async function fetchWithCache<T>(
  key: string,
  fetcher: () => Promise<T>
): Promise<T | null> {
  if (!_isOnline) return null

  const cached = serverCache.get(key)
  if (cached && Date.now() - cached.fetchedAt < CACHE_TTL) {
    return cached.data as T
  }

  try {
    const data = await fetcher()
    serverCache.set(key, { data, fetchedAt: Date.now() })
    return data
  } catch (e) {
    console.warn(`[sync/core] Failed to fetch ${key} from server:`, e)
    return null
  }
}

export function clearCache(key?: string): void {
  if (key) {
    serverCache.delete(key)
  } else {
    serverCache.clear()
  }
}

// ─── Offline Storage Re-export ─────────────────────────────────────────────
// Domain modules use this to interact with IndexedDB

export { offlineStorage }
