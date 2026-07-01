"use client"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { useAuth } from "@/components/auth/auth-provider"
import { canAccessTab } from "@/lib/auth/roles"
import { ALL_NAVIGATION_ITEMS } from "@/components/layout/nav-items"
import { useSettings } from "@/components/settings-provider"

interface BottomNavProps {
  currentPage: string
  onPageChange: (page: string) => void
}

export function BottomNav({ currentPage, onPageChange }: BottomNavProps) {
  const { profile } = useAuth()
  const { settings } = useSettings()

  // Find the full item definitions for the configured bottomNavItems
  const configuredItems = (settings.bottomNavItems || [])
    .map(id => ALL_NAVIGATION_ITEMS.find(item => item.id === id))
    .filter(Boolean) as typeof ALL_NAVIGATION_ITEMS

  const visibleItems = configuredItems.filter((item) => {
    if (!profile) return false

    // Special handling for catalog - all users can access
    if (item.id === "catalog") return true

    // Check if user can access this tab
    return canAccessTab(profile.role, item.tab, profile.permissions)
  })

  return (
    <nav className="fixed bottom-0 left-0 right-0 mx-auto w-full max-w-[480px] z-50 bg-white dark:bg-slate-900 border-t border-blue-100 dark:border-slate-800 shadow-[0_-4px_20px_rgba(0,0,0,0.06)]">
      <div className="flex items-center justify-around py-1.5">
        {visibleItems.map((item) => {
          const Icon = item.icon
          const isActive = currentPage === item.id

          return (
            <Button
              key={item.id}
              variant="ghost"
              size="sm"
              className={cn(
                "flex flex-col items-center gap-0.5 h-auto py-2 px-3 rounded-xl transition-all duration-200 min-w-[56px]",
                isActive
                  ? "text-blue-600 dark:text-blue-400"
                  : "text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300"
              )}
              onClick={() => onPageChange(item.id)}
            >
              <div className="relative">
                <Icon className={cn("h-5 w-5", isActive && "drop-shadow-sm")} />
                {isActive && (
                  <span className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-1.5 h-1.5 bg-blue-600 dark:bg-blue-400 rounded-full"></span>
                )}
              </div>
              <span className={cn("text-[10px] font-medium mt-0.5", isActive && "font-semibold")}>{item.label}</span>
            </Button>
          )
        })}
      </div>
    </nav>
  )
}
