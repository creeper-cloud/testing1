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
                newWorker.addEventListener("statechange", () => {
                  if (newWorker.state === "installed" && navigator.serviceWorker.controller) {
                    // New update available
                    toast({
                      title: "🚀 Update Available",
                      description: "A new version of HZ Shop has been downloaded.",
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
