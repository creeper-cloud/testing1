"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { TrendingUp, TrendingDown, Package, Receipt, Users, AlertTriangle, Eye, ShoppingCart, BarChart3, FolderOpen } from "lucide-react"
import { syncManager } from "@/lib/sync-manager"
import { useToast } from "@/hooks/use-toast"
import { useSettings } from "@/components/settings-provider"

interface DashboardMetrics {
  totalProducts: number
  totalCategories: number
  todayReceipts: number
  todayRevenue: number
  lowStockItems: number
  activeShopkeepers: number
  monthlyGrowth: number
  lowStockProducts: Array<{
    id: string
    name: string
    current_stock: number
    min_stock_level: number
  }>
}

interface Activity {
  id: string
  type: "sale" | "product" | "return" | "stock"
  description: string
  time: string
  status: "completed" | "success" | "pending" | "warning" | "cancelled"
}

const statCardStyles = [
  { border: "border-l-blue-500", iconBg: "bg-gradient-to-br from-blue-500 to-blue-600", iconColor: "text-white" },
  { border: "border-l-emerald-500", iconBg: "bg-gradient-to-br from-emerald-500 to-emerald-600", iconColor: "text-white" },
  { border: "border-l-orange-500", iconBg: "bg-gradient-to-br from-orange-500 to-orange-600", iconColor: "text-white" },
  { border: "border-l-purple-500", iconBg: "bg-gradient-to-br from-purple-500 to-purple-600", iconColor: "text-white" },
]

export function Dashboard({ onNavigateToProducts }: { onNavigateToProducts?: () => void }) {
  const { formatCurrency } = useSettings();

  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null)
  const [recentActivity, setRecentActivity] = useState<Activity[]>([])
  const [loading, setLoading] = useState(true)
  const { toast } = useToast()

  useEffect(() => {
    const loadDashboardData = async () => {
      try {
        setLoading(true)
        const [metricsData, activityData] = await Promise.all([syncManager.getDashboardMetrics(), syncManager.getRecentActivity(5)])

        setMetrics(metricsData)
        setRecentActivity(activityData)
      } catch (error) {
        console.error("[v0] Failed to load dashboard data:", error)
        toast({
          title: "Error",
          description: "Failed to load dashboard data. Please try again.",
          variant: "destructive",
        })
      } finally {
        setLoading(false)
      }
    }

    loadDashboardData()
  }, [toast])

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-2 md:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {[...Array(4)].map((_, i) => (
            <Card key={i} className="border-l-4 border-l-blue-200 overflow-hidden">
              <CardContent className="pt-6">
                <div className="animate-pulse">
                  <div className="flex items-center justify-between mb-3">
                    <div className="h-4 bg-blue-100 dark:bg-blue-900/30 rounded w-24"></div>
                    <div className="w-10 h-10 bg-blue-100 dark:bg-blue-900/30 rounded-xl"></div>
                  </div>
                  <div className="h-8 bg-blue-100 dark:bg-blue-900/30 rounded w-20 mb-2"></div>
                  <div className="h-3 bg-blue-50 dark:bg-blue-900/20 rounded w-16"></div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    )
  }

  if (!metrics) {
    return (
      <div className="flex items-center justify-center h-64">
        <p className="text-muted-foreground">Failed to load dashboard data</p>
      </div>
    )
  }

  const statCards = [
    { title: "Total Products", value: metrics.totalProducts.toLocaleString(), sub: `${metrics.totalCategories} categories`, icon: Package, ...statCardStyles[0] },
    { title: "Today's Sales", value: `${formatCurrency(metrics.todayRevenue)}`, sub: `${metrics.todayReceipts} receipts`, icon: Receipt, ...statCardStyles[1] },
    { title: "Monthly Growth", value: `${metrics.monthlyGrowth >= 0 ? "+" : ""}${metrics.monthlyGrowth}%`, sub: "vs last month", icon: TrendingUp, ...statCardStyles[2] },
    { title: "Active Shopkeepers", value: metrics.activeShopkeepers.toString(), sub: "registered users", icon: Users, ...statCardStyles[3] },
  ]

  const statusColorMap: Record<string, string> = {
    completed: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400",
    success: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400",
    pending: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400",
    warning: "bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400",
    cancelled: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",
  }

  const activityIconMap: Record<string, { icon: typeof Receipt; bg: string }> = {
    sale: { icon: Receipt, bg: "bg-emerald-100 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-400" },
    product: { icon: Package, bg: "bg-blue-100 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400" },
    return: { icon: TrendingDown, bg: "bg-orange-100 text-orange-600 dark:bg-orange-900/30 dark:text-orange-400" },
    stock: { icon: AlertTriangle, bg: "bg-red-100 text-red-600 dark:bg-red-900/30 dark:text-red-400" },
  }

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {statCards.map((card, i) => {
          const Icon = card.icon
          return (
            <Card key={i} className={`border-l-4 ${card.border} hover:shadow-lg transition-all duration-300 group overflow-hidden`}>
              <CardContent className="pt-4 sm:pt-5 pb-3 sm:pb-4 px-3 sm:px-6">
                <div className="flex items-start sm:items-center justify-between mb-2 sm:mb-3">
                  <p className="text-xs sm:text-sm font-medium text-muted-foreground truncate pr-2">{card.title}</p>
                  <div className={`w-8 h-8 sm:w-10 sm:h-10 ${card.iconBg} rounded-lg sm:rounded-xl flex items-center justify-center shadow-sm group-hover:scale-110 transition-transform duration-300 shrink-0`}>
                    <Icon className={`h-4 w-4 sm:h-5 sm:w-5 ${card.iconColor}`} />
                  </div>
                </div>
                <div className="text-xl sm:text-2xl font-bold text-foreground truncate">{card.value}</div>
                <p className="text-[10px] sm:text-xs text-muted-foreground mt-1 truncate">{card.sub}</p>
              </CardContent>
            </Card>
          )
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Activity */}
        <Card className="hover:shadow-lg transition-shadow duration-300">
          <CardHeader className="pb-3">
            <CardTitle className="text-lg flex items-center gap-2">
              <div className="w-8 h-8 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-lg flex items-center justify-center">
                <BarChart3 className="h-4 w-4 text-white" />
              </div>
              Recent Activity
            </CardTitle>
            <CardDescription>Latest transactions and updates</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {recentActivity.length > 0 ? (
                recentActivity.map((activity) => {
                  const actIcon = activityIconMap[activity.type] || activityIconMap.stock
                  const ActIcon = actIcon.icon
                  return (
                    <div key={activity.id} className="flex items-center justify-between p-2 sm:p-3 rounded-xl bg-muted/30 hover:bg-muted/50 transition-colors gap-2 overflow-hidden">
                      <div className="flex items-center space-x-2 sm:space-x-3 min-w-0">
                        <div className={`w-8 h-8 sm:w-9 sm:h-9 rounded-lg flex items-center justify-center shrink-0 ${actIcon.bg}`}>
                          <ActIcon className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs sm:text-sm font-medium truncate pr-2">{activity.description}</p>
                          <p className="text-[10px] sm:text-xs text-muted-foreground truncate">{activity.time}</p>
                        </div>
                      </div>
                      <span className={`text-[10px] sm:text-xs font-medium px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-full shrink-0 ${statusColorMap[activity.status] || statusColorMap.pending}`}>
                        {activity.status}
                      </span>
                    </div>
                  )
                })
              ) : (
                <p className="text-sm text-muted-foreground text-center py-6">No recent activity</p>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Low Stock Alert */}
        <Card className="hover:shadow-lg transition-shadow duration-300">
          <CardHeader className="pb-3">
            <CardTitle className="text-lg flex items-center gap-2">
              <div className="w-8 h-8 bg-gradient-to-br from-orange-500 to-red-500 rounded-lg flex items-center justify-center">
                <AlertTriangle className="h-4 w-4 text-white" />
              </div>
              Low Stock Alert
            </CardTitle>
            <CardDescription>Products running low on inventory</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {metrics.lowStockProducts.length > 0 ? (
                metrics.lowStockProducts.slice(0, 4).map((product) => (
                  <div key={product.id} className="flex items-center justify-between p-2 sm:p-3 rounded-xl bg-muted/30 hover:bg-muted/50 transition-colors gap-2 overflow-hidden">
                    <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                      <div className="w-8 h-8 sm:w-9 sm:h-9 bg-orange-100 dark:bg-orange-900/30 rounded-lg flex items-center justify-center shrink-0">
                        <Package className="h-4 w-4 text-orange-600 dark:text-orange-400" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs sm:text-sm font-medium truncate pr-2">{product.name}</p>
                        <p className="text-[10px] sm:text-xs text-muted-foreground truncate">Min: {product.min_stock_level}</p>
                      </div>
                    </div>
                    <Badge className={`shrink-0 text-[10px] sm:text-xs ${product.current_stock === 0
                      ? "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400 border-0"
                      : "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400 border-0"
                    }`}>
                      {product.current_stock} left
                    </Badge>
                  </div>
                ))
              ) : (
                <div className="text-center py-6">
                  <div className="w-12 h-12 bg-emerald-100 dark:bg-emerald-900/30 rounded-full flex items-center justify-center mx-auto mb-2">
                    <Package className="h-6 w-6 text-emerald-600 dark:text-emerald-400" />
                  </div>
                  <p className="text-sm text-muted-foreground">All products are well stocked</p>
                </div>
              )}
              <Button 
                variant="outline" 
                className="w-full mt-2 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/20"
                onClick={onNavigateToProducts}
              >
                <Eye className="h-4 w-4 mr-2" />
                View All Products
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>


    </div>
  )
}
