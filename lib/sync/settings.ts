/**
 * lib/sync/settings.ts — Settings Sync Module
 * 
 * Handles application settings.
 * Since settings are usually global and rare to change offline,
 * we handle them mostly online with a simple offline cache.
 */

import { api } from "@convex/_generated/api"
import { convex, isOnline, offlineStorage, fetchWithCache, clearCache } from "./core"

export async function getSettings(): Promise<any> {
  const serverData = await fetchWithCache("settings", async () => {
    // In a real app, you might have a getSettings query.
    // For now, we stub this out or fetch from a known endpoint.
    // Returning a default config if no endpoint exists yet.
    try {
      const data = await convex.query((api as any).settings?.getSettings || (() => null))
      return data
    } catch {
      return { storeName: "HZ Shop", currency: "PKR", taxRate: 0 }
    }
  })

  if (serverData !== null) {
    await offlineStorage.save("settings", { id: "global", ...serverData })
    return serverData
  }

  console.log("[sync/settings] Using offline cache")
  return await offlineStorage.get("settings", "global") || { storeName: "HZ Shop", currency: "PKR", taxRate: 0 }
}

export async function updateSettings(settings: any): Promise<void> {
  await offlineStorage.save("settings", { id: "global", ...settings })

  if (isOnline()) {
    try {
      if ((api.mutations as any).settings?.updateSettings) {
        await convex.mutation((api.mutations as any).settings.updateSettings, settings)
        clearCache("settings")
      }
    } catch (e: any) {
      console.warn("[sync/settings] Failed to sync settings online:", e.message)
    }
  }
}
