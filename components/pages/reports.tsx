"use client"

import { useState, useEffect, useMemo } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Badge } from "@/components/ui/badge"
import { Download, TrendingUp, BarChart3, PieChart, Package, Users, AlertTriangle, Wallet } from "lucide-react"
import { useToast } from "@/hooks/use-toast"
import { syncManager } from "@/lib/sync-manager"
import { useSettings } from "@/components/settings-provider"
import { useAuth } from "@/components/auth/auth-provider"
import { AiReportsChat } from "@/components/modals/ai-reports-chat"

interface ReceiptData {
  id: string
  total: number
  subtotal: number
  discount: number
  amount_received: number
  pending_amount: number
  paymentMethod: string
  status: string
  date: string
  customerName?: string
  customer_name?: string
  customerLocation?: string
  customer_location?: string
  items?: any[]
}

interface ProductData {
  id: string
  name: string
  selling_price: number
  cost_price: number
  current_stock: number
  min_stock_level: number
  is_active: boolean
  category_id: string
  category?: { name: string }
}

interface ShopkeeperData {
  id: string
  name: string
  phone: string
  current_balance: number
  total_purchases: number
}

export function Reports() {
  const { formatCurrency } = useSettings();
  const { profile } = useAuth();

  const [dateRange, setDateRange] = useState("last_30_days")
  const [activeTab, setActiveTab] = useState("sales")
  const { toast } = useToast()
  const [receipts, setReceipts] = useState<ReceiptData[]>([])
  const [products, setProducts] = useState<ProductData[]>([])
  const [shopkeepers, setShopkeepers] = useState<ShopkeeperData[]>([])
  const [categories, setCategories] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    loadData()
    window.addEventListener("data-synced-from-server", loadData)
    return () => window.removeEventListener("data-synced-from-server", loadData)
  }, [])

  const loadData = async () => {
    setLoading(true)
    try {
      const [r, p, s, c] = await Promise.all([
        syncManager.getReceipts(),
        syncManager.getProducts(),
        syncManager.getShopkeepers(),
        syncManager.getCategories(),
      ])
      setReceipts(r || [])
      setProducts(p || [])
      setShopkeepers(s || [])
      setCategories(c || [])
    } catch (error) {
      console.error("[Reports] Failed to load data:", error)
    } finally {
      setLoading(false)
    }
  }

  // Date filtering
  const getDateCutoff = () => {
    const now = Date.now()
    switch (dateRange) {
      case "today": return now - 24 * 60 * 60 * 1000
      case "yesterday": return now - 2 * 24 * 60 * 60 * 1000
      case "last_7_days": return now - 7 * 24 * 60 * 60 * 1000
      case "last_30_days": return now - 30 * 24 * 60 * 60 * 1000
      case "last_3_months": return now - 90 * 24 * 60 * 60 * 1000
      case "last_year": return now - 365 * 24 * 60 * 60 * 1000
      default: return 0
    }
  }

  const filteredReceipts = useMemo(() => {
    const cutoff = getDateCutoff()
    return receipts.filter(r => {
      const ts = new Date(r.date).getTime()
      return ts >= cutoff && r.status !== "cancelled"
    })
  }, [receipts, dateRange])

  // ─── Computed Stats ───
  const totalRevenue = useMemo(() => filteredReceipts.reduce((s, r) => s + (r.total || 0), 0), [filteredReceipts])
  const totalOrders = filteredReceipts.length
  const avgOrderValue = totalOrders > 0 ? Math.round(totalRevenue / totalOrders) : 0
  const totalPendingUdhaar = useMemo(() => shopkeepers.reduce((s, sk) => s + (sk.current_balance || 0), 0), [shopkeepers])
  const activeProducts = products.filter(p => p.is_active !== false)
  const lowStockProducts = activeProducts.filter(p => (p.current_stock || 0) <= (p.min_stock_level || 5) && (p.current_stock || 0) > 0)
  const outOfStockProducts = activeProducts.filter(p => (p.current_stock || 0) === 0)

  // Daily sales breakdown
  const dailySales = useMemo(() => {
    const byDay: Record<string, { sales: number; orders: number }> = {}
    filteredReceipts.forEach(r => {
      const date = new Date(r.date).toLocaleDateString("en-PK", { month: "short", day: "numeric" })
      if (!byDay[date]) byDay[date] = { sales: 0, orders: 0 }
      byDay[date].sales += r.total || 0
      byDay[date].orders += 1
    })
    return Object.entries(byDay).map(([date, data]) => ({ date, ...data })).slice(-14) // last 14 days
  }, [filteredReceipts])

  const maxDailySale = Math.max(...dailySales.map(d => d.sales), 1)

  // Top products by revenue from receipt items
  const topProducts = useMemo(() => {
    const productSales: Record<string, { name: string; revenue: number; units: number }> = {}
    filteredReceipts.forEach(r => {
      (r.items || []).forEach((item: any) => {
        const key = item.productName || item.product_name || "Unknown"
        if (!productSales[key]) productSales[key] = { name: key, revenue: 0, units: 0 }
        productSales[key].revenue += item.subtotal || item.total || 0
        productSales[key].units += item.quantity || 0
      })
    })
    return Object.values(productSales).sort((a, b) => b.revenue - a.revenue).slice(0, 8)
  }, [filteredReceipts])

  // Category performance
  const categoryPerformance = useMemo(() => {
    const catMap: Record<string, string> = {}
    categories.forEach(c => { catMap[c.id] = c.name })

    const catStats: Record<string, { name: string; count: number; value: number }> = {}
    activeProducts.forEach(p => {
      const catName = catMap[p.category_id] || "Uncategorized"
      if (!catStats[catName]) catStats[catName] = { name: catName, count: 0, value: 0 }
      catStats[catName].count += 1
      catStats[catName].value += (p.selling_price || 0) * (p.current_stock || 0)
    })
    return Object.values(catStats).sort((a, b) => b.value - a.value)
  }, [activeProducts, categories])

  const totalInventoryValue = categoryPerformance.reduce((s, c) => s + c.value, 0)

  // Top customers
  const topCustomers = useMemo(() => {
    const customerStats: Record<string, { name: string; orders: number; spent: number; phone: string }> = {}
    filteredReceipts.forEach(r => {
      const name = r.customerName || r.customer_name || "Walk-in"
      if (!customerStats[name]) customerStats[name] = { name, orders: 0, spent: 0, phone: "" }
      customerStats[name].orders += 1
      customerStats[name].spent += r.total || 0
    })
    return Object.values(customerStats).sort((a, b) => b.spent - a.spent).slice(0, 8)
  }, [filteredReceipts])

  // Payment method breakdown
  const paymentMethods = useMemo(() => {
    const methods: Record<string, { count: number; total: number }> = {}
    filteredReceipts.forEach(r => {
      const method = r.paymentMethod || "cash"
      if (!methods[method]) methods[method] = { count: 0, total: 0 }
      methods[method].count += 1
      methods[method].total += r.total || 0
    })
    return Object.entries(methods).map(([method, data]) => ({ method: method.charAt(0).toUpperCase() + method.slice(1), ...data }))
  }, [filteredReceipts])

  // Location Analytics
  const locationStats = useMemo(() => {
    const stats: Record<string, { name: string; revenue: number; orders: number; topProducts: Record<string, number> }> = {}
    
    filteredReceipts.forEach(r => {
      let loc = r.customer_location || "Gojra";
      
      if (!stats[loc]) {
        stats[loc] = { name: loc, revenue: 0, orders: 0, topProducts: {} }
      }
      
      stats[loc].revenue += r.total || 0;
      stats[loc].orders += 1;
      
      (r.items || []).forEach((item: any) => {
        const pName = item.productName || item.product_name || "Unknown";
        stats[loc].topProducts[pName] = (stats[loc].topProducts[pName] || 0) + (item.quantity || 0);
      });
    });

    return Object.values(stats)
      .sort((a, b) => b.revenue - a.revenue)
      .map(s => {
        const topItems = Object.entries(s.topProducts)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 3)
          .map(([name, qty]) => `${name} (${qty})`)
          .join(", ");
        return {
           ...s,
           topItems: topItems || "No items"
        };
      });
  }, [filteredReceipts, shopkeepers])

  const handleExportCSV = (reportType: string) => {
    let csv = ""
    let filename = ""

    if (reportType === "Sales") {
      csv = "Date,Sales (PKR),Orders\n" + dailySales.map(d => `${d.date},${d.sales},${d.orders}`).join("\n")
      filename = "sales_report.csv"
    } else if (reportType === "Products") {
      csv = "Product,Revenue (PKR),Units Sold\n" + topProducts.map(p => `${p.name},${p.revenue},${p.units}`).join("\n")
      filename = "products_report.csv"
    } else if (reportType === "Inventory") {
      csv = "Product,Stock,Price,Status\n" + activeProducts.map(p =>
        `${p.name},${p.current_stock},${p.selling_price},${p.current_stock === 0 ? "Out of Stock" : p.current_stock <= (p.min_stock_level || 5) ? "Low Stock" : "In Stock"}`
      ).join("\n")
      filename = "inventory_report.csv"
    } else if (reportType === "Khata") {
      csv = "Customer,Balance (PKR),Total Purchases\n" + shopkeepers.filter(s => s.current_balance > 0).map(s => `${s.name},${s.current_balance},${s.total_purchases}`).join("\n")
      filename = "khata_report.csv"
    }

    if (csv) {
      const blob = new Blob([csv], { type: "text/csv" })
      const url = URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = url
      a.download = filename
      a.click()
      URL.revokeObjectURL(url)
      toast({ title: "Report Exported", description: `${filename} downloaded successfully.` })
    }
  }

  const dataContext = useMemo(() => {
    return {
      shopLocation: (profile as any)?.location || "Unknown Location",
      dateRange,
      totalRevenue,
      totalOrders,
      avgOrderValue,
      totalPendingUdhaar,
      inventoryValue: totalInventoryValue,
      dailySales,
      topProducts,
      categoryPerformance,
      topCustomers,
      paymentMethods,
      stockAlerts: {
        lowStock: lowStockProducts.map(p => ({ name: p.name, stock: p.current_stock })),
        outOfStock: outOfStockProducts.map(p => ({ name: p.name }))
      },
      customerLocations: shopkeepers.map(s => ({ 
        name: s.name, 
        balance: s.current_balance, 
        location: (s as any).address || "Unknown" 
      }))
    }
  }, [profile, dateRange, totalRevenue, totalOrders, avgOrderValue, totalPendingUdhaar, totalInventoryValue, dailySales, topProducts, categoryPerformance, topCustomers, paymentMethods, lowStockProducts, outOfStockProducts, shopkeepers])

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-2xl font-bold">Reports & Analytics</h1>
            <p className="text-muted-foreground">Loading your business data...</p>
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map(i => (
            <Card key={i} className="animate-pulse">
              <CardContent className="pt-6"><div className="h-16 bg-muted rounded-lg"></div></CardContent>
            </Card>
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 sm:gap-4">
        <div className="min-w-0 w-full sm:w-auto">
          <h1 className="text-xl sm:text-2xl font-bold truncate">Reports & Analytics</h1>
          <p className="text-xs sm:text-sm text-muted-foreground truncate">Real-time business insights from your data</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <Select value={dateRange} onValueChange={setDateRange}>
            <SelectTrigger className="w-[140px] sm:w-40 h-9 sm:h-10 text-xs sm:text-sm">
              <SelectValue placeholder="Date Range" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="today">Today</SelectItem>
              <SelectItem value="last_7_days">Last 7 Days</SelectItem>
              <SelectItem value="last_30_days">Last 30 Days</SelectItem>
              <SelectItem value="last_3_months">Last 3 Months</SelectItem>
              <SelectItem value="last_year">Last Year</SelectItem>
              <SelectItem value="all_time">All Time</SelectItem>
            </SelectContent>
          </Select>
          <Button size="sm" variant="outline" onClick={loadData} className="border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/20 h-9 sm:h-10 px-3">
            ↻ <span className="hidden sm:inline ml-1">Refresh</span>
          </Button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-4">
        <Card className="border-l-4 border-l-emerald-500 hover:shadow-lg transition-shadow overflow-hidden">
          <CardContent className="p-3 sm:pt-6">
            <div className="flex items-center justify-between gap-1">
              <div className="min-w-0">
                <div className="text-lg sm:text-2xl font-bold truncate">{formatCurrency(totalRevenue)}</div>
                <p className="text-[10px] sm:text-xs text-muted-foreground truncate">Total Revenue</p>
              </div>
              <div className="w-8 h-8 sm:w-10 sm:h-10 bg-gradient-to-br from-emerald-500 to-emerald-600 rounded-lg sm:rounded-xl flex items-center justify-center shadow-sm shrink-0">
                <TrendingUp className="h-4 w-4 sm:h-5 sm:w-5 text-white" />
              </div>
            </div>
            <div className="flex items-center mt-2">
              <span className="text-[10px] sm:text-xs font-medium px-1.5 sm:px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400 truncate">
                {totalOrders} orders
              </span>
            </div>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-blue-500 hover:shadow-lg transition-shadow overflow-hidden">
          <CardContent className="p-3 sm:pt-6">
            <div className="flex items-center justify-between gap-1">
              <div className="min-w-0">
                <div className="text-lg sm:text-2xl font-bold truncate">{activeProducts.length}</div>
                <p className="text-[10px] sm:text-xs text-muted-foreground truncate">Active Products</p>
              </div>
              <div className="w-8 h-8 sm:w-10 sm:h-10 bg-gradient-to-br from-blue-500 to-blue-600 rounded-lg sm:rounded-xl flex items-center justify-center shadow-sm shrink-0">
                <Package className="h-4 w-4 sm:h-5 sm:w-5 text-white" />
              </div>
            </div>
            <div className="flex items-center gap-1 mt-2 flex-wrap">
              {lowStockProducts.length > 0 && (
                <span className="text-[10px] sm:text-xs font-medium px-1.5 sm:px-2 py-0.5 rounded-full bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400">
                  {lowStockProducts.length} Low
                </span>
              )}
              {outOfStockProducts.length > 0 && (
                <span className="text-[10px] sm:text-xs font-medium px-1.5 sm:px-2 py-0.5 rounded-full bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400">
                  {outOfStockProducts.length} Out
                </span>
              )}
            </div>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-purple-500 hover:shadow-lg transition-shadow overflow-hidden">
          <CardContent className="p-3 sm:pt-6">
            <div className="flex items-center justify-between gap-1">
              <div className="min-w-0">
                <div className="text-lg sm:text-2xl font-bold truncate">{shopkeepers.length}</div>
                <p className="text-[10px] sm:text-xs text-muted-foreground truncate">Total Customers</p>
              </div>
              <div className="w-8 h-8 sm:w-10 sm:h-10 bg-gradient-to-br from-purple-500 to-purple-600 rounded-lg sm:rounded-xl flex items-center justify-center shadow-sm shrink-0">
                <Users className="h-4 w-4 sm:h-5 sm:w-5 text-white" />
              </div>
            </div>
            <div className="flex items-center mt-2 min-w-0">
              <span className="text-[10px] sm:text-xs font-medium px-1.5 sm:px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400 truncate">
                Avg {formatCurrency(avgOrderValue)}
              </span>
            </div>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-red-500 hover:shadow-lg transition-shadow overflow-hidden">
          <CardContent className="p-3 sm:pt-6">
            <div className="flex items-center justify-between gap-1">
              <div className="min-w-0">
                <div className="text-lg sm:text-2xl font-bold text-red-600 truncate">{formatCurrency(totalPendingUdhaar)}</div>
                <p className="text-[10px] sm:text-xs text-muted-foreground truncate">Pending Udhaar</p>
              </div>
              <div className="w-8 h-8 sm:w-10 sm:h-10 bg-gradient-to-br from-red-500 to-red-600 rounded-lg sm:rounded-xl flex items-center justify-center shadow-sm shrink-0">
                <Wallet className="h-4 w-4 sm:h-5 sm:w-5 text-white" />
              </div>
            </div>
            <div className="flex items-center mt-2 min-w-0">
              <span className="text-[10px] sm:text-xs font-medium px-1.5 sm:px-2 py-0.5 rounded-full bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400 truncate">
                {shopkeepers.filter(s => s.current_balance > 0).length} customers
              </span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Detailed Reports Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="grid w-full grid-cols-4 md:inline-flex md:w-auto overflow-x-auto">
            <TabsTrigger value="sales">📊 Sales</TabsTrigger>
            <TabsTrigger value="khata">📋 Khata</TabsTrigger>
            <TabsTrigger value="locations">📍 Locations</TabsTrigger>
            <TabsTrigger value="inventory">📦 Inventory</TabsTrigger>
          </TabsList>

        {/* ═══ SALES TAB ═══ */}
        <TabsContent value="sales" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Sales Bar Chart */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center justify-between">
                  Daily Sales
                  <Button variant="outline" size="sm" onClick={() => handleExportCSV("Sales")}>
                    <Download className="h-4 w-4 mr-2" />Export
                  </Button>
                </CardTitle>
                <CardDescription>Revenue breakdown by day</CardDescription>
              </CardHeader>
              <CardContent>
                {dailySales.length === 0 ? (
                  <div className="h-48 flex items-center justify-center text-muted-foreground">
                    <div className="text-center">
                      <BarChart3 className="h-10 w-10 mx-auto mb-2 opacity-50" />
                      <p>No sales data for this period</p>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className={`flex items-end gap-2 h-44 border-b border-l border-border/40 p-2 ${dailySales.length < 5 ? "justify-center" : ""}`}>
                      {dailySales.map((day, i) => (
                        <div key={i} className="flex flex-col items-center justify-end group relative" style={{ width: dailySales.length < 5 ? `${Math.min(80, 100 / dailySales.length)}px` : undefined, flex: dailySales.length >= 5 ? 1 : undefined }}>
                          <div className="absolute -top-8 bg-slate-900 text-white text-[10px] px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap z-10">
                            {formatCurrency(day.sales)} · {day.orders} orders
                          </div>
                          <div
                            className="w-full bg-gradient-to-t from-blue-600 to-blue-400 rounded-t-md hover:from-blue-700 hover:to-blue-500 transition-all cursor-pointer"
                            style={{ height: `${Math.max(8, (day.sales / maxDailySale) * 100)}%`, maxWidth: dailySales.length > 10 ? "32px" : "80px" }}
                          />
                        </div>
                      ))}
                    </div>
                    <div className={`flex gap-2 overflow-hidden ${dailySales.length < 5 ? "justify-center" : ""}`}>
                      {dailySales.map((day, i) => (
                        <div key={i} className="text-center" style={{ width: dailySales.length < 5 ? `${Math.min(80, 100 / dailySales.length)}px` : undefined, flex: dailySales.length >= 5 ? 1 : undefined }}>
                          <span className="text-[9px] text-muted-foreground">{day.date}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                <div className="mt-4 grid grid-cols-3 gap-4 text-center border-t pt-3">
                  <div>
                    <p className="text-lg font-bold">{formatCurrency(totalRevenue)}</p>
                    <p className="text-xs text-muted-foreground">Total Sales</p>
                  </div>
                  <div>
                    <p className="text-lg font-bold">{totalOrders}</p>
                    <p className="text-xs text-muted-foreground">Total Orders</p>
                  </div>
                  <div>
                    <p className="text-lg font-bold">{formatCurrency(avgOrderValue)}</p>
                    <p className="text-xs text-muted-foreground">Avg Order</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Top Products */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center justify-between">
                  Top Products
                  <Button variant="outline" size="sm" onClick={() => handleExportCSV("Products")}>
                    <Download className="h-4 w-4 mr-2" />Export
                  </Button>
                </CardTitle>
                <CardDescription>Best performing products by revenue</CardDescription>
              </CardHeader>
              <CardContent>
                {topProducts.length === 0 ? (
                  <div className="h-48 flex items-center justify-center text-muted-foreground">
                    <p>No product sales data yet</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {topProducts.map((product, index) => (
                      <div key={index} className="flex items-center justify-between">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold text-white ${index === 0 ? "bg-amber-500" : index === 1 ? "bg-slate-400" : index === 2 ? "bg-amber-700" : "bg-slate-300"
                            }`}>
                            {index + 1}
                          </div>
                          <div className="min-w-0">
                            <p className="font-medium text-sm truncate">{product.name}</p>
                            <p className="text-xs text-muted-foreground">{product.units} units</p>
                          </div>
                        </div>
                        <div className="text-right flex-shrink-0">
                          <p className="font-bold text-sm">{formatCurrency(product.revenue)}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Payment Methods */}
          <Card>
            <CardHeader>
              <CardTitle>Payment Methods</CardTitle>
              <CardDescription>Revenue breakdown by payment type</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                {paymentMethods.map((pm, index) => (
                  <div key={index} className="p-4 border rounded-xl bg-gradient-to-br from-white to-slate-50 dark:from-slate-900 dark:to-slate-800">
                    <div className="flex items-center justify-between mb-2">
                      <h3 className="font-medium">{pm.method}</h3>
                      <Badge variant="outline">{pm.count} orders</Badge>
                    </div>
                    <p className="text-xl font-bold">{formatCurrency(pm.total)}</p>
                    <div className="w-full bg-muted rounded-full h-2 mt-2">
                      <div className="bg-blue-500 h-2 rounded-full transition-all" style={{ width: `${totalRevenue > 0 ? (pm.total / totalRevenue) * 100 : 0}%` }} />
                    </div>
                  </div>
                ))}
                {paymentMethods.length === 0 && (
                  <p className="text-muted-foreground col-span-full text-center py-4">No payment data to display</p>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ═══ LOCATIONS TAB ═══ */}
        <TabsContent value="locations" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-blue-500"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path><circle cx="12" cy="10" r="3"></circle></svg>
                Sales by Location
              </CardTitle>
              <CardDescription>Revenue and top products broken down by customer location</CardDescription>
            </CardHeader>
            <CardContent>
              {locationStats.length === 0 ? (
                <div className="text-center p-8 text-muted-foreground border rounded-xl bg-slate-50 dark:bg-slate-900/50">
                  <p>No location data available for the selected period.</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="text-xs text-muted-foreground uppercase bg-muted/50 rounded-t-lg">
                      <tr>
                        <th className="px-4 py-3 font-medium rounded-tl-lg">Location</th>
                        <th className="px-4 py-3 font-medium text-right">Orders</th>
                        <th className="px-4 py-3 font-medium text-right">Revenue</th>
                        <th className="px-4 py-3 font-medium rounded-tr-lg">Top Selling Items</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {locationStats.map((loc, i) => (
                        <tr key={i} className="hover:bg-muted/50 transition-colors">
                          <td className="px-4 py-4 font-medium">{loc.name}</td>
                          <td className="px-4 py-4 text-right">{loc.orders}</td>
                          <td className="px-4 py-4 text-right font-bold text-emerald-600 dark:text-emerald-400">{formatCurrency(loc.revenue)}</td>
                          <td className="px-4 py-4 text-muted-foreground">{loc.topItems}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ═══ INVENTORY TAB ═══ */}
        <TabsContent value="inventory" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Inventory Overview */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center justify-between">
                  Inventory Overview
                  <Button variant="outline" size="sm" onClick={() => handleExportCSV("Inventory")}>
                    <Download className="h-4 w-4 mr-2" />Export
                  </Button>
                </CardTitle>
                <CardDescription>Current stock status</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 gap-4">
                  <div className="text-center p-4 border rounded-xl">
                    <p className="text-2xl font-bold">{activeProducts.length}</p>
                    <p className="text-sm text-muted-foreground">Active Products</p>
                  </div>
                  <div className="text-center p-4 border rounded-xl">
                    <p className="text-2xl font-bold">{formatCurrency(totalInventoryValue)}</p>
                    <p className="text-sm text-muted-foreground">Total Stock Value</p>
                  </div>
                  <div className="text-center p-4 border rounded-xl bg-amber-50 dark:bg-amber-900/10">
                    <p className="text-2xl font-bold text-amber-600">{lowStockProducts.length}</p>
                    <p className="text-sm text-muted-foreground">Low Stock</p>
                  </div>
                  <div className="text-center p-4 border rounded-xl bg-red-50 dark:bg-red-900/10">
                    <p className="text-2xl font-bold text-red-600">{outOfStockProducts.length}</p>
                    <p className="text-sm text-muted-foreground">Out of Stock</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Low Stock Alerts */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <AlertTriangle className="h-5 w-5 text-amber-500" />
                  Stock Alerts
                </CardTitle>
                <CardDescription>Products needing attention</CardDescription>
              </CardHeader>
              <CardContent>
                {[...outOfStockProducts, ...lowStockProducts].length === 0 ? (
                  <div className="h-40 flex items-center justify-center text-muted-foreground">
                    <div className="text-center">
                      <Package className="h-8 w-8 mx-auto mb-2 text-emerald-500" />
                      <p className="text-emerald-600 font-medium">All products well-stocked! ✓</p>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2 max-h-64 overflow-y-auto">
                    {outOfStockProducts.map((p, i) => (
                      <div key={`out-${i}`} className="flex items-center justify-between p-2 rounded-lg bg-red-50 dark:bg-red-900/10 border border-red-100 dark:border-red-800/30">
                        <div className="min-w-0">
                          <p className="font-medium text-sm truncate">{p.name}</p>
                          <p className="text-xs text-red-600">Out of stock</p>
                        </div>
                        <Badge variant="destructive" className="text-xs">0 left</Badge>
                      </div>
                    ))}
                    {lowStockProducts.map((p, i) => (
                      <div key={`low-${i}`} className="flex items-center justify-between p-2 rounded-lg bg-amber-50 dark:bg-amber-900/10 border border-amber-100 dark:border-amber-800/30">
                        <div className="min-w-0">
                          <p className="font-medium text-sm truncate">{p.name}</p>
                          <p className="text-xs text-amber-600">Below minimum ({p.min_stock_level || 5})</p>
                        </div>
                        <Badge className="bg-amber-100 text-amber-700 text-xs">{p.current_stock} left</Badge>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Category Breakdown */}
          <Card>
            <CardHeader>
              <CardTitle>Inventory by Category</CardTitle>
              <CardDescription>Product count and stock value by category</CardDescription>
            </CardHeader>
            <CardContent>
              {categoryPerformance.length === 0 ? (
                <p className="text-muted-foreground text-center py-6">No category data available</p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {categoryPerformance.map((cat, index) => (
                    <div key={index} className="p-4 border rounded-xl hover:shadow-md transition-shadow">
                      <div className="flex items-center justify-between mb-2">
                        <h3 className="font-medium">{cat.name}</h3>
                        <Badge variant="outline">{cat.count} items</Badge>
                      </div>
                      <p className="text-xl font-bold">{formatCurrency(cat.value)}</p>
                      <div className="w-full bg-muted rounded-full h-2 mt-2">
                        <div className="bg-blue-500 h-2 rounded-full transition-all" style={{ width: `${totalInventoryValue > 0 ? (cat.value / totalInventoryValue) * 100 : 0}%` }} />
                      </div>
                      <p className="text-xs text-muted-foreground mt-1">
                        {totalInventoryValue > 0 ? ((cat.value / totalInventoryValue) * 100).toFixed(1) : 0}% of inventory
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ═══ KHATA TAB ═══ */}
        <TabsContent value="khata" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Khata Summary */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center justify-between">
                  Udhaar Summary
                  <Button variant="outline" size="sm" onClick={() => handleExportCSV("Khata")}>
                    <Download className="h-4 w-4 mr-2" />Export
                  </Button>
                </CardTitle>
                <CardDescription>Pending customer balances</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 gap-4 mb-4">
                  <div className="text-center p-4 border rounded-xl bg-red-50 dark:bg-red-900/10">
                    <p className="text-2xl font-bold text-red-600">{formatCurrency(totalPendingUdhaar)}</p>
                    <p className="text-sm text-muted-foreground">Total Udhaar</p>
                  </div>
                  <div className="text-center p-4 border rounded-xl">
                    <p className="text-2xl font-bold">{shopkeepers.filter(s => s.current_balance > 0).length}</p>
                    <p className="text-sm text-muted-foreground">Customers with Udhaar</p>
                  </div>
                </div>
                <div className="text-center p-4 border rounded-xl bg-emerald-50 dark:bg-emerald-900/10">
                  <p className="text-2xl font-bold text-emerald-600">{shopkeepers.filter(s => (s.current_balance || 0) === 0).length}</p>
                  <p className="text-sm text-muted-foreground">Clear Accounts</p>
                </div>
              </CardContent>
            </Card>

            {/* Top Customers */}
            <Card>
              <CardHeader>
                <CardTitle>Top Customers by Spending</CardTitle>
                <CardDescription>Highest value customers in this period</CardDescription>
              </CardHeader>
              <CardContent>
                {topCustomers.length === 0 ? (
                  <p className="text-muted-foreground text-center py-6">No customer data yet</p>
                ) : (
                  <div className="space-y-3">
                    {topCustomers.map((customer, index) => (
                      <div key={index} className="flex items-center justify-between">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold text-white ${index === 0 ? "bg-amber-500" : index === 1 ? "bg-slate-400" : index === 2 ? "bg-amber-700" : "bg-blue-400"
                            }`}>{index + 1}</div>
                          <div className="min-w-0">
                            <p className="font-medium text-sm truncate">{customer.name}</p>
                            <p className="text-xs text-muted-foreground">{customer.orders} orders</p>
                          </div>
                        </div>
                        <p className="font-bold text-sm flex-shrink-0 ml-2">{formatCurrency(customer.spent)}</p>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Pending Udhaar by Customer */}
          <Card>
            <CardHeader>
              <CardTitle>Pending Udhaar Breakdown</CardTitle>
              <CardDescription>Individual customer outstanding balances</CardDescription>
            </CardHeader>
            <CardContent>
              {shopkeepers.filter(s => s.current_balance > 0).length === 0 ? (
                <div className="text-center py-8">
                  <Wallet className="h-10 w-10 mx-auto mb-2 text-emerald-500" />
                  <p className="text-emerald-600 font-medium">No pending udhaar! All accounts clear ✓</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {shopkeepers
                    .filter(s => s.current_balance > 0)
                    .sort((a, b) => b.current_balance - a.current_balance)
                    .map((sk, index) => (
                      <div key={sk.id} className="flex items-center justify-between p-3 rounded-xl border border-red-100 dark:border-red-800/30 bg-red-50/50 dark:bg-red-900/5">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-9 h-9 rounded-full bg-red-100 dark:bg-red-900/30 flex items-center justify-center text-sm font-bold text-red-600">
                            {sk.name.charAt(0).toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <p className="font-medium truncate">{sk.name}</p>
                            <p className="text-xs text-muted-foreground">{sk.phone || "—"}</p>
                          </div>
                        </div>
                        <div className="text-right flex-shrink-0 ml-2">
                          <p className="font-bold text-red-600">{formatCurrency(sk.current_balance)}</p>
                          <div className="w-24 bg-muted rounded-full h-1.5 mt-1">
                            <div className="bg-red-500 h-1.5 rounded-full" style={{ width: `${Math.min(100, (sk.current_balance / totalPendingUdhaar) * 100)}%` }} />
                          </div>
                        </div>
                      </div>
                    ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
      
      <AiReportsChat dataContext={dataContext} />
    </div>
  )
}
