"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { Header } from "@/components/layout/header"
import { Sidebar } from "@/components/layout/sidebar"
import { BottomNav } from "@/components/layout/bottom-nav"
import { Dashboard } from "@/components/pages/dashboard"
import { Products } from "@/components/pages/products"
import { Categories } from "@/components/pages/categories"
import { Receipts } from "@/components/pages/receipts"
import { ALL_NAVIGATION_ITEMS } from "@/components/layout/nav-items"
import { canAccessTab } from "@/lib/auth/roles"
import { Returns } from "@/components/pages/returns"
import { Shopkeepers } from "@/components/pages/shopkeepers"
import { Reports } from "@/components/pages/reports"
import { Settings } from "@/components/pages/settings"
import { Trashbin } from "@/components/pages/trashbin"
import { PublicCatalog } from "@/components/pages/public-catalog"
import { Deals } from "@/components/pages/deals"
import { PWAInstallPrompt } from "@/components/pwa-install-prompt"
import { ConnectionStatus } from "@/components/connection-status"
import { syncManager } from "@/lib/sync-manager"
import { offlineStorage } from "@/lib/offline-storage"
import { Toaster } from "@/components/ui/toaster"
import { cn } from "@/lib/utils"
import { RoleGuard } from "@/components/auth/role-guard"
import { useAuth } from "@/components/auth/auth-provider"
import { useSettings } from "@/components/settings-provider"

export default function ShopManagement() {
  const [currentPage, setCurrentPage] = useState("dashboard")
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [offlineMode, setOfflineMode] = useState(false)
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null)
  const [isInitialized, setIsInitialized] = useState(false)

  const { settings } = useSettings();
  const { profile, loading } = useAuth()
  const router = useRouter()

  useEffect(() => {
    // If profile is loaded and the user is just a viewer, redirect to catalog
    if (!loading && profile) {
      if (profile.role === "viewer") {
        router.push("/catalog")
        return;
      }
      
      const hasAccess = canAccessTab(profile.role, currentPage, profile.permissions);
      if (!hasAccess) {
        // Find first accessible tab
        const firstAvailable = ALL_NAVIGATION_ITEMS.find(item => 
          canAccessTab(profile.role, item.tab, profile.permissions)
        );
        if (firstAvailable) {
          setCurrentPage(firstAvailable.id);
        }
      }
    }
  }, [profile, loading, currentPage, router])

  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search)
      if (params.get("checkout")) {
        setCurrentPage("receipts")
      }
    }
  }, [])

  useEffect(() => {
    if (settings.sidebarCollapse) {
      const handleResize = () => {
        if (window.innerWidth < 1024) {
          setSidebarCollapsed(true)
        } else {
          setSidebarCollapsed(false)
        }
      }
      handleResize()
      window.addEventListener('resize', handleResize)
      return () => window.removeEventListener('resize', handleResize)
    }
  }, [settings.sidebarCollapse])

  useEffect(() => {
    const initializeApp = async () => {
      try {
        await offlineStorage.init()
        console.log("[v0] Offline storage initialized")

        // Try to sync from server if online
        if (navigator.onLine) {
                 await syncManager.syncFromServer()
                 console.log("[v0] Initial sync from server completed")
               }

        setIsInitialized(true)
      } catch (error) {
        console.error("[v0] Failed to initialize app:", error)
        setIsInitialized(true) // Still allow app to work
      }
    }

    if (profile) {
      initializeApp()
    }
  }, [profile])

  // Automatically update offline mode based on real browser network events
  useEffect(() => {
    const handleOnline = () => {
      setOfflineMode(false)
      syncManager.setSimulatedOffline(false)
    }
    const handleOffline = () => {
      setOfflineMode(true)
      syncManager.setSimulatedOffline(true)
    }

    window.addEventListener("online", handleOnline)
    window.addEventListener("offline", handleOffline)

    // Set initial state
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      handleOffline()
    }

    return () => {
      window.removeEventListener("online", handleOnline)
      window.removeEventListener("offline", handleOffline)
    }
  }, [])

  const handleNavigateToProducts = (category?: string) => {
    setSelectedCategory(category || null)
    setCurrentPage("products")
  }

  const handleToggleOffline = () => {
    const newMode = !offlineMode
    setOfflineMode(newMode)
    syncManager.setSimulatedOffline(newMode)
  }

  const renderPage = () => {
    if (!isInitialized) {
      return (
        <div className="flex items-center justify-center h-64">
          <div className="text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
            <p className="text-muted-foreground">Initializing HZ Shop...</p>
          </div>
        </div>
      )
    }

    switch (currentPage) {
      case "dashboard":
        return (
          <RoleGuard requiredTab="dashboard">
            <Dashboard onNavigateToProducts={() => handleNavigateToProducts()} />
          </RoleGuard>
        )
      case "products":
        return (
          <RoleGuard requiredTab="products">
            <Products selectedCategory={selectedCategory} onClearCategory={() => setSelectedCategory(null)} />
          </RoleGuard>
        )
      case "categories":
        return (
          <RoleGuard requiredTab="categories">
            <Categories onNavigateToProducts={handleNavigateToProducts} />
          </RoleGuard>
        )
      case "receipts":
        return (
          <RoleGuard requiredTab="receipts">
            <Receipts />
          </RoleGuard>
        )
      case "returns":
        return (
          <RoleGuard requiredTab="returns">
            <Returns />
          </RoleGuard>
        )
      case "shopkeepers":
        return (
          <RoleGuard requiredTab="shopkeepers">
            <Shopkeepers />
          </RoleGuard>
        )
      case "reports":
        return (
          <RoleGuard requiredTab="reports">
            <Reports />
          </RoleGuard>
        )
      case "settings":
        return (
          <RoleGuard requiredTab="settings">
            <Settings />
          </RoleGuard>
        )
      case "trash":
        return (
          <RoleGuard allowedRoles={["admin"]}>
            <Trashbin />
          </RoleGuard>
        )
      case "catalog":
        return <PublicCatalog />
      case "deals":
        return (
          <RoleGuard allowedRoles={["admin", "seller"]}>
            <Deals />
          </RoleGuard>
        )
      default:
        return (
          <RoleGuard allowedRoles={["admin", "seller"]}>
            <Dashboard onNavigateToProducts={() => handleNavigateToProducts()} />
          </RoleGuard>
        )
    }
  }

  const getBreadcrumbs = () => {
    const breadcrumbMap: Record<string, string[]> = {
      dashboard: ["Dashboard"],
      products: ["Dashboard", "Products"],
      categories: ["Dashboard", "Categories"],
      receipts: ["Dashboard", "Receipts"],
      returns: ["Dashboard", "Returns"],
      shopkeepers: ["Dashboard", "Shopkeepers"],
      reports: ["Dashboard", "Reports"],
      settings: ["Dashboard", "Settings"],
      catalog: ["Public Catalog"],
      deals: ["Dashboard", "Deals"],
      trash: ["Dashboard", "Trashbin"],
    }
    return breadcrumbMap[currentPage] || ["Dashboard"]
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">Loading HZ Shop...</p>
        </div>
      </div>
    )
  }

  // If no profile, redirect to login
  if (!profile) {
    // Clear any stale cookie that might block reaching the login page
    if (typeof document !== "undefined") {
      document.cookie = "auth_token=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT";
    }
    window.location.href = "/auth/login";
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <p className="text-muted-foreground mb-4">Redirecting to login...</p>
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-background overflow-x-hidden">
      {/* Header */}
      <Header
        offlineMode={offlineMode}
        onToggleOffline={handleToggleOffline}
        sidebarCollapsed={sidebarCollapsed}
        onToggleSidebar={() => setSidebarCollapsed(!sidebarCollapsed)}
      />

      <div className="flex">
        {/* Sidebar */}
        <Sidebar 
          currentPage={currentPage} 
          onPageChange={setCurrentPage} 
          collapsed={sidebarCollapsed} 
          onClose={() => setSidebarCollapsed(true)} 
        />

        {/* Main Content */}
        <main
          className={cn(
            "flex-1 transition-all duration-300 min-w-0",
            sidebarCollapsed ? "md:ml-16" : "md:ml-64",
            "ml-0 pt-16 pb-28 md:pb-4",
          )}
        >
          {/* Page Content */}
          <div className="p-3 sm:p-6">{renderPage()}</div>
        </main>
      </div>

      {/* Bottom Navigation (Mobile) */}
      <BottomNav currentPage={currentPage} onPageChange={setCurrentPage} />

      <PWAInstallPrompt />

      {/* Toast Notifications */}
      <Toaster />
    </div>
  )
}
