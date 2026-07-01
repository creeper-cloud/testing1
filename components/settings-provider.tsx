"use client"

import React, { createContext, useContext, useEffect, useState } from "react"
import { useTheme } from "next-themes"

export interface AppSettings {
  darkMode: boolean
  compactMode: boolean
  sidebarCollapse: boolean
  showOfflineBadge: boolean
  language: string
  currency: string
  pushNotifications: boolean
  lowStockAlerts: boolean
  salesReports: boolean
  systemUpdates: boolean
  apiAccess: boolean
  debugMode: boolean
  bottomNavItems: string[]
  cacheImagesOffline: boolean
}

export const defaultSettings: AppSettings = {
  darkMode: false,
  compactMode: false,
  sidebarCollapse: true, // Default to collapsed as requested
  showOfflineBadge: true,
  language: "en",
  currency: "PKR",
  pushNotifications: true,
  lowStockAlerts: true,
  salesReports: true,
  systemUpdates: false,
  apiAccess: false,
  debugMode: false,
  bottomNavItems: ["dashboard", "products", "categories", "receipts", "settings"],
  cacheImagesOffline: true,
}

interface SettingsContextType {
  settings: AppSettings
  updateSetting: <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => void
  resetSettings: () => void
  formatCurrency: (amount: number) => string
}

const SettingsContext = createContext<SettingsContextType | undefined>(undefined)

// Mapping of currencies to their symbols and fallback locales
const currencyConfig: Record<string, { locale: string; symbol: string }> = {
  PKR: { locale: "ur-PK", symbol: "Rs" },
  USD: { locale: "en-US", symbol: "$" },
  EUR: { locale: "de-DE", symbol: "€" },
  GBP: { locale: "en-GB", symbol: "£" },
  INR: { locale: "en-IN", symbol: "₹" },
}

export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const { setTheme, theme, systemTheme } = useTheme()
  const [settings, setSettings] = useState<AppSettings>(defaultSettings)
  const [isMounted, setIsMounted] = useState(false)

  // Load settings on mount
  useEffect(() => {
    setIsMounted(true)
    const stored = localStorage.getItem("hz_shop_settings")
    if (stored) {
      try {
        const parsed = JSON.parse(stored)
        setSettings({ ...defaultSettings, ...parsed })
        
        // Sync theme on initial load
        if (parsed.darkMode !== undefined) {
          setTheme(parsed.darkMode ? "dark" : "light")
        }
      } catch (e) {
        console.error("Failed to parse settings", e)
      }
    } else {
      // First boot: respect system dark mode if present
      const isSystemDark = theme === "system" ? systemTheme === "dark" : theme === "dark"
      setSettings(prev => ({ ...prev, darkMode: isSystemDark }))
    }
  }, [])

  // Google Translate injection
  useEffect(() => {
    if (typeof window === "undefined" || document.getElementById("google-translate-script")) return

    // Inject hidden widget container
    const gtContainer = document.createElement("div")
    gtContainer.id = "google_translate_element"
    gtContainer.style.display = "none"
    document.body.appendChild(gtContainer)

    // Init function
    window.googleTranslateElementInit = () => {
      new (window as any).google.translate.TranslateElement(
        { pageLanguage: "en", autoDisplay: false },
        "google_translate_element"
      )
    }

    // Inject script
    const script = document.createElement("script")
    script.id = "google-translate-script"
    script.src = "https://translate.google.com/translate_a/element.js?cb=googleTranslateElementInit"
    script.async = true
    document.body.appendChild(script)

  }, [])

  // Trigger translation when language changes
  useEffect(() => {
    if (!isMounted) return

    const triggerGoogleTranslate = () => {
      const selectEl = document.querySelector(".goog-te-combo") as HTMLSelectElement | null
      if (selectEl) {
        selectEl.value = settings.language
        selectEl.dispatchEvent(new Event("change", { bubbles: true, cancelable: true }))
      }
    }

    // Give the widget time to load if it hasn't
    setTimeout(triggerGoogleTranslate, 1000)
    
  }, [settings.language, isMounted])

  const updateSetting = <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => {
    setSettings(prev => {
      let newSettings = { ...prev, [key]: value }
      
      // Cascade logic
      if (key === "pushNotifications" && value === false) {
        newSettings.lowStockAlerts = false;
      }

      localStorage.setItem("hz_shop_settings", JSON.stringify(newSettings))

      // Side effects
      if (key === "darkMode") {
        setTheme(value ? "dark" : "light")
      }
      
      if (key === "pushNotifications" && value === true) {
        if ("Notification" in window) {
          Notification.requestPermission()
        }
      }

      if (key === "debugMode") {
        if (value) {
          console.log("[HZ Shop] Debug Mode Enabled - Verbose logging active.");
          (window as any).HZ_DEBUG = true;
        } else {
          (window as any).HZ_DEBUG = false;
        }
      }

      return newSettings
    })
  }

  const resetSettings = () => {
    setSettings(defaultSettings)
    localStorage.setItem("hz_shop_settings", JSON.stringify(defaultSettings))
    setTheme("light")
  }

  const formatCurrency = (amount: number) => {
    const config = currencyConfig[settings.currency] || currencyConfig["PKR"]
    return new Intl.NumberFormat(config.locale, {
      style: "currency",
      currency: settings.currency,
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    }).format(amount)
  }

  return (
    <SettingsContext.Provider value={{ settings, updateSetting, resetSettings, formatCurrency }}>
      {/* Expose data-compact for global CSS use */}
      <div data-compact={settings.compactMode ? "true" : "false"} className="contents">
        {children}
      </div>
    </SettingsContext.Provider>
  )
}

export function useSettings() {
  const context = useContext(SettingsContext)
  if (!context) throw new Error("useSettings must be used within SettingsProvider")
  return context
}

// Ensure type on window
declare global {
  interface Window {
    googleTranslateElementInit: () => void
  }
}
