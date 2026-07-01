"use client"

import { useEffect, useState } from "react"
import { Capacitor } from "@capacitor/core"
import { useToast } from "@/hooks/use-toast"
import { ToastAction } from "@/components/ui/toast"

export function ServiceWorkerRegister() {
  const { toast } = useToast()
  const [swRegistration, setSwRegistration] = useState<ServiceWorkerRegistration | null>(null)

  useEffect(() => {
    // Check SW Rule 1: Only register on Android native platform
    if (!Capacitor.isNativePlatform()) {
      console.log("[ServiceWorker] Skipping registration: Web environment detected.")
      return
    }

    if (typeof window !== "undefined" && "serviceWorker" in navigator) {
      window.addEventListener("load", () => {
        navigator.serviceWorker
          .register("/sw.js")
          .then((registration) => {
            console.log("[ServiceWorker] Registered successfully with scope:", registration.scope)
            setSwRegistration(registration)

            // Listen for updates
            registration.addEventListener("updatefound", () => {
              const newWorker = registration.installing
              if (newWorker) {
                newWorker.addEventListener("statechange", async () => {
                  if (newWorker.state === "installed" && navigator.serviceWorker.controller) {
                    // Fetch changelog for the new version
                    let updateMessage = "A new version of HZ Shop has been downloaded."
                    try {
                      // Use a cache bust to get the fresh changelog from the new deployment
                      const res = await fetch(`/changelog.json?t=${Date.now()}`)
                      if (res.ok) {
                        const data = await res.json()
                        const features = data.features ? data.features.map((f: string) => `• ${f}`).join('\n') : ''
                        updateMessage = `Version ${data.version} is ready!\n${features}`
                      }
                    } catch (e) {
                      console.error("Failed to fetch changelog:", e)
                    }

                    // New update available
                    toast({
                      title: "🚀 Update Available",
                      description: (
                        <div className="whitespace-pre-wrap text-sm mt-1">
                          {updateMessage}
                        </div>
                      ),
                      duration: Infinity,
                      action: (
                        <ToastAction altText="Refresh" onClick={() => window.location.reload()}>
                          Refresh
                        </ToastAction>
                      ),
                    })
                  }
                })
              }
            })
          })
          .catch((error) => {
            console.error("[ServiceWorker] Registration failed:", error)
          })
      })
    }
  }, [toast])

  return null
}
