"use client"

import { useState, useEffect } from "react"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Checkbox } from "@/components/ui/checkbox"
import { ReturnDetailModal } from "@/components/modals/return-detail-modal"
import { Eye, Search, Trash2, CheckCircle2, XCircle, X } from "lucide-react"
import { useToast } from "@/hooks/use-toast"
import { syncManager } from "@/lib/sync-manager"
import { useSettings } from "@/components/settings-provider"
import { useSecureMutation } from "@/lib/auth/convex-auth"
import { api } from "@convex/_generated/api"

export function Returns() {
  const { formatCurrency } = useSettings();

  const [returns, setReturns] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState("")
  const [reasonFilter, setReasonFilter] = useState("all")
  const [selectedReturn, setSelectedReturn] = useState<any | null>(null)
  const [activeTab, setActiveTab] = useState("all")
  const [selectedReturns, setSelectedReturns] = useState<string[]>([])
  const [deleteConfirmStep, setDeleteConfirmStep] = useState(0)
  
  // Mobile UI states
  const [showStatsMobile, setShowStatsMobile] = useState(false)
  const [showSearchMobile, setShowSearchMobile] = useState(false)

  const { toast } = useToast()

  const approveReturnMut = useSecureMutation(api.mutations.returns.approveReturn)
  const rejectReturnMut = useSecureMutation(api.mutations.returns.rejectReturn)

  const handleApprove = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation()
    try {
      await approveReturnMut({ id })
      setReturns(prev => prev.map(r => r.id === id ? { ...r, status: "approved" } : r))
      toast({ title: "Approved", description: "Return successfully approved and stock restored." })
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" })
    }
  }

  const handleReject = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation()
    try {
      await rejectReturnMut({ id })
      setReturns(prev => prev.map(r => r.id === id ? { ...r, status: "rejected" } : r))
      toast({ title: "Rejected", description: "Return successfully rejected." })
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" })
    }
  }

  useEffect(() => {
    const loadReturns = async () => {
      try {
        setLoading(true)
        const returnsData = await syncManager.getReturns()
        setReturns(returnsData || [])
      } catch (error) {
        console.error("[v0] Failed to load returns:", error)
        toast({
          title: "Error",
          description: "Failed to load returns. Please try again.",
          variant: "destructive",
        })
      } finally {
        setLoading(false)
      }
    }

    loadReturns()
    window.addEventListener("data-synced-from-server", loadReturns)
    return () => window.removeEventListener("data-synced-from-server", loadReturns)
  }, [toast])

  useEffect(() => {
    const handleNewReturn = (event: CustomEvent) => {
      const newReturn = event.detail
      setReturns((prev) => [newReturn, ...prev])
    }

    window.addEventListener("new-return-created", handleNewReturn as EventListener)

    return () => {
      window.removeEventListener("new-return-created", handleNewReturn as EventListener)
    }
  }, [])

  // Filter returns based on search and filters
  const filteredReturns = returns.filter((returnItem) => {
    const matchesSearch =
      returnItem.id?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      returnItem.receiptId?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      returnItem.customerName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      returnItem.productName?.toLowerCase().includes(searchTerm.toLowerCase())

    const matchesReason = reasonFilter === "all" || returnItem.reason === reasonFilter

    const matchesTab = activeTab === "all"

    return matchesSearch && matchesReason && matchesTab
  })

  // Calculate summary stats
  const totalRefundAmount = returns.reduce((sum, r) => sum + (r.amount || 0), 0)

  const handleDeleteReturn = async (returnId: string) => {
    try {
      await syncManager.deleteReturn(returnId)
      setReturns((prev) => prev.filter((r) => r.id !== returnId))
      toast({
        title: "Return Deleted",
        description: "Return item has been deleted successfully.",
      })
    } catch (error) {
      console.error("[v0] Failed to delete return:", error)
      toast({
        title: "Error",
        description: "Failed to delete return. Please try again.",
        variant: "destructive",
      })
    }
  }

  const handleSelectReturn = (returnId: string) => {
    setSelectedReturns((prev) =>
      prev.includes(returnId) ? prev.filter((id) => id !== returnId) : [...prev, returnId],
    )
    setDeleteConfirmStep(0)
  }

  const handleSelectAll = () => {
    if (selectedReturns.length === filteredReturns.length) {
      setSelectedReturns([])
    } else {
      setSelectedReturns(filteredReturns.map((r) => r.id))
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
      for (const id of selectedReturns) {
        await syncManager.deleteReturn(id)
        count++
      }

      setReturns((prev) => prev.filter((r) => !selectedReturns.includes(r.id)))

      toast({
        title: "Returns Deleted",
        description: `${count} return${count === 1 ? ' has' : 's have'} been moved to the trashbin.`,
      })
      setSelectedReturns([])
      setDeleteConfirmStep(0)
    } catch (error) {
      console.error("[v0] Failed to delete returns:", error)
      toast({
        title: "Error",
        description: "Failed to delete returns. Please try again.",
        variant: "destructive",
      })
      setDeleteConfirmStep(0)
    }
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h1 className="text-2xl font-bold">Returns</h1>
            <p className="text-muted-foreground">Loading returns...</p>
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Card>
            <CardContent className="pt-6">
              <div className="animate-pulse">
                <div className="h-8 bg-muted rounded w-24 mb-2"></div>
                <div className="h-4 bg-muted rounded w-32"></div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="animate-pulse">
                <div className="h-8 bg-muted rounded w-16 mb-2"></div>
                <div className="h-4 bg-muted rounded w-28"></div>
              </div>
            </CardContent>
          </Card>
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
            <h1 className="text-xl sm:text-2xl font-bold truncate">Returns</h1>
            <p className="text-xs sm:text-sm text-muted-foreground truncate">View product returns and refunds</p>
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
      </div>

      {/* Summary Cards */}
      <div className={`${showStatsMobile ? "grid" : "hidden sm:grid"} grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-4`}>
        <Card className="bg-gradient-to-br from-orange-500 to-amber-600 border-0 text-white shadow-lg shadow-orange-500/20 overflow-hidden">
          <CardContent className="p-3 sm:pt-6">
            <div className="text-lg sm:text-2xl font-bold truncate">{formatCurrency(totalRefundAmount)}</div>
            <p className="text-[10px] sm:text-xs text-orange-100 truncate">Total Refunds</p>
          </CardContent>
        </Card>
        <Card className="bg-gradient-to-br from-blue-500 to-indigo-600 border-0 text-white shadow-lg shadow-blue-500/20 overflow-hidden">
          <CardContent className="p-3 sm:pt-6">
            <div className="text-lg sm:text-2xl font-bold truncate">{returns.length}</div>
            <p className="text-[10px] sm:text-xs text-blue-100 truncate">Total Returns</p>
          </CardContent>
        </Card>
      </div>

      {/* Bulk Actions */}
      {selectedReturns.length > 0 && (
        <Card className="overflow-hidden">
          <CardContent className="p-3 sm:pt-6">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <Checkbox checked={selectedReturns.length === filteredReturns.length} onCheckedChange={handleSelectAll} />
                <span className="text-xs sm:text-sm font-medium">{selectedReturns.length} return{selectedReturns.length === 1 ? '' : 's'} selected</span>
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
                <Button variant="ghost" size="sm" onClick={() => { setSelectedReturns([]); setDeleteConfirmStep(0) }} className="px-2">
                  <X className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Search */}
      <Card className={`${showSearchMobile ? "block" : "hidden sm:block"} overflow-hidden`}>
        <CardContent className="p-3 sm:pt-6">
          <div className="flex flex-col sm:flex-row gap-3 sm:gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search returns by ID, receipt, customer..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-9 h-9 sm:h-10 text-sm"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Returns List */}
      <div className="space-y-3 sm:space-y-4">
        {filteredReturns.length === 0 ? (
          <Card>
            <CardContent className="p-6">
              <div className="text-center py-8 text-muted-foreground">
                <p>No returns found matching your criteria.</p>
                {returns.length === 0 && <p className="mt-2">No returns have been created yet.</p>}
              </div>
            </CardContent>
          </Card>
        ) : (
          filteredReturns.map((returnItem) => (
            <Card key={returnItem.id} className="hover:shadow-lg hover:shadow-blue-500/5 transition-all duration-300 border-blue-50 dark:border-slate-800 overflow-hidden">
              <CardContent className="p-3 sm:p-5">
                <div className="flex flex-col md:flex-row items-start justify-between gap-3 sm:gap-6">

                  {/* Mobile Top Row: Checkbox, Image & Info */}
                  <div className="flex items-start gap-3 sm:gap-4 w-full md:w-1/3">
                    <Checkbox
                      checked={selectedReturns.includes(returnItem.id)}
                      onCheckedChange={() => handleSelectReturn(returnItem.id)}
                      className="mt-1"
                    />
                    <div className="w-16 h-16 sm:w-20 sm:h-20 bg-blue-50 dark:bg-slate-800 rounded-xl overflow-hidden flex-shrink-0">
                      <img
                        src={returnItem.productImage || "/placeholder.svg?height=80&width=80&query=product"}
                        alt={returnItem.productName || "Product"}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="space-y-1 flex-1 min-w-0">
                      <h3 className="font-semibold text-sm sm:text-base truncate" title={`Return #${returnItem.id}`}>
                        Return #{returnItem.id?.slice(0, 8)}...
                      </h3>
                      <p className="text-xs text-muted-foreground truncate">
                        Receipt: {returnItem.receiptId}
                      </p>
                      <p className="text-xs font-medium text-slate-700 dark:text-slate-300 truncate">
                        {returnItem.customerName}
                      </p>
                      {returnItem.customerPhone && (
                        <p className="text-xs text-muted-foreground truncate">{returnItem.customerPhone}</p>
                      )}
                    </div>
                  </div>

                  {/* Middle Area: Details Grid */}
                  <div className="w-full md:w-auto md:flex-1 space-y-3">
                    <div className="bg-blue-50/50 dark:bg-blue-900/10 p-3 rounded-xl border border-blue-100 dark:border-blue-900/30">
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs sm:text-sm">
                        <div>
                          <p className="font-medium text-blue-600 dark:text-blue-400 text-[11px] uppercase tracking-wider mb-0.5">Product</p>
                          <p className="font-semibold line-clamp-1">{returnItem.productName}</p>
                        </div>
                        <div>
                          <p className="font-medium text-blue-600 dark:text-blue-400 text-[11px] uppercase tracking-wider mb-0.5">Return Price</p>
                          <p className="font-semibold">{formatCurrency((returnItem.amount || 0))}</p>
                        </div>
                        <div>
                          <p className="font-medium text-blue-600 dark:text-blue-400 text-[11px] uppercase tracking-wider mb-0.5">Quantity</p>
                          <p className="font-semibold">{returnItem.quantity || 1} unit(s)</p>
                        </div>
                        <div>
                          <p className="font-medium text-blue-600 dark:text-blue-400 text-[11px] uppercase tracking-wider mb-0.5">Status</p>
                          <div className="mt-0.5">
                            <span className={`text-[10px] sm:text-xs font-medium px-2 py-0.5 rounded-full capitalize ${returnItem.status === 'completed' ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400'
                                : returnItem.status === 'cancelled' ? 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400'
                                  : 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400'
                              }`}>{returnItem.status || "pending"}</span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Reason / Notes */}
                    <div className="text-xs sm:text-sm">
                      <p><strong className="text-slate-700 dark:text-slate-300">Reason:</strong> {returnItem.reason}</p>
                      {returnItem.description && (
                        <p className="text-muted-foreground mt-1 italic">{returnItem.description}</p>
                      )}
                    </div>
                  </div>

                  {/* Right Area: Pricing & Actions */}
                  <div className="flex flex-row md:flex-col items-center md:items-end justify-between w-full md:w-auto mt-2 md:mt-0 pt-4 md:pt-0 border-t md:border-t-0 border-border gap-4">
                    <div className="text-left md:text-right">
                      <p className="font-bold text-lg sm:text-xl text-orange-600 dark:text-orange-500">
                        -{formatCurrency((returnItem.amount || 0))}
                      </p>
                      <p className="text-xs text-muted-foreground mt-1 font-medium">
                        {new Date(returnItem.date).toLocaleDateString()}
                      </p>
                    </div>
                    <div className="flex gap-1 sm:gap-2">
                      {returnItem.status === 'pending' && (
                        <>
                          <Button size="sm" onClick={(e) => handleApprove(returnItem.id, e)} className="bg-emerald-600 hover:bg-emerald-700 text-white">
                            <CheckCircle2 className="h-4 w-4 sm:mr-1.5" />
                            <span className="hidden sm:inline">Approve</span>
                          </Button>
                          <Button size="sm" variant="outline" onClick={(e) => handleReject(returnItem.id, e)} className="border-red-200 text-red-700 hover:bg-red-50">
                            <XCircle className="h-4 w-4 sm:mr-1.5" />
                            <span className="hidden sm:inline">Reject</span>
                          </Button>
                        </>
                      )}
                      <Button variant="outline" size="sm" onClick={() => setSelectedReturn(returnItem)} className="border-blue-200 text-blue-700 hover:bg-blue-50 hover:text-blue-800 dark:border-blue-800 dark:text-blue-400 dark:hover:bg-blue-900/30">
                        <Eye className="h-4 w-4 mr-0 sm:mr-1.5" />
                        <span className="hidden sm:inline">View</span>
                      </Button>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>

      {/* Modals */}
      {selectedReturn && <ReturnDetailModal returnItem={selectedReturn} onClose={() => setSelectedReturn(null)} />}
    </div>
  )
}
