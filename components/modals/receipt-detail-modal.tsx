"use client"

import { useEffect, useState } from "react"

import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { X, Download, Search, Printer, Trash2 } from "lucide-react"
import { useToast } from "@/hooks/use-toast"
import { ReceiptImageGenerator } from "@/lib/receipt-image-generator"
import { useSettings } from "@/components/settings-provider"
import { syncManager } from "@/lib/sync-manager"

interface ReceiptItem {
  productId?: string
  productName: string
  quantity: number
  price: number
  total: number
}

interface ReturnItem {
  productId: string
  productName: string
  quantity: number
  amount: number
  originalPrice: number
}

interface Receipt {
  id: string
  receiptNumber?: string
  customerName: string
  customerPhone: string
  amount: number
  receivedAmount?: number
  changeAmount?: number
  pendingAmount?: number
  balance?: number
  items: ReceiptItem[]
  returnItems?: ReturnItem[]
  subtotal: number
  discount: number
  returnTotal?: number
  tax: number
  total: number
  paymentMethod: string
  date: string
  status: string
  notes: string
  extraPayment?: number
  shopkeeperBalance?: number
}

interface ReceiptDetailModalProps {
  receipt: Receipt
  onClose: () => void
}

export function ReceiptDetailModal({ receipt, onClose }: ReceiptDetailModalProps) {
  const { formatCurrency } = useSettings();

  const { toast } = useToast()
  const displayId = receipt.receiptNumber || receipt.id
  const [fetchedBalance, setFetchedBalance] = useState<number>(receipt.shopkeeperBalance || 0)

  useEffect(() => {
    // Lock background scroll when modal is open
    document.body.style.overflow = "hidden"

    // Fetch shopkeeper's actual current balance
    const fetchBalance = async () => {
      try {
        const shopkeepers = await syncManager.getShopkeepers()
        const shopkeeper = shopkeepers.find(
          (s: any) => s.name === receipt.customerName && s.contact === receipt.customerPhone
        )
        if (shopkeeper) {
          setFetchedBalance(shopkeeper.current_balance || 0)
        }
      } catch (err) {
        console.error("Failed to fetch shopkeeper balance:", err)
      }
    }
    fetchBalance()

    return () => {
      document.body.style.overflow = "unset"
    }
  }, [receipt.customerName, receipt.customerPhone])

  const handleDownload = async () => {
    try {
      await ReceiptImageGenerator.generateReceiptImage(receipt)
      toast({
        title: "Receipt Downloaded",
        description: `Receipt ${displayId} has been downloaded as an image.`,
      })
    } catch (error) {
      console.error("Download failed:", error)
      toast({
        title: "Download Failed",
        description: "Failed to download receipt. Please try again.",
        variant: "destructive",
      })
    }
  }

  const handleShare = async () => {
    try {
      const imageBlob = await ReceiptImageGenerator.generateReceiptImageBlob(receipt)

      if (
        navigator.share &&
        navigator.canShare &&
        navigator.canShare({ files: [new File([imageBlob], "receipt.png", { type: "image/png" })] })
      ) {
        const file = new File([imageBlob], `HZ-Shop-Receipt-${displayId}.png`, { type: "image/png" })
        await navigator.share({
          title: `HZ Shop Receipt #${displayId}`,
          text: `Receipt from HZ Shop for ${receipt.customerName}`,
          files: [file],
        })
        toast({
          title: "Receipt Shared",
          description: "Receipt image has been shared successfully.",
        })
      } else {
        const shareText = generateReceiptText(receipt)
        const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(shareText)}`

        const url = URL.createObjectURL(imageBlob)
        const link = document.createElement("a")
        link.href = url
        link.download = `HZ-Shop-Receipt-${displayId}.png`
        document.body.appendChild(link)
        link.click()
        document.body.removeChild(link)
        URL.revokeObjectURL(url)

        window.open(whatsappUrl, "_blank")

        toast({
          title: "Receipt Ready to Share",
          description: "Receipt image downloaded and WhatsApp opened. You can now attach the image to your WhatsApp message.",
        })
      }
    } catch (error) {
      console.error("Share failed:", error)
      const shareText = generateReceiptText(receipt)

      if (navigator.share) {
        try {
          await navigator.share({
            title: `HZ Shop Receipt #${displayId}`,
            text: shareText,
          })
          toast({
            title: "Receipt Shared",
            description: "Receipt has been shared successfully.",
          })
        } catch (shareError) {
          await navigator.clipboard.writeText(shareText)
          toast({
            title: "Receipt Copied",
            description: "Receipt details copied to clipboard for sharing.",
          })
        }
      } else {
        await navigator.clipboard.writeText(shareText)
        toast({
          title: "Receipt Copied",
          description: "Receipt details copied to clipboard for sharing.",
        })
      }
    }
  }


  const generateReceiptText = (receipt: Receipt) => {
    return `
HZ SHOP RECEIPT
===============

Receipt #: ${displayId}
Date: ${new Date(receipt.date).toLocaleString()}
Customer: ${receipt.customerName}
Phone: ${receipt.customerPhone}

ITEMS:
------
${receipt.items
  .map(
    (item) =>
      `${item.productName} x${item.quantity} @ ${formatCurrency(item.price)} = ${formatCurrency(item.total)}`,
  )
  .join("\n")}

${
  receipt.returnItems && receipt.returnItems.length > 0
    ? `
RETURNS:
--------
${receipt.returnItems
  .map(
    (item) =>
      `${item.productName} x${item.quantity} @ ${formatCurrency((item.amount / item.quantity))} = -${formatCurrency(item.amount)}`,
  )
  .join("\n")}
`
    : ""
}

SUMMARY:
--------
Subtotal: ${formatCurrency((receipt.subtotal || 0))}
${(receipt.discount || 0) > 0 ? `Discount: -${formatCurrency((receipt.discount || 0))}\n` : ""}${receipt.returnTotal && receipt.returnTotal > 0 ? `Returns: -${formatCurrency(receipt.returnTotal)}\n` : ""}Total: ${formatCurrency((receipt.total || 0))}
${receipt.receivedAmount ? `Received: ${formatCurrency(receipt.receivedAmount)}\n` : ""}${receipt.changeAmount && receipt.changeAmount > 0 ? `Change: ${formatCurrency(receipt.changeAmount)}\n` : ""}
${receipt.notes ? `\nNotes: ${receipt.notes}\n` : ""}
===============
Thank you for your business!
HZ Shop - Your trusted retail partner
    `.trim()
  }

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 z-[60]">
      <Card className="w-full max-h-[95vh] sm:max-h-[90vh] min-h-0 overflow-hidden flex flex-col rounded-t-2xl sm:rounded-2xl border-none shadow-2xl bg-white dark:bg-slate-950">
        
        {/* Modal Header */}
        <div className="flex items-center justify-between p-4 sm:p-6 pb-4 border-b bg-muted/30">
          <div>
            <div className="flex items-center gap-2">
              <CardTitle className="text-xl">Receipt</CardTitle>
              <Badge variant="outline" className="font-mono text-xs text-blue-600 bg-blue-50 dark:bg-blue-900/30 dark:border-blue-800">
                #{displayId}
              </Badge>
            </div>
            <CardDescription className="mt-1">
              {new Date(receipt.date).toLocaleString(undefined, {
                weekday: 'short', month: 'short', day: 'numeric',
                hour: '2-digit', minute: '2-digit'
              })}
            </CardDescription>
          </div>
          <div className="flex items-center gap-1 sm:gap-2">
            <Button variant="ghost" size="icon" onClick={handleShare} title="Share" className="text-blue-600 hover:text-blue-700 hover:bg-blue-50">
              <Search className="h-5 w-5" />
            </Button>
            <Button variant="ghost" size="icon" onClick={handleDownload} title="Download" className="text-blue-600 hover:text-blue-700 hover:bg-blue-50">
              <Download className="h-5 w-5" />
            </Button>
            <Button variant="ghost" size="icon" onClick={onClose} className="rounded-full bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 ml-2">
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto min-h-0 overflow-x-hidden p-4 sm:p-6">
          
          {/* Main Visual Receipt Envelope Wrapper */}
          <div className="w-full max-w-xl mx-auto bg-white dark:bg-slate-900 border dark:border-slate-800 shadow-sm rounded-xl overflow-hidden mb-6">
            
            {/* Store branding top */}
            <div className="bg-gradient-to-br from-blue-600 to-indigo-700 p-6 text-center text-white">
              <h2 className="text-3xl font-bold tracking-tight mb-1">HZ Shop</h2>
              <p className="text-blue-100/90 text-sm font-medium uppercase tracking-wider">Sales Receipt</p>
            </div>

            {/* Receipt Body */}
            <div className="p-5 sm:p-6 space-y-6">
              
              {/* Customer Info Box */}
              <div className="bg-slate-50 dark:bg-slate-800/50 p-4 rounded-lg flex flex-col sm:flex-row justify-between gap-4">
                <div>
                  <p className="text-xs text-slate-500 font-semibold uppercase tracking-wider mb-1">Billed To</p>
                  <p className="font-semibold text-lg">{receipt.customerName || "Walk-in Customer"}</p>
                  {receipt.customerPhone && <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">{receipt.customerPhone}</p>}
                </div>
                <div className="sm:text-right">
                  <p className="text-xs text-slate-500 font-semibold uppercase tracking-wider mb-1">Status</p>
                  <Badge className={
                    receipt.status === 'paid' ? "bg-emerald-100 text-emerald-700 hover:bg-emerald-100" :
                    receipt.status === 'partial' ? "bg-amber-100 text-amber-700 hover:bg-amber-100" :
                    "bg-slate-100 text-slate-700 hover:bg-slate-100"
                  }>
                    {receipt.status.toUpperCase()}
                  </Badge>
                </div>
              </div>

              {/* Items Table */}
              <div>
                <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-500 mb-3 ml-1">Purchased Items</h3>
                <div className="rounded-xl border overflow-hidden">
                  <div className="bg-slate-50 dark:bg-slate-800/80 px-4 py-2 flex justify-between text-xs font-semibold text-slate-500 uppercase">
                    <span className="flex-1">Item</span>
                    <span className="w-16 text-right">Qty</span>
                    <span className="w-24 text-right">Price</span>
                  </div>
                  <div className="divide-y">
                    {receipt.items.map((item, index) => (
                      <div key={index} className="px-4 py-3 flex justify-between items-center bg-white dark:bg-slate-900">
                        <span className="flex-1 font-medium">{item.productName}</span>
                        <span className="w-16 text-right text-slate-600 text-sm">{item.quantity}</span>
                        <span className="w-24 text-right font-medium">{formatCurrency(item.total)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Returns Table */}
              {receipt.returnItems && receipt.returnItems.length > 0 && (
                <div>
                  <h3 className="text-sm font-semibold uppercase tracking-wide text-orange-600 mb-3 ml-1">Returned Items</h3>
                  <div className="rounded-xl border border-orange-200 overflow-hidden">
                    <div className="bg-orange-50 px-4 py-2 flex justify-between text-xs font-semibold text-orange-600 uppercase">
                      <span className="flex-1">Item</span>
                      <span className="w-16 text-right">Qty</span>
                      <span className="w-24 text-right">Deduction</span>
                    </div>
                    <div className="divide-y divide-orange-100">
                      {receipt.returnItems.map((item, index) => (
                        <div key={index} className="px-4 py-3 flex justify-between items-center bg-white dark:bg-slate-900 border-orange-100">
                          <span className="flex-1 font-medium text-orange-800">{item.productName}</span>
                          <span className="w-16 text-right text-orange-600 text-sm">{item.quantity}</span>
                          <span className="w-24 text-right font-medium text-orange-700">-{formatCurrency(item.amount)}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* Payment Math Section */}
              {(() => {
                const isPartialOrUdhaar = receipt.status === "partial" || receipt.paymentMethod === "udhaar" || receipt.paymentMethod === "partial"
                const isCompleted = !isPartialOrUdhaar
                const pendingAmt = receipt.pendingAmount || Math.max((receipt.total || 0) - (receipt.receivedAmount || 0), 0)
                const subtotal = receipt.subtotal || 0
                const discount = receipt.discount || 0
                const returnDeduction = receipt.returnTotal || 0
                const grandTotal = receipt.total || 0
                const cashReceived = receipt.receivedAmount || 0
                const extraPayment = receipt.extraPayment || 0
                const shopkeeperBalance = fetchedBalance
                const previousBalance = Math.max(0, shopkeeperBalance - pendingAmt)

                return (
                  <>
                    {/* Summary rows */}
                    <div className="pt-4 border-t-2 border-dashed">
                      <div className="space-y-2 text-sm">
                        <div className="flex justify-between items-center px-2">
                          <span className="text-slate-500">Subtotal</span>
                          <span className="font-medium">{formatCurrency(subtotal)}</span>
                        </div>
                        
                        {discount > 0 && (
                          <div className="flex justify-between items-center px-2 text-emerald-600">
                            <span>Discount</span>
                            <span className="font-medium">-{formatCurrency(discount)}</span>
                          </div>
                        )}

                        {returnDeduction > 0 && (
                          <div className="flex justify-between items-center px-2 text-orange-600">
                            <span>Returns Deduction</span>
                            <span className="font-medium">-{formatCurrency(returnDeduction)}</span>
                          </div>
                        )}

                        {/* Previous udhaar / advance */}
                        {previousBalance > 0 ? (
                          <div className="flex justify-between items-center px-2 text-red-600">
                            <span>Previous Udhaar (owed)</span>
                            <span className="font-medium">{formatCurrency(previousBalance)}</span>
                          </div>
                        ) : (
                          <div className="flex justify-between items-center px-2 text-slate-400">
                            <span>Previous Udhaar or Advance</span>
                            <span className="font-medium">0</span>
                          </div>
                        )}

                        <div className="flex justify-between items-center p-3 bg-slate-50 dark:bg-slate-800/80 rounded-lg mt-2 border">
                          <span className="font-bold text-base">Grand Total</span>
                          <span className="font-bold text-lg text-blue-700 dark:text-blue-400">{formatCurrency(grandTotal)}</span>
                        </div>
                      </div>
                    </div>

                    {/* Payment info */}
                    <div className="pt-4 border-t">
                      <div className="space-y-2 text-sm">
                        <div className="flex justify-between items-center px-2">
                          <span className="text-slate-500">💵 Cash Received</span>
                          <span className="font-bold">{formatCurrency(cashReceived)}</span>
                        </div>
                        <div className="flex justify-between items-center px-2">
                          <span className="text-slate-500">Payment Method</span>
                          <span className={`font-bold ${
                            isPartialOrUdhaar ? "text-red-600" :
                            receipt.paymentMethod === "advance" ? "text-blue-600" :
                            "text-emerald-600"
                          }`}>
                            {isPartialOrUdhaar ? "Udhaar (Khata)" :
                             receipt.paymentMethod === "advance" ? "Advance (Khata)" :
                             "Cash"}
                          </span>
                        </div>

                        {/* Udhaar box */}
                        {isPartialOrUdhaar && pendingAmt > 0 && (
                          <div className="flex justify-between items-center mt-2 p-3 bg-rose-50 dark:bg-rose-900/20 rounded-lg text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-800">
                            <span className="font-semibold">📋 Udhaar (Khata)</span>
                            <span className="font-bold text-lg">{formatCurrency(pendingAmt)}</span>
                          </div>
                        )}

                        {/* Fully covered by advance */}
                        {(receipt.pendingAmount || 0) === 0 && receipt.paymentMethod === "advance" && (
                          <div className="flex justify-between items-center mt-2 p-2 bg-emerald-50 rounded text-emerald-700 border border-emerald-100">
                            <span className="font-semibold">✅ Fully Covered by Advance</span>
                            <span className="font-bold">No Due</span>
                          </div>
                        )}

                        {/* Change due */}
                        {isCompleted && (receipt.changeAmount || 0) > 0 && (
                          <div className="flex justify-between items-center px-2">
                            <span className="text-slate-500">Change Due</span>
                            <span className="font-medium text-slate-600">{formatCurrency(receipt.changeAmount || 0)}</span>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* 📝 HOW THIS TRANSACTION WORKS - Clear explanation */}
                    <div className="mt-4 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-xl p-4">
                      <p className="text-sm font-bold text-blue-800 dark:text-blue-300 mb-3">📝 How This Transaction Works:</p>
                      <div className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
                        {isCompleted ? (
                          <>
                            <p>• Items Total: <span className="font-semibold">{formatCurrency(subtotal)}</span></p>
                            {discount > 0 && <p className="text-emerald-700 dark:text-emerald-400">• Discount Given: <span className="font-semibold">-{formatCurrency(discount)}</span></p>}
                            {returnDeduction > 0 && <p className="text-orange-700 dark:text-orange-400">• Returns Deducted: <span className="font-semibold">-{formatCurrency(returnDeduction)}</span></p>}
                            <p className="font-bold">• Amount to Pay: <span>{formatCurrency(grandTotal)}</span></p>
                            <p>• Customer Paid: <span className="font-semibold">{formatCurrency(cashReceived)} (Cash)</span></p>

                            {previousBalance > 0 && extraPayment > 0 && (
                              <>
                                <p className="text-red-600 dark:text-red-400">• Had Old Udhaar: <span className="font-semibold">{formatCurrency(previousBalance)}</span></p>
                                <p className="text-emerald-700 dark:text-emerald-400">• Extra Payment Applied to Old Udhaar: <span className="font-semibold">{formatCurrency(extraPayment)}</span></p>
                                <p className="text-red-700 dark:text-red-400 font-bold">• Remaining Udhaar After This Sale: {formatCurrency(Math.max(0, previousBalance - extraPayment))}</p>
                              </>
                            )}
                            {extraPayment > 0 && previousBalance <= 0 && (
                              <p className="text-blue-700 dark:text-blue-400">• Extra {formatCurrency(extraPayment)} saved as Advance (credit)</p>
                            )}
                            {previousBalance > 0 && extraPayment <= 0 && (
                              <p className="text-red-600 dark:text-red-400">• Still Has Old Udhaar: <span className="font-semibold">{formatCurrency(previousBalance)}</span></p>
                            )}
                            {(receipt.changeAmount || 0) > 0 && (
                              <p>• Change Returned: <span className="font-semibold">{formatCurrency(receipt.changeAmount || 0)}</span></p>
                            )}
                            <p className="text-emerald-700 dark:text-emerald-400 font-bold mt-2 pt-2 border-t border-blue-200 dark:border-blue-700">✅ This bill is fully paid.</p>
                          </>
                        ) : (
                          <>
                            <p>• Items Total: <span className="font-semibold">{formatCurrency(subtotal)}</span></p>
                            {discount > 0 && <p className="text-emerald-700 dark:text-emerald-400">• Discount Given: <span className="font-semibold">-{formatCurrency(discount)}</span></p>}
                            <p className="font-bold">• Amount to Pay: <span>{formatCurrency(grandTotal)}</span></p>

                            {cashReceived > 0 ? (
                              <>
                                <p>• Customer Paid Now: <span className="font-semibold">{formatCurrency(cashReceived)} (Cash)</span></p>
                                <p className="text-red-600 dark:text-red-400">• Could Not Pay: <span className="font-semibold">{formatCurrency(pendingAmt)}</span> → Added to Udhaar</p>
                              </>
                            ) : (
                              <p className="text-red-600 dark:text-red-400">• Customer Paid: {formatCurrency(0)} → Full amount added to Udhaar</p>
                            )}

                            {previousBalance > 0 ? (
                              <>
                                <p className="text-red-600 dark:text-red-400">• Had Old Udhaar: <span className="font-semibold">{formatCurrency(previousBalance)}</span></p>
                                <p className="text-red-600 dark:text-red-400">• + New Udhaar: <span className="font-semibold">{formatCurrency(pendingAmt)}</span></p>
                                <p className="text-red-800 dark:text-red-300 font-bold">• Total Udhaar Now: {formatCurrency(shopkeeperBalance)}</p>
                              </>
                            ) : (
                              <p className="text-red-800 dark:text-red-300 font-bold">• Total Udhaar Now: {formatCurrency(pendingAmt)}</p>
                            )}
                            <p className="text-amber-700 dark:text-amber-400 font-bold mt-2 pt-2 border-t border-blue-200 dark:border-blue-700">⚠️ This bill has unpaid balance (Udhaar).</p>
                          </>
                        )}
                      </div>
                    </div>
                  </>
                )
              })()}

              {/* Notes Sections */}
              {receipt.notes && (
                <div className="mt-6 pt-4 border-t">
                  <p className="text-xs text-slate-500 font-semibold uppercase tracking-wider mb-2">Transaction Notes</p>
                  <p className="text-sm bg-amber-50 dark:bg-amber-900/10 text-amber-900 dark:text-amber-200 p-3 rounded-lg border border-amber-100 dark:border-amber-900/30 italic">
                    &quot;{receipt.notes}&quot;
                  </p>
                </div>
              )}

            </div>
            
            {/* Stamp / Footer logic */}
            <div className="bg-slate-50 dark:bg-slate-900 p-4 text-center border-t text-xs text-slate-400 font-mono">
              <p>Generated by HZ Shop System • Valid Receipt</p>
            </div>
          </div>
          
        </div>

        {/* Modal Bottom Actions */}
        <div className="p-4 sm:p-6 bg-muted/20 border-t flex flex-wrap sm:flex-nowrap justify-between gap-3 items-center">
          <div className="flex-1 hidden sm:block"></div>
          <Button variant="outline" onClick={onClose} className="w-full sm:w-auto bg-white">
            Close
          </Button>
          <Button onClick={handleDownload} className="w-full sm:w-auto bg-blue-600 hover:bg-blue-700 text-white shadow-md">
            <Download className="h-4 w-4 mr-2" />
            Save Receipt Image
          </Button>
        </div>
      </Card>
    </div>
  )
}
