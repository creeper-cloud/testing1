"use client"

import { Menu, Wifi, WifiOff, Bell, RefreshCw } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { ThemeToggle } from "@/components/theme-toggle"
import { UserMenu } from "@/components/auth/user-menu"
import { syncManager } from "@/lib/sync-manager"
import { useState, useEffect } from "react"
import { Capacitor } from "@capacitor/core"

import { useSettings } from "@/components/settings-provider"

interface HeaderProps {
  offlineMode: boolean
  onToggleOffline: () => void
  sidebarCollapsed: boolean
  onToggleSidebar: () => void
}

export function Header({ offlineMode, onToggleOffline, sidebarCollapsed, onToggleSidebar }: HeaderProps) {
  const { settings } = useSettings();
  const [isSyncing, setIsSyncing] = useState(false)

  const handleManualSync = async () => {
    if (isSyncing || offlineMode) return
    setIsSyncing(true)
    try {
      await syncManager.syncFromServer()
      window.dispatchEvent(new CustomEvent("force-data-reload"))
    } catch (error) {
      console.error("Manual sync failed:", error)
    } finally {
      setIsSyncing(false)
    }
  }

  return (
    <header className="fixed top-0 left-0 right-0 mx-auto w-full max-w-[480px] z-50 bg-gradient-to-r from-blue-600 to-indigo-700 shadow-lg shadow-blue-500/20">
      <div className="flex items-center justify-between px-4 py-3">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="sm" onClick={onToggleSidebar} className="md:hidden text-white hover:bg-white/15">
            <Menu className="h-5 w-5" />
          </Button>

          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-white/20 rounded-lg flex items-center justify-center backdrop-blur-sm">
              <span className="text-white font-bold text-sm">HZ</span>
            </div>
            <h1 className="text-lg sm:text-xl font-bold text-white truncate">HZ Shop</h1>
            {offlineMode && settings.showOfflineBadge && (
              <Badge className="bg-amber-400/90 text-amber-900 text-[10px] sm:text-xs border-0 whitespace-nowrap">
                <WifiOff className="h-3 w-3 mr-1" />
                <span className="hidden sm:inline">Offline</span>
              </Badge>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1">
          {settings.showOfflineBadge && (
            <Button variant="ghost" size="sm" onClick={onToggleOffline} className="hidden md:flex text-white/80 hover:text-white hover:bg-white/15">
              {offlineMode ? <WifiOff className="h-4 w-4" /> : <Wifi className="h-4 w-4" />}
            </Button>
          )}
          {Capacitor.isNativePlatform() && !offlineMode && (
             <Button variant="ghost" size="sm" onClick={handleManualSync} disabled={isSyncing} className="text-white/80 hover:text-white hover:bg-white/15" title="Force Sync">
               <RefreshCw className={`h-4 w-4 ${isSyncing ? "animate-spin" : ""}`} />
             </Button>
          )}
          {settings.pushNotifications && (
            <Button variant="ghost" size="sm" className="text-white/80 hover:text-white hover:bg-white/15 relative">
              <Bell className="h-4 w-4" />
              <span className="absolute top-1 right-1 w-2 h-2 bg-red-400 rounded-full"></span>
            </Button>
          )}
          <UserMenu />
        </div>
      </div>
    </header>
  )
}
