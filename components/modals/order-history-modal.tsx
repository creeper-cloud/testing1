"use client"

import { useSecureQuery } from "@/lib/auth/convex-auth"
import { api } from "@convex/_generated/api"
import { X, ShoppingBag, Receipt, Clock, CheckCircle, Package, ChevronDown, ChevronUp } from "lucide-react"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { useSettings } from "@/components/settings-provider"

interface OrderHistoryModalProps {
  userId: string
  customerPhone: string
  customerName: string
  onClose: () => void
}

function CheckoutCard({ checkout }: { checkout: any }) {
  const { formatCurrency } = useSettings()
  const [expanded, setExpanded] = useState(false)
  let payload: any = null
  try {
    payload = JSON.parse(decodeURIComponent(atob(checkout.payload)))
  } catch {
    payload = null
  }

  const items: any[] = payload?.i || []
  const total = items.reduce((sum: number, i: any) => sum + (i.pr || 0) * (i.q || 1), 0)

  return (
    <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
      <div
        className="flex items-center justify-between p-4 cursor-pointer hover:bg-slate-50 transition-colors"
        onClick={() => setExpanded(!expanded)}
      >
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-orange-50 rounded-lg flex items-center justify-center">
            <ShoppingBag className="h-5 w-5 text-orange-600" />
          </div>
          <div>
            <p className="font-semibold text-slate-800 text-sm">
              {items.length} item{items.length !== 1 ? "s" : ""} &bull; {formatCurrency(total)}
            </p>
            <p className="text-xs text-slate-400">{new Date(checkout.createdAt).toLocaleDateString("en-PK", { dateStyle: "medium" })}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="text-[10px] border-orange-200 text-orange-600 bg-orange-50">
            Cart Link
          </Badge>
          {expanded ? <ChevronUp className="h-4 w-4 text-slate-400" /> : <ChevronDown className="h-4 w-4 text-slate-400" />}
        </div>
      </div>
      {expanded && (
        <div className="border-t border-slate-100 px-4 pb-4 pt-3 space-y-2 bg-slate-50/50">
          {items.map((item: any, idx: number) => (
            <div key={idx} className="flex justify-between text-sm text-slate-700">
              <span className="truncate pr-4">{item.nm} × {item.q}</span>
              <span className="font-medium shrink-0">{formatCurrency(((item.pr || 0) * (item.q || 1)))}</span>
            </div>
          ))}
          <div className="border-t pt-2 mt-2 flex justify-between font-semibold text-sm text-slate-800">
            <span>Total</span>
            <span>{formatCurrency(total)}</span>
          </div>
          <div className="pt-1">
            <p className="text-[10px] text-slate-400">Link: /checkout/{checkout.shortId}</p>
          </div>
        </div>
      )}
    </div>
  )
}

function ReceiptCard({ receipt }: { receipt: any }) {
  const { formatCurrency } = useSettings()
  const [expanded, setExpanded] = useState(false)
  const items = receipt.items || []
  const statusColor: Record<string, string> = {
    completed: "bg-green-50 text-green-700 border-green-200",
    partial: "bg-yellow-50 text-yellow-700 border-yellow-200",
    pending: "bg-blue-50 text-blue-700 border-blue-200",
    cancelled: "bg-red-50 text-red-700 border-red-200",
  }

  return (
    <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
      <div
        className="flex items-center justify-between p-4 cursor-pointer hover:bg-slate-50 transition-colors"
        onClick={() => setExpanded(!expanded)}
      >
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-blue-50 rounded-lg flex items-center justify-center">
            <Receipt className="h-5 w-5 text-blue-600" />
          </div>
          <div>
            <p className="font-semibold text-slate-800 text-sm">
              {receipt.receiptNumber || "Order"} &bull; {formatCurrency((receipt.total || 0))}
            </p>
            <p className="text-xs text-slate-400">{new Date(receipt.createdAt).toLocaleDateString("en-PK", { dateStyle: "medium" })}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="outline" className={`text-[10px] border ${statusColor[receipt.status] || "bg-slate-50 text-slate-600"}`}>
            {receipt.status || "unknown"}
          </Badge>
          {expanded ? <ChevronUp className="h-4 w-4 text-slate-400" /> : <ChevronDown className="h-4 w-4 text-slate-400" />}
        </div>
      </div>
      {expanded && (
        <div className="border-t border-slate-100 px-4 pb-4 pt-3 space-y-2 bg-slate-50/50">
          {items.map((item: any, idx: number) => (
            <div key={idx} className="flex justify-between text-sm text-slate-700">
              <span className="truncate pr-4">{item.productName} × {item.quantity}</span>
              <span className="font-medium shrink-0">{formatCurrency(((item.unitPrice || 0) * (item.quantity || 1)))}</span>
            </div>
          ))}
          <div className="border-t pt-2 mt-2 space-y-1 text-sm">
            {(receipt.discount || 0) > 0 && (
              <div className="flex justify-between text-slate-500">
                <span>Discount</span>
                <span>-{formatCurrency((receipt.discount || 0))}</span>
              </div>
            )}
            <div className="flex justify-between font-semibold text-slate-800">
              <span>Total</span>
              <span>{formatCurrency((receipt.total || 0))}</span>
            </div>
            {(receipt.amountReceived || 0) > 0 && (
              <div className="flex justify-between text-green-600 font-medium">
                <span>Paid</span>
                <span>{formatCurrency((receipt.amountReceived || 0))}</span>
              </div>
            )}
            {(receipt.pendingAmount || 0) > 0 && (
              <div className="flex justify-between text-orange-600 font-medium">
                <span>Pending</span>
                <span>{formatCurrency((receipt.pendingAmount || 0))}</span>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

export function OrderHistoryModal({ userId, customerPhone, customerName, onClose }: OrderHistoryModalProps) {
  const { formatCurrency } = useSettings();

  const [activeTab, setActiveTab] = useState<"carts" | "receipts">("carts")

  // BUG-1/BUG-5 fix: Pass both userId and customerPhone for fallback lookup
  const checkouts = useSecureQuery(
    api.queries.checkout.getCheckoutsByUser,
    { userId: userId || undefined, customerPhone: customerPhone || undefined }
  )
  const receipts = useSecureQuery(
    api.queries.receipts.getReceiptsByCustomerPhone,
    customerPhone ? { phone: customerPhone } : "skip"
  )

  return (
    <div className="fixed inset-0 z-[60] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white w-full max-w-lg max-h-[90vh] flex flex-col rounded-2xl shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-slate-100">
          <div>
            <h2 className="text-lg font-bold text-slate-800">Order History</h2>
            <p className="text-sm text-slate-400">{customerName}</p>
          </div>
          <Button variant="ghost" size="icon" className="rounded-full" onClick={onClose}>
            <X className="h-5 w-5" />
          </Button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-slate-100">
          <button
            className={`flex-1 py-3 text-sm font-medium transition-colors flex items-center justify-center gap-2 ${
              activeTab === "carts"
                ? "border-b-2 border-orange-500 text-orange-600"
                : "text-slate-500 hover:text-slate-700"
            }`}
            onClick={() => setActiveTab("carts")}
          >
            <ShoppingBag className="h-4 w-4" />
            Cart Links
            {checkouts && checkouts.length > 0 && (
              <span className="bg-orange-100 text-orange-600 rounded-full text-xs px-1.5 font-bold">{checkouts.length}</span>
            )}
          </button>
          <button
            className={`flex-1 py-3 text-sm font-medium transition-colors flex items-center justify-center gap-2 ${
              activeTab === "receipts"
                ? "border-b-2 border-blue-500 text-blue-600"
                : "text-slate-500 hover:text-slate-700"
            }`}
            onClick={() => setActiveTab("receipts")}
          >
            <Receipt className="h-4 w-4" />
            Receipts
            {receipts && receipts.length > 0 && (
              <span className="bg-blue-100 text-blue-600 rounded-full text-xs px-1.5 font-bold">{receipts.length}</span>
            )}
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {activeTab === "carts" && (
            <>
              {checkouts === undefined && (
                <div className="flex justify-center py-12">
                  <div className="animate-spin rounded-full h-8 w-8 border-4 border-orange-500 border-t-transparent" />
                </div>
              )}
              {checkouts && checkouts.length === 0 && (
                <div className="text-center py-12 text-slate-400">
                  <ShoppingBag className="h-12 w-12 mx-auto mb-3 opacity-30" />
                  <p className="font-medium">No cart links yet</p>
                  <p className="text-sm mt-1">Your WhatsApp checkout links will appear here</p>
                </div>
              )}
              {checkouts && checkouts.map((c: any) => <CheckoutCard key={c._id} checkout={c} />)}
            </>
          )}
          {activeTab === "receipts" && (
            <>
              {receipts === undefined && (
                <div className="flex justify-center py-12">
                  <div className="animate-spin rounded-full h-8 w-8 border-4 border-blue-500 border-t-transparent" />
                </div>
              )}
              {receipts && receipts.length === 0 && (
                <div className="text-center py-12 text-slate-400">
                  <Receipt className="h-12 w-12 mx-auto mb-3 opacity-30" />
                  <p className="font-medium">No receipts yet</p>
                  <p className="text-sm mt-1">When the shop owner processes your order, your receipt will appear here</p>
                </div>
              )}
              {receipts && receipts.map((r: any) => <ReceiptCard key={r._id} receipt={r} />)}
            </>
          )}
        </div>
      </div>
    </div>
  )
}
