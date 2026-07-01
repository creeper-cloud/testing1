"use client"

import { ALL_NAVIGATION_ITEMS, ADMIN_NAVIGATION_ITEMS } from "@/components/layout/nav-items"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { useAuth } from "@/components/auth/auth-provider"
import { canAccessTab } from "@/lib/auth/roles"

interface SidebarProps {
  currentPage: string
  onPageChange: (page: string) => void
  collapsed: boolean
  onClose?: () => void
}

export function Sidebar({ currentPage, onPageChange, collapsed, onClose }: SidebarProps) {
  const { profile } = useAuth()

  const visibleItems = ALL_NAVIGATION_ITEMS.filter((item) => {
    if (!profile) return false

    // Special handling for catalog - all users can access
    if (item.id === "catalog") return true

    // Check if user can access this tab
    return canAccessTab(profile.role, item.tab, profile.permissions)
  })

  const adminItems =
    profile?.role === "admin" ? ADMIN_NAVIGATION_ITEMS : []

  const allItems = [...visibleItems, ...adminItems]

  return (
    <>
      {/* Mobile Backdrop */}
      {!collapsed && (
        <div 
          className="fixed inset-0 top-16 z-30 bg-black/50 backdrop-blur-sm mx-auto w-full max-w-[480px]"
          onClick={onClose}
        />
      )}
      
      {/* Wrapper to align to the 480px container */}
      <div className="fixed inset-0 top-16 bottom-0 z-40 mx-auto w-full max-w-[480px] pointer-events-none overflow-hidden">
        <aside
          className={cn(
            "h-full pointer-events-auto bg-white dark:bg-slate-900 border-r border-blue-100 dark:border-slate-800 transition-transform duration-300 shadow-sm",
            collapsed ? "-translate-x-full w-64" : "translate-x-0 w-64",
          )}
        >
      <div className="flex flex-col h-full">
        <div className="flex-1 py-4">
          <nav className="space-y-1 px-2">
            {allItems.map((item) => {
              const Icon = item.icon
              const isActive = currentPage === item.id

              return (
                <Button
                  key={item.id}
                  variant="ghost"
                  className={cn(
                    "w-full justify-start gap-3 h-10 transition-all duration-200 rounded-lg font-medium",
                    collapsed && "justify-center px-2",
                    isActive
                      ? "bg-gradient-to-r from-blue-500 to-indigo-600 text-white shadow-md shadow-blue-500/25 hover:from-blue-600 hover:to-indigo-700 hover:text-white"
                      : "text-slate-600 dark:text-slate-400 hover:bg-blue-50 dark:hover:bg-slate-800 hover:text-blue-700 dark:hover:text-blue-400",
                  )}
                  onClick={() => {
                    if (item.id === "admin-users") {
                      window.location.href = "/admin/users"
                    } else {
                      onPageChange(item.id)
                      if (window.innerWidth < 768 && onClose) {
                        onClose()
                      }
                    }
                  }}
                >
                  <Icon className="h-5 w-5 flex-shrink-0" />
                  {!collapsed && <span className="truncate">{item.label}</span>}
                </Button>
              )
            })}
          </nav>
        </div>
      </div>
    </aside>
      </div>
    </>
  )
}
