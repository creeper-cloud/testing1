"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Checkbox } from "@/components/ui/checkbox"
import { Plus, Phone, ArrowUpRight, ArrowDownLeft, Trash2, Search, X, MessageCircle, MoreVertical, History, ChevronDown, ChevronUp, Check, FileText } from "lucide-react"
import { syncManager } from "@/lib/sync-manager"
import { useSettings } from "@/components/settings-provider"
import { CustomerLedgerModal } from "../modals/customer-ledger-modal"
import { useToast } from "@/hooks/use-toast"
import { ConvexHttpClient } from "convex/browser"
import { api } from "@convex/_generated/api"
import { getStoredToken } from "@/lib/auth/convex-auth"

const unauthConvex = new ConvexHttpClient(process.env.NEXT_PUBLIC_CONVEX_URL || "")
const convex = {
  query: async (endpoint: any, args: any = {}) => {
    const token = typeof window !== "undefined" ? getStoredToken() || "" : "";
    return unauthConvex.query(endpoint, { ...args, token });
  },
  mutation: async (endpoint: any, args: any = {}) => {
    const token = typeof window !== "undefined" ? getStoredToken() || "" : "";
    return unauthConvex.mutation(endpoint, { ...args, token });
  }
};

interface PendingReceipt {
  receiptNumber: string
  receiptDate: string
  totalAmount: number
  amountReceived: number
  pendingAmount: number
}

interface PaymentEntry {
  id: string
  amount: number
  type: "payment_received" | "credit_given"
  notes?: string
  receiptNumber?: string
  createdAt: number
}

interface Shopkeeper {
  id: string
  name: string
  phone: string
  balance: number
  pendingReceipts: PendingReceipt[]
  allReceipts: any[]
  totalPendingAmount: number
  paymentHistory: PaymentEntry[]
}

export function Shopkeepers() {
  const { formatCurrency } = useSettings();

  const [shopkeepers, setShopkeepers] = useState<Shopkeeper[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState("")
  const [payingShopkeeper, setPayingShopkeeper] = useState<string | null>(null)
  const [paymentAmount, setPaymentAmount] = useState("")
  const [showAddModal, setShowAddModal] = useState(false)
  const [newName, setNewName] = useState("")
  const [newPhone, setNewPhone] = useState("")
  const [newLocation, setNewLocation] = useState("")
  const [entryShopkeeper, setEntryShopkeeper] = useState<string | null>(null)
  const [entryType, setEntryType] = useState<"credit_given" | "payment_received">("credit_given")
  const [entryAmount, setEntryAmount] = useState("")
  const [entryNotes, setEntryNotes] = useState("")
  const [expandedHistory, setExpandedHistory] = useState<string | null>(null)
  const [selectedShopkeepers, setSelectedShopkeepers] = useState<string[]>([])
  const [deleteConfirmStep, setDeleteConfirmStep] = useState(0)
  const [ledgerShopkeeper, setLedgerShopkeeper] = useState<Shopkeeper | null>(null)

  // Mobile UI states
  const [showStatsMobile, setShowStatsMobile] = useState(false)
  const [showSearchMobile, setShowSearchMobile] = useState(false)

  const { toast } = useToast()

  const loadShopkeepers = async () => {
    try {
      setLoading(true)
      const shopkeepersData = await syncManager.getShopkeepers()

      if (shopkeepersData && shopkeepersData.length > 0) {
        const receipts = await syncManager.getReceipts()

        const formattedShopkeepers = await Promise.all(
          shopkeepersData.map(async (sk: any) => {
            const shopkeeperReceipts = receipts.filter((receipt: any) => receipt.shopkeeper_id === sk.id)
            const rawPendingReceipts = shopkeeperReceipts
              .filter((receipt: any) => (receipt.pendingAmount || receipt.pending_amount || 0) > 0)
              .sort((a: any, b: any) => new Date(a.date || 0).getTime() - new Date(b.date || 0).getTime())

            // The shopkeeper's current_balance is the single source of truth for
            // how much is actually owed. Distribute it across receipts (oldest first).
            const actualBalance = Math.max(0, sk.current_balance || 0)
            let remaining = actualBalance
            const pendingReceipts = rawPendingReceipts
              .map((receipt: any) => {
                const originalPending = receipt.pendingAmount || receipt.pending_amount || 0
                const effectivePending = Math.min(originalPending, remaining)
                remaining -= effectivePending
                return {
                  receiptNumber: receipt.receiptNumber,
                  receiptDate: receipt.date,
                  totalAmount: receipt.total || 0,
                  amountReceived: receipt.receivedAmount || receipt.amount_received || 0,
                  pendingAmount: effectivePending,
                }
              })
              .filter((r: any) => r.pendingAmount > 0)

            // Fetch payment history
            let paymentHistory: PaymentEntry[] = []
            try {
              const history = await convex.query(api.queries.shopkeepers.getPaymentHistory, { shopkeeperId: sk.id as any })
              paymentHistory = history.map((h: any) => ({
                id: h._id,
                amount: h.amount,
                type: h.type,
                notes: h.notes,
                receiptNumber: h.receiptNumber,
                createdAt: h.createdAt,
              }))
            } catch (e) {
              // Offline or query failed — show empty history
            }

            return {
              id: sk.id,
              name: sk.name,
              phone: sk.contact || sk.phone || "",
              balance: sk.current_balance || 0,
              pendingReceipts,
              allReceipts: shopkeeperReceipts,
              totalPendingAmount: sk.current_balance || 0,
              paymentHistory,
            }
          }),
        )
        setShopkeepers(formattedShopkeepers)
      } else {
        setShopkeepers([])
      }
    } catch (error) {
      console.error("[v0] Failed to load shopkeepers:", error)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadShopkeepers()

    const handleBalanceUpdate = () => loadShopkeepers()
    window.addEventListener("update-shopkeeper-balance", handleBalanceUpdate as EventListener)
    window.addEventListener("data-synced-from-server", loadShopkeepers)
    return () => {
      window.removeEventListener("update-shopkeeper-balance", handleBalanceUpdate as EventListener)
      window.removeEventListener("data-synced-from-server", loadShopkeepers)
    }
  }, [])

  // Phone validation for add customer modal
  const newPhoneDigits = newPhone.replace(/\D/g, '')
  const isNewPhoneValid = newPhoneDigits.length === 0 || newPhoneDigits.length === 11
  const newPhoneError = newPhone && newPhoneDigits.length > 0 && newPhoneDigits.length !== 11
    ? `Phone must be 11 digits (e.g., 0300-1234567). Currently ${newPhoneDigits.length} digits.`
    : null

  // Auto-format phone with dash: 0300-1234567
  const handleNewPhoneChange = (value: string) => {
    const digits = value.replace(/\D/g, '').slice(0, 11)
    if (digits.length > 4) {
      setNewPhone(digits.slice(0, 4) + '-' + digits.slice(4))
    } else {
      setNewPhone(digits)
    }
  }

  // Duplicate check for add customer modal
  const addCustomerWarning = (() => {
    const trimmedName = newName.toLowerCase().trim()
    const trimmedPhone = newPhone.replace(/\D/g, '').trim()
    if (!trimmedName && !trimmedPhone) return null

    const matchByName = trimmedName
      ? shopkeepers.find(sk => sk.name.toLowerCase().trim() === trimmedName)
      : null
    const matchByPhone = trimmedPhone
      ? shopkeepers.find(sk => sk.phone.replace(/\D/g, '').trim() === trimmedPhone)
      : null

    // Both match same customer — returning customer
    if (matchByName && matchByPhone && matchByName.id === matchByPhone.id) {
      return `⚠️ This customer already exists: "${matchByName.name}" (${matchByName.phone}).`
    }
    // Cross-conflict
    if (matchByName && matchByPhone && matchByName.id !== matchByPhone.id) {
      return `⚠️ Name "${matchByName.name}" belongs to phone ${matchByName.phone}, but phone "${newPhone}" belongs to "${matchByPhone.name}". Please use consistent details.`
    }
    // Name already exists
    if (matchByName && trimmedPhone && matchByName.phone.replace(/\D/g, '').trim() !== trimmedPhone) {
      return `⚠️ Name "${matchByName.name}" is already registered with phone "${matchByName.phone}". Please use the correct phone or a different name.`
    }
    if (matchByName && !trimmedPhone) {
      return `⚠️ Name "${matchByName.name}" already exists. Please use a different name.`
    }
    // Phone already exists
    if (matchByPhone && trimmedName && matchByPhone.name.toLowerCase().trim() !== trimmedName) {
      return `⚠️ Phone "${newPhone}" is already registered to "${matchByPhone.name}". Please use the correct name or a different phone.`
    }
    return null
  })()

  const handleAddShopkeeper = async () => {
    if (!newName.trim()) {
      toast({ title: "Error", description: "Please enter a name.", variant: "destructive" })
      return
    }

    if (addCustomerWarning) {
      toast({ title: "Duplicate Customer", description: addCustomerWarning, variant: "destructive" })
      return
    }

    try {
      const { createOrGetShopkeeper } = await import("@/lib/database")
      await createOrGetShopkeeper(newName.trim(), newPhone.trim() || undefined, newLocation.trim() || undefined)

      // Sync from server to get the new shopkeeper with correct ID
      await syncManager.syncFromServer()

      toast({ title: "Customer Added", description: `${newName} has been added successfully.` })
      setNewName("")
      setNewPhone("")
      setNewLocation("")
      setShowAddModal(false)
      await loadShopkeepers()
    } catch (error) {
      console.error("[v0] Failed to add shopkeeper:", error)
      // Offline fallback — save locally only
      const offlineShopkeeper = {
        id: crypto.randomUUID(),
        name: newName.trim(),
        contact: newPhone.trim(),
        current_balance: 0,
        total_purchases: 0,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      }
      await syncManager.saveShopkeeper(offlineShopkeeper)
      toast({ title: "Saved Offline", description: `${newName} saved locally. Will sync when online.` })
      setNewName("")
      setNewPhone("")
      setShowAddModal(false)
      await loadShopkeepers()
    }
  }

  const handleAddEntry = async (shopkeeperId: string) => {
    const amount = parseFloat(entryAmount)
    if (!amount || amount <= 0) {
      toast({ title: "Error", description: "Enter a valid amount.", variant: "destructive" })
      return
    }

    try {
      const savedId = await convex.mutation(api.mutations.shopkeepers.addPaymentEntry, {
        shopkeeperId: shopkeeperId as any,
        amount,
        type: entryType,
        notes: entryNotes || undefined,
      })

      // Update local storage so the UI instantly reflects this
      const shopkeeper = shopkeepers.find(s => s.id === shopkeeperId)
      if (shopkeeper) {
        const balanceChange = entryType === "credit_given" ? amount : -amount
        const sks = await syncManager.getShopkeepers()
        const skToUpdate = sks.find((s: any) => s.id === shopkeeperId)
        if (skToUpdate) {
          await syncManager.saveShopkeeper({
            ...skToUpdate,
            current_balance: (skToUpdate.current_balance || 0) + balanceChange,
            updated_at: new Date().toISOString(),
          })
        }
        await syncManager.savePaymentHistory({
          id: savedId || crypto.randomUUID(),
          shopkeeper_id: shopkeeperId,
          amount,
          type: entryType,
          description: entryNotes || `Manual ${entryType === "credit_given" ? "credit" : "payment"}`,
          created_at: new Date().toISOString(),
        })
      }

      toast({
        title: entryType === "credit_given" ? "You Gave PKR " + amount : "You Received PKR " + amount,
        description: `Entry recorded for ${shopkeeper?.name || ""}`,
      })

      setEntryShopkeeper(null)
      setEntryAmount("")
      setEntryNotes("")
      await loadShopkeepers()
    } catch (error) {
      console.error("[v0] Failed to add entry:", error)
      // Offline fallback
      const shopkeeper = shopkeepers.find(s => s.id === shopkeeperId)
      if (shopkeeper) {
        const balanceChange = entryType === "credit_given" ? amount : -amount
        const updatedShopkeeper = await syncManager.getShopkeepers()
        const sk = updatedShopkeeper.find((s: any) => s.id === shopkeeperId)
        if (sk) {
          await syncManager.saveShopkeeper({
            ...sk,
            current_balance: (sk.current_balance || 0) + balanceChange,
            updated_at: new Date().toISOString(),
          })
        }
        // Save payment history locally
        await syncManager.savePaymentHistory({
          id: crypto.randomUUID(),
          shopkeeper_id: shopkeeperId,
          amount,
          type: entryType,
          description: entryNotes || `Manual ${entryType === "credit_given" ? "credit" : "payment"}`,
          created_at: new Date().toISOString(),
        })
      }
      toast({ title: "Saved Offline", description: "Entry saved locally. Will sync when online." })
      setEntryShopkeeper(null)
      setEntryAmount("")
      setEntryNotes("")
      await loadShopkeepers()
    }
  }

  const handlePayment = async (shopkeeperId: string) => {
    const amount = parseFloat(paymentAmount)
    if (!amount || amount <= 0) return

    try {
      const savedId = await convex.mutation(api.mutations.shopkeepers.addPaymentEntry, {
        shopkeeperId: shopkeeperId as any,
        amount,
        type: "payment_received",
        notes: "Payment received",
      })

      // Update local storage so UI instantly updates
      const shopkeeper = shopkeepers.find(s => s.id === shopkeeperId)
      if (shopkeeper) {
        const sks = await syncManager.getShopkeepers()
        const skToUpdate = sks.find((s: any) => s.id === shopkeeperId)
        if (skToUpdate) {
          await syncManager.saveShopkeeper({
            ...skToUpdate,
            current_balance: (skToUpdate.current_balance || 0) - amount,
            updated_at: new Date().toISOString(),
          })
        }
        await syncManager.savePaymentHistory({
          id: savedId || crypto.randomUUID(),
          shopkeeper_id: shopkeeperId,
          amount,
          type: "payment_received",
          description: "Payment received",
          created_at: new Date().toISOString(),
        })
      }

      toast({
        title: "Payment Received",
        description: `PKR ${amount} received from ${shopkeeper?.name || ""}`,
      })

      setPaymentAmount("")
      setPayingShopkeeper(null)
      await loadShopkeepers()
    } catch (error) {
      console.error("[v0] Failed to process payment:", error)
      toast({ title: "Error", description: "Payment failed. Please try again.", variant: "destructive" })
    }
  }

  const handleSelectShopkeeper = (shopkeeperId: string) => {
    setSelectedShopkeepers((prev) =>
      prev.includes(shopkeeperId) ? prev.filter((id) => id !== shopkeeperId) : [...prev, shopkeeperId],
    )
    setDeleteConfirmStep(0)
  }

  const handleSelectAll = () => {
    if (selectedShopkeepers.length === filteredShopkeepers.length) {
      setSelectedShopkeepers([])
    } else {
      setSelectedShopkeepers(filteredShopkeepers.map((s) => s.id))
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
      for (const id of selectedShopkeepers) {
        await syncManager.deleteShopkeeper(id)
        count++
      }

      setShopkeepers(prev => prev.filter(s => !selectedShopkeepers.includes(s.id)))

      toast({
        title: "Customers Deleted",
        description: `${count} customer${count === 1 ? ' has' : 's have'} been moved to the trashbin.`,
      })
      setSelectedShopkeepers([])
      setDeleteConfirmStep(0)
    } catch (error) {
      console.error("[v0] Failed to delete shopkeepers:", error)
      toast({
        title: "Error",
        description: "Failed to delete customers. Please try again.",
        variant: "destructive",
      })
      setDeleteConfirmStep(0)
    }
  }

  const sendWhatsAppReminder = (shopkeeper: Shopkeeper) => {
    const phone = shopkeeper.phone.replace(/\D/g, "")
    const message = `Assalam o Alaikum ${shopkeeper.name},\n\nYeh aapka pending balance ki yaaddehani hai:\n\n💰 Pending Amount: ${formatCurrency(shopkeeper.balance)}\n\nBraah-e-karam jald az jald apna balance clear karein.\n\nShukriya,\nHZ Shop`
    const whatsappUrl = `https://wa.me/${phone.startsWith("92") ? phone : "92" + phone}?text=${encodeURIComponent(message)}`
    window.open(whatsappUrl, "_blank")
  }

  const filteredShopkeepers = shopkeepers.filter(sk =>
    sk.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    sk.phone.includes(searchTerm)
  )

  const totalOwed = shopkeepers.reduce((sum, sk) => sum + Math.max(0, sk.balance), 0)

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="flex justify-center items-center h-64">
          <div className="text-center">
            <div className="animate-spin rounded-full h-10 w-10 border-3 border-blue-200 border-t-blue-600 mx-auto mb-4"></div>
            <p className="text-muted-foreground">Loading khata...</p>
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
            <h1 className="text-xl sm:text-2xl font-bold truncate">Khata Book</h1>
            <p className="text-xs sm:text-sm text-muted-foreground truncate">Manage customers, loans & payments</p>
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
          <Button size="sm" onClick={() => setShowAddModal(true)} className="bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white shadow-md shadow-blue-500/25">
            <Plus className="h-4 w-4 mr-2" />
            Add Customer
          </Button>
        </div>
      </div>

      {/* Summary */}
      <div className={`${showStatsMobile ? "grid" : "hidden sm:grid"} grid-cols-1 sm:grid-cols-3 gap-2 sm:gap-4`}>
        <Card className="bg-gradient-to-br from-red-500 to-red-600 border-0 text-white shadow-lg shadow-red-500/20 col-span-2 sm:col-span-1 overflow-hidden">
          <CardContent className="p-3 sm:pt-6">
            <div className="text-lg sm:text-2xl font-bold truncate">{formatCurrency(totalOwed)}</div>
            <p className="text-[10px] sm:text-xs text-red-100 truncate">Total Pending (Udhaar)</p>
          </CardContent>
        </Card>
        <Card className="bg-gradient-to-br from-blue-500 to-blue-600 border-0 text-white shadow-lg shadow-blue-500/20 overflow-hidden">
          <CardContent className="p-3 sm:pt-6">
            <div className="text-lg sm:text-2xl font-bold truncate">{shopkeepers.length}</div>
            <p className="text-[10px] sm:text-xs text-blue-100 truncate">Customers</p>
          </CardContent>
        </Card>
        <Card className="bg-gradient-to-br from-emerald-500 to-emerald-600 border-0 text-white shadow-lg shadow-emerald-500/20 overflow-hidden">
          <CardContent className="p-3 sm:pt-6">
            <div className="text-lg sm:text-2xl font-bold truncate">{shopkeepers.filter(s => s.balance === 0).length}</div>
            <p className="text-[10px] sm:text-xs text-emerald-100 truncate">Clear Accounts</p>
          </CardContent>
        </Card>
      </div>

      {/* Search */}
      <Card className={`${showSearchMobile ? "block" : "hidden sm:block"} overflow-hidden`}>
        <CardContent className="p-3 sm:pt-6">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search by name or phone..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-9 h-9 sm:h-10 text-sm"
            />
          </div>
        </CardContent>
      </Card>

      {/* Bulk Actions */}
      {selectedShopkeepers.length > 0 && (
        <Card className="overflow-hidden">
          <CardContent className="p-3 sm:pt-6">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <Checkbox checked={selectedShopkeepers.length === filteredShopkeepers.length} onCheckedChange={handleSelectAll} />
                <span className="text-xs sm:text-sm font-medium">{selectedShopkeepers.length} customer{selectedShopkeepers.length === 1 ? '' : 's'} selected</span>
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
                <Button variant="ghost" size="sm" onClick={() => { setSelectedShopkeepers([]); setDeleteConfirmStep(0) }} className="px-2">
                  <X className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Shopkeeper Cards */}
      {filteredShopkeepers.length === 0 ? (
        <Card>
          <CardContent className="p-6">
            <div className="text-center py-12">
              <div className="w-16 h-16 bg-blue-100 dark:bg-blue-900/30 rounded-full flex items-center justify-center mx-auto mb-4">
                <Plus className="h-8 w-8 text-blue-500" />
              </div>
              <p className="text-lg font-medium">No customers yet</p>
              <p className="text-sm text-muted-foreground mt-1">Add your first customer to start tracking payments</p>
              <Button onClick={() => setShowAddModal(true)} className="mt-4">Add Customer</Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4 overflow-hidden">
          {filteredShopkeepers.map((shopkeeper) => {
            const initials = shopkeeper.name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase()
            const colorIndex = Math.abs(shopkeeper.name.charCodeAt(0)) % 4
            const avatarColors = [
              'from-blue-500 to-indigo-600',
              'from-emerald-500 to-teal-600',
              'from-orange-500 to-amber-600',
              'from-purple-500 to-violet-600',
            ]
            return (
              <Card key={shopkeeper.id} className="hover:shadow-lg hover:shadow-blue-500/5 transition-all duration-300 border-blue-50 dark:border-slate-800 overflow-hidden">
                <CardContent className="p-3 sm:p-5">
                  <div className="space-y-3 sm:space-y-4">
                    {/* Header */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 sm:gap-3 flex-1 min-w-0">
                        <Checkbox
                          checked={selectedShopkeepers.includes(shopkeeper.id)}
                          onCheckedChange={() => handleSelectShopkeeper(shopkeeper.id)}
                          className="shrink-0"
                        />
                        <div className={`w-10 h-10 sm:w-12 sm:h-12 bg-gradient-to-br ${avatarColors[colorIndex]} rounded-full flex items-center justify-center shadow-sm shrink-0`}>
                          <span className="text-white font-bold text-xs sm:text-sm">{initials}</span>
                        </div>
                        <div className="min-w-0 flex-1">
                          <h3 className="font-semibold text-sm sm:text-base truncate">{shopkeeper.name}</h3>
                          <div className="flex items-center gap-1.5 text-xs sm:text-sm text-muted-foreground truncate">
                            <Phone className="h-3 w-3 sm:h-3.5 sm:w-3.5 shrink-0" />
                            <span className="truncate">{shopkeeper.phone || "No phone"}</span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Balance */}
                    <div className="p-2 sm:p-3 rounded-xl bg-gradient-to-r from-slate-50 to-slate-100 dark:from-slate-900 dark:to-slate-800 border">
                      <div className="flex justify-between items-center gap-2">
                        <span className="text-xs sm:text-sm text-muted-foreground font-medium shrink-0">Balance:</span>
                        <span className={`text-sm sm:text-lg font-bold truncate ${shopkeeper.balance > 0 ? "text-red-600" : shopkeeper.balance < 0 ? "text-blue-600" : "text-emerald-600"}`}>
                          {formatCurrency(Math.abs(shopkeeper.balance))}
                          {shopkeeper.balance > 0 && <span className="text-xs ml-1 font-normal">(Due)</span>}
                          {shopkeeper.balance < 0 && <span className="text-xs ml-1 font-normal">(Advance)</span>}
                        </span>
                      </div>
                    </div>

                    {/* Action Buttons: You Gave / You Received / Remind / Ledger */}
                    <div className="grid grid-cols-4 gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        className="text-red-600 border-red-200 hover:bg-red-50 dark:border-red-800 dark:hover:bg-red-900/20 flex flex-col h-auto py-2 px-1"
                        onClick={() => { setEntryShopkeeper(shopkeeper.id); setEntryType("credit_given") }}
                      >
                        <ArrowUpRight className="h-4 w-4 mb-0.5" />
                        <span className="text-[9px] sm:text-[10px]">You Gave</span>
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        className="text-emerald-600 border-emerald-200 hover:bg-emerald-50 dark:border-emerald-800 dark:hover:bg-emerald-900/20 flex flex-col h-auto py-2 px-1"
                        onClick={() => { setEntryShopkeeper(shopkeeper.id); setEntryType("payment_received") }}
                      >
                        <ArrowDownLeft className="h-4 w-4 mb-0.5" />
                        <span className="text-[9px] sm:text-[10px]">You Got</span>
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        className="text-blue-600 border-blue-200 hover:bg-blue-50 dark:border-blue-800 dark:hover:bg-blue-900/20 flex flex-col h-auto py-2 px-1"
                        onClick={() => setLedgerShopkeeper(shopkeeper)}
                      >
                        <FileText className="h-4 w-4 mb-0.5" />
                        <span className="text-[9px] sm:text-[10px]">Ledger</span>
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        className="text-green-600 border-green-200 hover:bg-green-50 dark:border-green-800 dark:hover:bg-green-900/20 flex flex-col h-auto py-2 px-1"
                        onClick={() => sendWhatsAppReminder(shopkeeper)}
                        disabled={!shopkeeper.phone || shopkeeper.balance === 0}
                      >
                        <MessageCircle className="h-4 w-4 mb-0.5" />
                        <span className="text-[9px] sm:text-[10px]">Remind</span>
                      </Button>
                    </div>

                    {/* You Gave / You Received Entry Form */}
                    {entryShopkeeper === shopkeeper.id && (
                      <div className="p-3 rounded-xl border-2 border-dashed space-y-3" style={{ borderColor: entryType === "credit_given" ? "#ef4444" : "#10b981" }}>
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-semibold" style={{ color: entryType === "credit_given" ? "#ef4444" : "#10b981" }}>
                            {entryType === "credit_given" ? "🔴 You Gave (Udhaar)" : "🟢 You Received (Payment)"}
                          </span>
                          <Button variant="ghost" size="sm" onClick={() => setEntryShopkeeper(null)}>
                            <X className="h-4 w-4" />
                          </Button>
                        </div>
                        <Input
                          type="number"
                          placeholder="Enter amount"
                          value={entryAmount}
                          onChange={(e) => setEntryAmount(e.target.value)}
                          className="text-lg font-bold"
                          min="1"
                        />
                        <Input
                          placeholder="Add a note (optional)"
                          value={entryNotes}
                          onChange={(e) => setEntryNotes(e.target.value)}
                        />
                        <Button
                          className="w-full"
                          style={{ backgroundColor: entryType === "credit_given" ? "#ef4444" : "#10b981" }}
                          onClick={() => handleAddEntry(shopkeeper.id)}
                          disabled={!entryAmount || parseFloat(entryAmount) <= 0}
                        >
                          {entryType === "credit_given" ? "Record: You Gave" : "Record: You Received"}
                        </Button>
                      </div>
                    )}

                    {/* Pending Receipts */}
                    {shopkeeper.pendingReceipts.length > 0 && (
                      <div className="space-y-1">
                        <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Pending Receipts</p>
                        {shopkeeper.pendingReceipts.slice(0, 3).map((receipt, idx) => (
                          <div key={idx} className="flex justify-between text-xs p-2 bg-amber-50 dark:bg-amber-900/10 rounded-lg border border-amber-100 dark:border-amber-800/30">
                            <span className="text-amber-800 dark:text-amber-300">{receipt.receiptNumber}</span>
                            <span className="font-semibold text-amber-700 dark:text-amber-400">{formatCurrency(receipt.pendingAmount)}</span>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Transaction History Toggle */}
                    {shopkeeper.paymentHistory.length > 0 && (
                      <div>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="w-full text-xs text-muted-foreground"
                          onClick={() => setExpandedHistory(expandedHistory === shopkeeper.id ? null : shopkeeper.id)}
                        >
                          <History className="h-3.5 w-3.5 mr-1" />
                          Transaction History ({shopkeeper.paymentHistory.length})
                          {expandedHistory === shopkeeper.id ? <ChevronUp className="h-3.5 w-3.5 ml-1" /> : <ChevronDown className="h-3.5 w-3.5 ml-1" />}
                        </Button>

                        {expandedHistory === shopkeeper.id && (
                          <div className="mt-2 space-y-1 max-h-40 overflow-y-auto">
                            {shopkeeper.paymentHistory.map((entry) => (
                              <div key={entry.id} className={`flex justify-between items-start text-xs p-2 rounded-lg border ${entry.type === "credit_given"
                                ? "bg-red-50 dark:bg-red-900/10 border-red-100 dark:border-red-800/30"
                                : "bg-emerald-50 dark:bg-emerald-900/10 border-emerald-100 dark:border-emerald-800/30"
                                }`}>
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <span className={`font-medium ${entry.type === "credit_given" ? "text-red-700 dark:text-red-400" : "text-emerald-700 dark:text-emerald-400"}`}>
                                      {entry.type === "credit_given" ? "You Gave" : "You Received"}
                                    </span>
                                    {entry.receiptNumber && (
                                      <span className="bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 px-1.5 py-0.5 rounded text-[10px] font-mono">
                                        {entry.receiptNumber}
                                      </span>
                                    )}
                                  </div>
                                  {entry.notes && <p className="text-muted-foreground mt-0.5 truncate">{entry.notes}</p>}
                                </div>
                                <div className="text-right flex-shrink-0 ml-2">
                                  <span className={`font-bold ${entry.type === "credit_given" ? "text-red-600" : "text-emerald-600"}`}>
                                    {entry.type === "credit_given" ? "+" : "-"}{formatCurrency(entry.amount)}
                                  </span>
                                  <p className="text-muted-foreground">{new Date(entry.createdAt).toLocaleDateString()}</p>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}

      {/* Add Shopkeeper Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/50 z-[60] flex items-center justify-center p-4">
          <Card className="w-full max-w-md">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-lg">Add New Customer</CardTitle>
              <Button variant="ghost" size="sm" onClick={() => setShowAddModal(false)}>
                <X className="h-4 w-4" />
              </Button>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label>Customer Name *</Label>
                <Input
                  placeholder="Enter name"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  autoFocus
                />
              </div>
              <div className="space-y-2">
                <Label>Phone Number</Label>
                <Input
                  placeholder="e.g., 0300-1234567"
                  value={newPhone}
                  onChange={(e) => handleNewPhoneChange(e.target.value)}
                  maxLength={12}
                  inputMode="numeric"
                />
                {newPhoneError && (
                  <p className="text-xs text-red-500">{newPhoneError}</p>
                )}
              </div>
              <div className="space-y-2">
                <Label>Location / Address</Label>
                <Input
                  placeholder="e.g. Lahore, Anarkali Bazaar"
                  value={newLocation}
                  onChange={(e) => setNewLocation(e.target.value)}
                />
              </div>
              {addCustomerWarning && (
                <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-900/10 border border-amber-200 dark:border-amber-800">
                  <p className="text-sm text-amber-800 dark:text-amber-300 font-medium">{addCustomerWarning}</p>
                </div>
              )}
              <div className="flex gap-2">
                <Button variant="outline" className="flex-1" onClick={() => setShowAddModal(false)}>Cancel</Button>
                <Button
                  className="flex-1 bg-gradient-to-r from-blue-600 to-indigo-600"
                  onClick={handleAddShopkeeper}
                  disabled={!newName.trim() || !!addCustomerWarning || !!newPhoneError}
                >
                  Add Customer
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Mobile Floating Action Button */}
      <div className="fixed inset-0 mx-auto w-full max-w-[480px] pointer-events-none z-50">
        <div className="absolute bottom-20 right-4 pointer-events-auto">
          <Button size="icon" onClick={() => setShowAddModal(true)} className="h-14 w-14 rounded-full bg-gradient-to-r from-blue-600 to-indigo-600 shadow-xl shadow-blue-500/40 text-white">
            <Plus className="h-6 w-6" />
          </Button>
        </div>
      </div>
      {ledgerShopkeeper && (
        <CustomerLedgerModal 
          shopkeeper={ledgerShopkeeper} 
          onClose={() => setLedgerShopkeeper(null)} 
        />
      )}
    </div>
  )
}
