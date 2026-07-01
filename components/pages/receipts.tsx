"use client"

import { useState, useEffect } from "react"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Checkbox } from "@/components/ui/checkbox"
import { CreateReceiptModal } from "@/components/modals/create-receipt-modal"
import { ReceiptDetailModal } from "@/components/modals/receipt-detail-modal"
import { Plus, Eye, Download, Search, Calendar, Trash2, X, LayoutGrid, List } from "lucide-react"
import { useToast } from "@/hooks/use-toast"
import { syncManager } from "@/lib/sync-manager"
import { ReceiptImageGenerator } from "@/lib/receipt-image-generator"
import { getReceiptsWithDetails } from "@/lib/database"
import { useSettings } from "@/components/settings-provider"

export function Receipts() {
  const { formatCurrency } = useSettings();

  const [receipts, setReceipts] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState("")
  const [paymentFilter, setPaymentFilter] = useState("all")
  const [dateFilter, setDateFilter] = useState("all")
  const [selectedReceipt, setSelectedReceipt] = useState<any | null>(null)
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [initialCheckoutData, setInitialCheckoutData] = useState<any>(null)
  const [activeTab, setActiveTab] = useState("all")
  const [showDateRange, setShowDateRange] = useState(false)
  const [dateRangeStart, setDateRangeStart] = useState("")
  const [dateRangeEnd, setDateRangeEnd] = useState("")
  const [selectedReceipts, setSelectedReceipts] = useState<string[]>([])
  const [deleteConfirmStep, setDeleteConfirmStep] = useState(0)
  
  // Mobile UI states
  const [showStatsMobile, setShowStatsMobile] = useState(false)
  const [showSearchMobile, setShowSearchMobile] = useState(false)
  const [viewMode, setViewMode] = useState<"list" | "grid">("list")

  const { toast } = useToast()

  useEffect(() => {
    const loadReceipts = async () => {
      try {
        setLoading(true)
        console.log("[v0] Loading receipts from database...")

        const receiptsData = await getReceiptsWithDetails()
        console.log("[v0] Loaded receipts:", receiptsData.length)

        setReceipts(receiptsData)
      } catch (error) {
        console.error("[v0] Failed to load receipts:", error)
        toast({
          title: "Error",
          description: "Failed to load receipts. Please try again.",
          variant: "destructive",
        })
      } finally {
        setLoading(false)
      }
    }

    loadReceipts()
  }, [toast])

  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search)
      const checkoutPayload = params.get("checkout")
      if (checkoutPayload) {
        try {
          // Add a small delay so other effects can finish initialization
          setTimeout(() => {
            const payload = JSON.parse(decodeURIComponent(atob(checkoutPayload)))
            setInitialCheckoutData(payload)
            setShowCreateModal(true)
            window.history.replaceState({}, document.title, window.location.pathname)
          }, 300)
        } catch (e) {
          console.error("Failed to parse checkout payload", e)
        }
      }
    }
  }, [])

  const handleCreateReceipt = async (newReceipt: any) => {
    try {
      console.log("[v0] New receipt created, refreshing list...")

      const updatedReceipts = await getReceiptsWithDetails()
      console.log("[v0] Refreshed receipts list, new count:", updatedReceipts.length)
      setReceipts(updatedReceipts)

      toast({
        title: "Receipt Created",
        description: `Receipt ${newReceipt.receiptNumber || newReceipt.id} has been saved successfully.`,
      })
    } catch (error) {
      console.error("[v0] Failed to refresh receipts list:", error)
      toast({
        title: "Error",
        description: "Failed to refresh receipts list. Please try again.",
        variant: "destructive",
      })
    }
  }

  const handleDeleteReceipt = async (receiptId: string) => {
    try {
      await syncManager.deleteReceipt(receiptId)
      setReceipts((prev) => prev.filter((r) => r.id !== receiptId))
      toast({
        title: "Receipt Deleted",
        description: "Receipt has been permanently deleted.",
      })
    } catch (error) {
      console.error("[v0] Failed to delete receipt:", error)
      toast({
        title: "Error",
        description: "Failed to delete receipt. Please try again.",
        variant: "destructive",
      })
    }
  }

  const handleCreateReturn = (returnData: any) => {
    // Dispatch custom event to notify Returns page
    window.dispatchEvent(new CustomEvent("new-return-created", { detail: returnData }))

    toast({
      title: "Return Recorded",
      description: `Return for ${returnData.productName} has been recorded in the Returns section.`,
    })
  }

  const handleSelectReceipt = (receiptId: string) => {
    setSelectedReceipts((prev) =>
      prev.includes(receiptId) ? prev.filter((id) => id !== receiptId) : [...prev, receiptId],
    )
    setDeleteConfirmStep(0)
  }

  const handleSelectAll = () => {
    if (selectedReceipts.length === filteredReceipts.length) {
      setSelectedReceipts([])
    } else {
      setSelectedReceipts(filteredReceipts.map((r) => r.id))
    }
    setDeleteConfirmStep(0)
  }

  const handleBulkDelete = async () => {
    if (deleteConfirmStep === 0) {
      setDeleteConfirmStep(1)
      return
    }

    try {
      let count = 0
      for (const id of selectedReceipts) {
        await syncManager.deleteReceipt(id)
        count++
      }

      setReceipts((prev) => prev.filter((r) => !selectedReceipts.includes(r.id)))

      toast({
        title: "Receipts Deleted",
        description: `${count} receipt${count === 1 ? ' has' : 's have'} been moved to the trashbin.`,
      })
      setSelectedReceipts([])
      setDeleteConfirmStep(0)
    } catch (error) {
      console.error("[v0] Failed to delete receipts:", error)
      toast({
        title: "Error",
        description: "Failed to delete receipts. Please try again.",
        variant: "destructive",
      })
      setDeleteConfirmStep(0)
    }
  }

  // Filter receipts based on search and filters
  const filteredReceipts = receipts.filter((receipt) => {
    const receiptId = receipt.receiptNumber || receipt.id || ""
    const customerName = receipt.customerName || ""
    const customerPhone = receipt.customerPhone || ""

    const matchesSearch =
      receiptId.toLowerCase().includes(searchTerm.toLowerCase()) ||
      customerName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      customerPhone.includes(searchTerm)

    const matchesPayment = paymentFilter === "all" || receipt.paymentMethod === paymentFilter

    const matchesTab =
      activeTab === "all" ||
      (activeTab === "today" && new Date(receipt.date).toDateString() === new Date().toDateString())

    // Date range filter
    let matchesDateRange = true;
    if (dateRangeStart) {
      const receiptDate = new Date(receipt.date);
      const start = new Date(dateRangeStart);
      start.setHours(0, 0, 0, 0);
      if (receiptDate < start) matchesDateRange = false;
    }
    if (dateRangeEnd) {
      const receiptDate = new Date(receipt.date);
      const end = new Date(dateRangeEnd);
      end.setHours(23, 59, 59, 999);
      if (receiptDate > end) matchesDateRange = false;
    }

    return matchesSearch && matchesPayment && matchesTab && matchesDateRange
  })


  const handleDownloadReceipt = async (receipt: any) => {
    try {
      await ReceiptImageGenerator.generateReceiptImage(receipt)
      toast({
        title: "Receipt Downloaded",
        description: `Receipt ${receipt.receiptNumber || receipt.id} image has been downloaded.`,
      })
    } catch (error) {
      console.error("[v0] Failed to generate image:", error)
      toast({
        title: "Error",
        description: "Failed to generate receipt image. Please try again.",
        variant: "destructive",
      })
    }
  }

  // Calculate summary stats
  const todayReceipts = receipts.filter((r) => new Date(r.date).toDateString() === new Date().toDateString())
  const todayRevenue = todayReceipts.reduce((sum, r) => sum + (r.total || 0), 0)

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="flex justify-center items-center h-64">
          <div className="text-center">
            <div className="animate-spin rounded-full h-10 w-10 border-3 border-blue-200 border-t-blue-600 mx-auto mb-4"></div>
            <p className="text-muted-foreground">Loading receipts...</p>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 sm:gap-4">
        <div className="min-w-0 w-full sm:w-auto flex justify-between items-center">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold truncate">Receipts</h1>
            <p className="text-xs sm:text-sm text-muted-foreground truncate">Manage sales receipts and transactions</p>
          </div>
          <div className="flex sm:hidden gap-1">
            <Button size="sm" variant={showStatsMobile ? "default" : "outline"} onClick={() => setShowStatsMobile(!showStatsMobile)} className="h-8 px-2 text-[10px]">
              {showStatsMobile ? "Hide Detail" : "View Detail"}
            </Button>
            <Button size="sm" variant={showSearchMobile ? "default" : "outline"} onClick={() => setShowSearchMobile(!showSearchMobile)} className="h-8 px-2">
              <Search className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
        <div className="hidden sm:flex gap-2 shrink-0">
          <Button size="sm" onClick={() => setShowCreateModal(true)} className="bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white shadow-md shadow-blue-500/25">
            <Plus className="h-4 w-4 mr-2" />
            New Receipt
          </Button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className={`${showStatsMobile ? "grid" : "hidden sm:grid"} grid-cols-1 sm:grid-cols-3 gap-2 sm:gap-4`}>
        <Card className="bg-gradient-to-br from-blue-500 to-blue-600 border-0 text-white shadow-lg shadow-blue-500/20 overflow-hidden">
          <CardContent className="p-3 sm:pt-6">
            <div className="text-lg sm:text-2xl font-bold truncate">{todayReceipts.length}</div>
            <p className="text-[10px] sm:text-xs text-blue-100 truncate">Today</p>
          </CardContent>
        </Card>
        <Card className="bg-gradient-to-br from-emerald-500 to-emerald-600 border-0 text-white shadow-lg shadow-emerald-500/20 overflow-hidden">
          <CardContent className="p-3 sm:pt-6">
            <div className="text-lg sm:text-2xl font-bold truncate">{formatCurrency(todayRevenue)}</div>
            <p className="text-[10px] sm:text-xs text-emerald-100 truncate">Revenue</p>
          </CardContent>
        </Card>
        <Card className="bg-gradient-to-br from-indigo-500 to-indigo-600 border-0 text-white shadow-lg shadow-indigo-500/20 overflow-hidden">
          <CardContent className="p-3 sm:pt-6">
            <div className="text-lg sm:text-2xl font-bold truncate">{receipts.length}</div>
            <p className="text-[10px] sm:text-xs text-indigo-100 truncate">Total</p>
          </CardContent>
        </Card>
      </div>

      {/* Bulk Actions */}
      {selectedReceipts.length > 0 && (
        <Card className="overflow-hidden">
          <CardContent className="p-3 sm:pt-6">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <Checkbox checked={selectedReceipts.length === filteredReceipts.length} onCheckedChange={handleSelectAll} />
                <span className="text-xs sm:text-sm font-medium">{selectedReceipts.length} receipt{selectedReceipts.length === 1 ? '' : 's'} selected</span>
              </div>
              <div className="flex items-center gap-2 w-full sm:w-auto">
                <Button
                  variant={deleteConfirmStep === 0 ? "destructive" : "default"}
                  size="sm"
                  onClick={handleBulkDelete}
                  className={`flex-1 sm:flex-none ${deleteConfirmStep === 1 ? "bg-red-600 hover:bg-red-700 text-white shadow-sm" : ""}`}
                >
                  <Trash2 className="h-4 w-4 mr-1 sm:mr-2" />
                  <span className="truncate">{deleteConfirmStep === 0 ? "Delete Selected" : "Click to confirm"}</span>
                </Button>
                {deleteConfirmStep === 1 && (
                  <Button variant="ghost" size="sm" onClick={() => setDeleteConfirmStep(0)} className="px-2">
                    Cancel
                  </Button>
                )}
                <Button variant="ghost" size="sm" onClick={() => { setSelectedReceipts([]); setDeleteConfirmStep(0) }} className="px-2">
                  <X className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="all">All Receipts</TabsTrigger>
          <TabsTrigger value="today">Today</TabsTrigger>
        </TabsList>

        <TabsContent value={activeTab} className="space-y-4">
          {/* Search and Filters */}
          <Card className={`${showSearchMobile ? "block" : "hidden sm:block"} overflow-visible`}>
            <CardContent className="p-3 sm:pt-6">
              <div className="flex flex-col sm:flex-row gap-3 sm:gap-4">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Search by ID, name, or phone..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-9 h-9 sm:h-10 text-sm"
                  />
                </div>
                <div className="flex flex-wrap sm:flex-nowrap gap-2 relative shrink-0">
                  <Button size="sm" variant={dateRangeStart || dateRangeEnd ? "default" : "outline"} onClick={() => setShowDateRange(prev => !prev)} className={`flex-1 sm:flex-none h-9 sm:h-10 ${dateRangeStart || dateRangeEnd ? "bg-blue-600 hover:bg-blue-700 text-white" : ""}`}>
                    <Calendar className="h-4 w-4 mr-1 sm:mr-2" />
                    {dateRangeStart || dateRangeEnd ? "Filtered" : "Date Range"}
                  </Button>
                  
                  <div className="flex border rounded-md overflow-hidden shrink-0 h-9 sm:h-10 bg-white">
                    <Button variant="ghost" size="sm" onClick={() => setViewMode("list")} className={`rounded-none h-full px-3 border-r hover:bg-slate-100 ${viewMode === "list" ? "bg-slate-100 text-blue-600" : "text-slate-600"}`}>
                      <List className="h-4 w-4"/>
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => setViewMode("grid")} className={`rounded-none h-full px-3 hover:bg-slate-100 ${viewMode === "grid" ? "bg-slate-100 text-blue-600" : "text-slate-600"}`}>
                      <LayoutGrid className="h-4 w-4"/>
                    </Button>
                  </div>

                  {showDateRange && (
                    <div className="w-full sm:w-72 sm:absolute sm:top-full sm:right-0 mt-2 bg-slate-50 sm:bg-white border rounded-xl sm:shadow-xl p-4 z-50">
                      <p className="text-sm font-semibold text-slate-700">Filter by Date Range</p>
                      <div className="space-y-2 mt-3">
                        <label className="text-xs font-medium text-slate-500">From</label>
                        <Input type="date" value={dateRangeStart} onChange={e => setDateRangeStart(e.target.value)} className="bg-white" />
                      </div>
                      <div className="space-y-2 mt-3">
                        <label className="text-xs font-medium text-slate-500">To</label>
                        <Input type="date" value={dateRangeEnd} onChange={e => setDateRangeEnd(e.target.value)} className="bg-white" />
                      </div>
                      <div className="flex gap-2 pt-3">
                        <Button size="sm" variant="outline" className="flex-1 bg-white" onClick={() => { setDateRangeStart(""); setDateRangeEnd(""); setShowDateRange(false); }}>Clear</Button>
                        <Button size="sm" className="flex-1 bg-blue-600 hover:bg-blue-700 text-white" onClick={() => setShowDateRange(false)}>Apply</Button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Receipts List */}
          <div className={viewMode === "grid" ? "grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4" : "space-y-4"}>
            {filteredReceipts.length === 0 ? (
              <Card>
                <CardContent className="pt-6">
                  <div className="text-center py-8">
                    <p className="text-muted-foreground">No receipts found</p>
                    <p className="text-sm text-muted-foreground mt-2">
                      {searchTerm ? "Try adjusting your search criteria" : "Create your first receipt to get started"}
                    </p>
                  </div>
                </CardContent>
              </Card>
            ) : (
              filteredReceipts.map((receipt) => (
                <Card key={receipt.id} className="hover:shadow-lg hover:shadow-blue-500/5 transition-all duration-300 border-blue-50 dark:border-slate-800 overflow-hidden">
                  <CardContent className="p-3 sm:p-5">
                    <div className="flex items-center justify-between gap-2 sm:gap-4">
                      <div className="flex items-center gap-2 sm:gap-4 flex-1 min-w-0">
                        <Checkbox
                          checked={selectedReceipts.includes(receipt.id)}
                          onCheckedChange={() => handleSelectReceipt(receipt.id)}
                          className="shrink-0"
                        />
                        <div className="w-8 h-8 sm:w-10 sm:h-10 bg-blue-100 dark:bg-blue-900/30 rounded-lg sm:rounded-xl flex items-center justify-center shrink-0 hidden sm:flex">
                          <span className="text-blue-600 dark:text-blue-400 font-bold text-xs sm:text-sm">#{(receipt.receiptNumber || receipt.id?.slice(-4) || "??")?.toString()?.slice(-4)}</span>
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <h3 className="font-semibold text-sm sm:text-base truncate">
                              #{receipt.receiptNumber || receipt.id?.slice(-6) || "N/A"}
                            </h3>
                            <span className={`shrink-0 inline-block text-[9px] sm:text-[10px] font-medium px-1.5 py-0.5 rounded capitalize ${
                              (receipt.paymentMethod === "udhaar") ? "bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400" :
                              (receipt.paymentMethod === "partial") ? "bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400" :
                              (receipt.paymentMethod === "advance") ? "bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400" :
                              "bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400"
                            }`}>
                              {receipt.paymentMethod === "udhaar" ? "Khata" : 
                               receipt.paymentMethod === "partial" ? "Partial" : 
                               receipt.paymentMethod === "advance" ? "Advance" : "Cash"}
                            </span>
                          </div>
                          <p className="text-[11px] sm:text-sm text-muted-foreground truncate">{receipt.customerName || "Unknown"}</p>
                          <p className="text-[10px] sm:text-xs text-muted-foreground mt-0.5">
                            {receipt.date ? new Date(receipt.date).toLocaleDateString() : "No date"}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 sm:gap-4 shrink-0">
                        <div className="text-right">
                          <p className="text-sm sm:text-lg font-bold">{formatCurrency((receipt.total || 0))}</p>
                          <p className="text-[10px] sm:text-xs text-muted-foreground hidden sm:block">
                            {receipt.items?.reduce((sum: number, item: any) => sum + (item.quantity || 0), 0) || 0} items
                          </p>
                          {receipt.pendingAmount > 0 && (
                            <span className="inline-block mt-0.5 text-[9px] sm:text-[10px] font-medium px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400">
                              Pending: {formatCurrency(receipt.pendingAmount)}
                            </span>
                          )}
                        </div>
                        <div className="flex gap-1 border-l pl-2 border-border ml-1 sm:ml-2">
                          <Button variant="ghost" size="sm" onClick={() => setSelectedReceipt(receipt)} className="h-7 w-7 sm:h-8 sm:w-8 p-0 text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/20">
                            <Eye className="h-3 w-3 sm:h-4 sm:w-4" />
                          </Button>
                          <Button variant="ghost" size="sm" onClick={() => handleDownloadReceipt(receipt)} className="h-7 w-7 sm:h-8 sm:w-8 p-0 hover:bg-blue-50 dark:hover:bg-blue-900/20">
                            <Download className="h-3 w-3 sm:h-4 sm:w-4" />
                          </Button>
                        </div>
                      </div>
                    </div>
                    {receipt.notes && (
                      <div className="mt-2 sm:mt-3 p-2 sm:p-3 bg-blue-50/50 dark:bg-blue-900/10 rounded text-[11px] sm:text-sm border border-blue-100 dark:border-blue-900/30 truncate">
                        <strong>Notes:</strong> {receipt.notes}
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))
            )}
          </div>
        </TabsContent>
      </Tabs>

      {/* Modals */}
      {showCreateModal && (
        <CreateReceiptModal
          onClose={() => {
            setShowCreateModal(false)
            setInitialCheckoutData(null)
          }}
          onCreateReceipt={handleCreateReceipt}
          onCreateReturn={handleCreateReturn}
          initialCheckoutData={initialCheckoutData}
        />
      )}
      {selectedReceipt && (
        <ReceiptDetailModal
          receipt={selectedReceipt}
          onClose={() => setSelectedReceipt(null)}
        />
      )}

      {/* Mobile Floating Action Button */}
      <div className="fixed inset-0 mx-auto w-full max-w-[480px] pointer-events-none z-50">
        <div className="absolute bottom-20 right-4 pointer-events-auto">
          <Button size="icon" onClick={() => setShowCreateModal(true)} className="h-14 w-14 rounded-full bg-gradient-to-r from-blue-600 to-indigo-600 shadow-xl shadow-blue-500/40 text-white">
            <Plus className="h-6 w-6" />
          </Button>
        </div>
      </div>
    </div>
  )
}
