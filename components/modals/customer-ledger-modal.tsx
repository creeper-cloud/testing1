"use client"

import { useState, useMemo, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { X, ArrowUpRight, ArrowDownLeft, FileText, ChevronRight } from "lucide-react"
import { useSettings } from "@/components/settings-provider"
import { ReceiptDetailModal } from "./receipt-detail-modal"

interface LedgerEntry {
  id: string;
  date: Date;
  type: "receipt" | "payment_received" | "credit_given";
  description: string;
  debit: number; // Amount owed / Bill amount / Given
  credit: number; // Amount paid / Received
  balanceAfter: number;
  rawReceipt?: any;
}

interface CustomerLedgerModalProps {
  shopkeeper: any;
  onClose: () => void;
}

export function CustomerLedgerModal({ shopkeeper, onClose }: CustomerLedgerModalProps) {
  const { formatCurrency } = useSettings();
  const [selectedReceipt, setSelectedReceipt] = useState<any | null>(null);

  // Prevent background scrolling
  useEffect(() => {
    document.body.style.overflow = "hidden"
    return () => {
      document.body.style.overflow = "auto"
    }
  }, [])

  const ledgerEntries = useMemo(() => {
    let entries: LedgerEntry[] = [];

    // 1. Add Receipts
    if (shopkeeper.allReceipts) {
      shopkeeper.allReceipts.forEach((receipt: any) => {
        entries.push({
          id: `receipt-${receipt.id || receipt._id}`,
          date: new Date(receipt.date || receipt.createdAt || receipt._creationTime),
          type: "receipt",
          description: `Receipt ${receipt.receiptNumber || receipt.id.slice(-6)}`,
          debit: receipt.total || 0,
          credit: receipt.receivedAmount || receipt.amount_received || 0,
          balanceAfter: 0, // Computed later
          rawReceipt: receipt,
        });
      });
    }

    // 2. Add Manual Payments/Credits
    if (shopkeeper.paymentHistory) {
      shopkeeper.paymentHistory.forEach((payment: any) => {
        entries.push({
          id: `payment-${payment.id}`,
          date: new Date(payment.createdAt),
          type: payment.type,
          description: payment.notes || (payment.type === "credit_given" ? "Manual Udhaar Given" : "Manual Payment Received"),
          debit: payment.type === "credit_given" ? payment.amount : 0,
          credit: payment.type === "payment_received" ? payment.amount : 0,
          balanceAfter: 0, // Computed later
        });
      });
    }

    // 3. Sort chronologically (oldest first)
    entries.sort((a, b) => a.date.getTime() - b.date.getTime());

    // 4. Compute running balance
    let runningBalance = 0;
    entries.forEach((entry) => {
      runningBalance += entry.debit;
      runningBalance -= entry.credit;
      entry.balanceAfter = runningBalance;
    });

    // 5. Reverse so newest is at top
    return entries.reverse();
  }, [shopkeeper]);

  // Aggregate stats
  const totalBilled = ledgerEntries.reduce((sum, e) => sum + e.debit, 0);
  const totalReceived = ledgerEntries.reduce((sum, e) => sum + e.credit, 0);

  return (
    <>
      <div className="fixed inset-0 bg-black/50 flex flex-col items-center justify-start sm:justify-center p-0 sm:p-4 z-[80]">
        <Card className="w-full sm:max-w-5xl h-full sm:h-[90vh] flex flex-col shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200 rounded-none sm:rounded-xl">
          <CardHeader className="bg-slate-900 text-white shrink-0 p-4 sm:p-6 border-b border-slate-800">
            <div className="flex justify-between items-center mb-4">
              <div>
                <CardTitle className="text-xl sm:text-2xl font-bold flex items-center gap-2">
                  <FileText className="h-6 w-6 text-blue-400" />
                  {shopkeeper.name} - Official Ledger
                </CardTitle>
                <p className="text-slate-400 text-sm mt-1">Contact: {shopkeeper.phone}</p>
              </div>
              <Button variant="ghost" size="icon" onClick={onClose} className="text-slate-400 hover:text-white hover:bg-slate-800">
                <X className="h-5 w-5" />
              </Button>
            </div>
            
            <div className="grid grid-cols-3 gap-2 sm:gap-4 p-3 sm:p-4 bg-slate-800/50 rounded-xl border border-slate-700/50">
              <div>
                <p className="text-[10px] sm:text-xs text-slate-400 uppercase tracking-wider mb-1">Total Billed</p>
                <p className="text-sm sm:text-lg font-bold text-slate-200">{formatCurrency(totalBilled)}</p>
              </div>
              <div>
                <p className="text-[10px] sm:text-xs text-slate-400 uppercase tracking-wider mb-1">Total Paid</p>
                <p className="text-sm sm:text-lg font-bold text-slate-200">{formatCurrency(totalReceived)}</p>
              </div>
              <div className="text-right">
                <p className="text-[10px] sm:text-xs text-slate-400 uppercase tracking-wider mb-1">Current Balance</p>
                <p className={`text-base sm:text-xl font-black ${shopkeeper.balance > 0 ? "text-red-400" : shopkeeper.balance < 0 ? "text-emerald-400" : "text-slate-200"}`}>
                  {formatCurrency(Math.abs(shopkeeper.balance))}
                  {shopkeeper.balance > 0 && <span className="text-[10px] sm:text-xs font-normal ml-1 opacity-70">(Owed)</span>}
                  {shopkeeper.balance < 0 && <span className="text-[10px] sm:text-xs font-normal ml-1 opacity-70">(Advance)</span>}
                </p>
              </div>
            </div>
          </CardHeader>

          <CardContent className="flex-1 overflow-auto p-0 bg-slate-50 dark:bg-slate-950">
            {/* Desktop Table Header */}
            <div className="hidden sm:grid grid-cols-[1.5fr_2fr_1fr_1fr_1fr_auto] gap-4 p-4 border-b bg-white dark:bg-slate-900 sticky top-0 z-10 text-xs font-bold text-muted-foreground uppercase tracking-wider shadow-sm">
              <div>Date & Time</div>
              <div>Transaction Details</div>
              <div className="text-right text-red-600/80">Debit (Bill/Given)</div>
              <div className="text-right text-emerald-600/80">Credit (Paid/Got)</div>
              <div className="text-right text-blue-600/80">Balance</div>
              <div className="w-8"></div>
            </div>

            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {ledgerEntries.length === 0 ? (
                <div className="p-12 text-center text-muted-foreground flex flex-col items-center justify-center h-full">
                  <div className="bg-slate-100 dark:bg-slate-900 p-4 rounded-full mb-4">
                    <FileText className="h-10 w-10 text-slate-400" />
                  </div>
                  <p className="font-medium text-lg text-slate-700 dark:text-slate-300">No transactions yet</p>
                  <p className="text-sm mt-1">This ledger is currently empty.</p>
                </div>
              ) : (
                ledgerEntries.map((entry) => (
                  <div 
                    key={entry.id} 
                    className={`grid grid-cols-1 sm:grid-cols-[1.5fr_2fr_1fr_1fr_1fr_auto] gap-2 sm:gap-4 p-4 hover:bg-slate-100/80 dark:hover:bg-slate-800/50 transition-colors ${entry.type === 'receipt' ? 'cursor-pointer' : ''}`}
                    onClick={() => entry.type === 'receipt' && setSelectedReceipt(entry.rawReceipt)}
                  >
                    {/* Mobile layout */}
                    <div className="sm:hidden flex justify-between items-start mb-2">
                      <div>
                        <div className="font-semibold text-sm flex items-center gap-1.5">
                          {entry.type === 'receipt' && <FileText className="h-4 w-4 text-blue-500" />}
                          {entry.type === 'credit_given' && <ArrowUpRight className="h-4 w-4 text-red-500" />}
                          {entry.type === 'payment_received' && <ArrowDownLeft className="h-4 w-4 text-emerald-500" />}
                          <span className={entry.type === 'receipt' ? "text-blue-600 dark:text-blue-400" : "text-slate-800 dark:text-slate-200"}>
                            {entry.description}
                          </span>
                        </div>
                        <div className="text-[11px] text-muted-foreground mt-1">
                          {entry.date.toLocaleString()}
                        </div>
                      </div>
                      {entry.type === 'receipt' && <Button variant="secondary" size="sm" className="h-7 text-[10px] px-2 rounded-full">View</Button>}
                    </div>

                    <div className="sm:hidden grid grid-cols-3 gap-2 text-sm bg-white dark:bg-slate-900 p-3 rounded-lg border shadow-sm">
                      <div>
                        <p className="text-[10px] text-muted-foreground uppercase mb-1 font-medium">Debit</p>
                        <p className={entry.debit > 0 ? "font-bold text-red-600" : "text-slate-300 dark:text-slate-700"}>
                          {entry.debit > 0 ? formatCurrency(entry.debit) : "-"}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] text-muted-foreground uppercase mb-1 font-medium">Credit</p>
                        <p className={entry.credit > 0 ? "font-bold text-emerald-600" : "text-slate-300 dark:text-slate-700"}>
                          {entry.credit > 0 ? formatCurrency(entry.credit) : "-"}
                        </p>
                      </div>
                      <div className="text-right bg-slate-50 dark:bg-slate-950 p-1 -m-1 rounded">
                        <p className="text-[10px] text-muted-foreground uppercase mb-1 font-medium">Balance</p>
                        <p className={`font-bold ${entry.balanceAfter > 0 ? 'text-red-500' : entry.balanceAfter < 0 ? 'text-emerald-500' : ''}`}>
                          {formatCurrency(Math.abs(entry.balanceAfter))}
                          {entry.balanceAfter < 0 && <span className="text-[9px] ml-0.5">Cr</span>}
                        </p>
                      </div>
                    </div>

                    {/* Desktop layout */}
                    <div className="hidden sm:flex flex-col justify-center text-sm">
                      <span className="font-medium text-slate-700 dark:text-slate-300">{entry.date.toLocaleDateString(undefined, { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' })}</span>
                      <span className="text-xs text-muted-foreground">{entry.date.toLocaleTimeString()}</span>
                    </div>
                    
                    <div className="hidden sm:flex items-center font-medium">
                      <div className="flex items-center gap-3">
                        <div className={`p-2 rounded-lg ${entry.type === 'receipt' ? 'bg-blue-100 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400' : entry.type === 'credit_given' ? 'bg-red-100 text-red-600 dark:bg-red-900/30 dark:text-red-400' : 'bg-emerald-100 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-400'}`}>
                          {entry.type === 'receipt' && <FileText className="h-4 w-4" />}
                          {entry.type === 'credit_given' && <ArrowUpRight className="h-4 w-4" />}
                          {entry.type === 'payment_received' && <ArrowDownLeft className="h-4 w-4" />}
                        </div>
                        <span className={entry.type === 'receipt' ? "text-blue-600 dark:text-blue-400 hover:underline cursor-pointer" : "text-slate-700 dark:text-slate-300"}>
                          {entry.description}
                        </span>
                      </div>
                    </div>
                    
                    <div className="hidden sm:flex items-center justify-end text-sm">
                      {entry.debit > 0 ? <span className="font-bold text-red-600">{formatCurrency(entry.debit)}</span> : <span className="text-slate-300 dark:text-slate-700">-</span>}
                    </div>
                    
                    <div className="hidden sm:flex items-center justify-end text-sm">
                      {entry.credit > 0 ? <span className="font-bold text-emerald-600">{formatCurrency(entry.credit)}</span> : <span className="text-slate-300 dark:text-slate-700">-</span>}
                    </div>
                    
                    <div className="hidden sm:flex items-center justify-end text-sm font-bold bg-slate-50 dark:bg-slate-900/50 px-2 rounded-md">
                      <span className={entry.balanceAfter > 0 ? 'text-red-600' : entry.balanceAfter < 0 ? 'text-emerald-600' : 'text-slate-600'}>
                        {formatCurrency(Math.abs(entry.balanceAfter))}
                        {entry.balanceAfter < 0 && <span className="text-[10px] ml-1 font-normal opacity-70">Cr</span>}
                      </span>
                    </div>

                    <div className="hidden sm:flex items-center justify-end">
                      {entry.type === 'receipt' && <ChevronRight className="h-5 w-5 text-muted-foreground/30 hover:text-blue-500 transition-colors" />}
                    </div>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {selectedReceipt && (
        <div className="fixed inset-0 z-[100]">
           <ReceiptDetailModal 
             receipt={selectedReceipt} 
             onClose={() => setSelectedReceipt(null)} 
           />
        </div>
      )}
    </>
  )
}
