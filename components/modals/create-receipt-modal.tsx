"use client"

import { useState, useEffect, useRef } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { X, Trash2, Search, RotateCcw, Edit2, BookUser, Plus, UserCheck, MapPin, Phone, Package, Tags, ReceiptText, Check, ArrowLeft } from "lucide-react"
import { useToast } from "@/hooks/use-toast"
import { syncManager } from "@/lib/sync-manager"
import { getProducts } from "@/lib/database"
import { useSettings } from "@/components/settings-provider"

interface CreateReceiptModalProps {
  onClose: () => void
  onCreateReceipt: (receipt: any) => void
  onCreateReturn?: (returnData: any) => void
  cartItems?: any[]
  initialCheckoutData?: any
}

interface ReceiptItem {
  productId: number
  productName: string
  price: number
  quantity: number | string
  total: number
}

interface ReturnItem {
  productId: number
  productName: string
  quantity: number | string
  amount: number
  originalPrice: number
}

export function CreateReceiptModal({ onClose, onCreateReceipt, onCreateReturn, cartItems, initialCheckoutData }: CreateReceiptModalProps) {
  const { formatCurrency, settings } = useSettings();

  const [products, setProducts] = useState<any[]>([])
  const [loadingProducts, setLoadingProducts] = useState(true)
  const [shopkeepers, setShopkeepers] = useState<any[]>([])
  const [customerSuggestions, setCustomerSuggestions] = useState<any[]>([])
  const [showCustomerSuggestions, setShowCustomerSuggestions] = useState(false)

  const [customerName, setCustomerName] = useState("")
  const [customerPhone, setCustomerPhone] = useState("")
  const [customerLocation, setCustomerLocation] = useState("")
  const [items, setItems] = useState<ReceiptItem[]>([])
  const [discount, setDiscount] = useState<number | "">("")
  const [amountReceived, setAmountReceived] = useState<number | "">("")
  const [notes, setNotes] = useState("")
  const [productSearch, setProductSearch] = useState("")
  const [returnItems, setReturnItems] = useState<ReturnItem[]>([])
  const [showReturnForm, setShowReturnForm] = useState(false)
  const [selectedReturnProduct, setSelectedReturnProduct] = useState<number | null>(null)
  const [returnQuantity, setReturnQuantity] = useState(1)
  const [returnProductPrice, setReturnProductPrice] = useState<number | "">("")
  const [returnProductSearch, setReturnProductSearch] = useState("")
  const [returnMode, setReturnMode] = useState<'previous' | 'inventory'>('previous')
  const [editingPrice, setEditingPrice] = useState<number | null>(null)
  const [tempPrice, setTempPrice] = useState("")
  const [editingReturnPrice, setEditingReturnPrice] = useState<number | null>(null)
  const [tempReturnPrice, setTempReturnPrice] = useState("")
  
  const touchState = useRef({ active: false, startY: 0, startValue: 0 })

  const handleTouchStart = (e: React.TouchEvent<HTMLInputElement>, value: number) => {
    touchState.current = { active: true, startY: e.touches[0].clientY, startValue: value }
  }

  const handleTouchMove = (e: React.TouchEvent<HTMLInputElement>, setter: (val: number) => void) => {
    if (!touchState.current.active) return
    const currentY = e.touches[0].clientY
    const deltaY = currentY - touchState.current.startY
    const steps = Math.floor(Math.abs(deltaY) / 10)
    if (steps > 0) {
      const direction = deltaY < 0 ? 1 : -1
      setter(Math.max(1, touchState.current.startValue + (steps * direction)))
    }
  }

  const handleTouchEnd = () => {
    touchState.current.active = false
  }

  // Categories and filtering state
  const [categories, setCategories] = useState<any[]>([])
  const [previousReceipts, setPreviousReceipts] = useState<any[]>([])
  const [paymentMethod, setPaymentMethod] = useState("cash") // Assuming payment method is needed
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [step, setStep] = useState(1)
  
  // Khatabook State
    const [phonebookSearch, setPhonebookSearch] = useState("")

  // Product Book State
      const [productBookSearch, setProductBookSearch] = useState("")
  const [productBookCategory, setProductBookCategory] = useState("all")

  // Udhaar/Advance State
  const [applyPreviousBalance, setApplyPreviousBalance] = useState(false)

  const { toast } = useToast()

  const [categoriesList, setCategoriesList] = useState<any[]>([])

  useEffect(() => {
    const loadData = async () => {
      try {
        setLoadingProducts(true)
        console.log("[v0] Loading receipt modal data...")

        const [syncProducts, dbProducts, shopkeepersData, categoriesData] = await Promise.all([
          syncManager.getProducts(),
          getProducts(),
          syncManager.getShopkeepers(),
          syncManager.getCategories(),
        ])

        // Combine products from both sources, preferring SERVER data (fresh stock values)
        // over offline cache (potentially stale stock values)
        const allProducts = [...(dbProducts || []), ...(syncProducts || [])]
        const uniqueProducts = allProducts.filter(
          (product, index, self) => index === self.findIndex((p) => p.id === product.id),
        )

        console.log("[v0] Loaded products for receipt:", uniqueProducts.length)
        console.log("[v0] Categories loaded:", categoriesData?.length, categoriesData?.map((c: any) => ({ id: c.id, _id: c._id, name: c.name })))
        console.log("[v0] Sample product category_ids:", uniqueProducts.slice(0, 5).map((p: any) => ({ name: p.name, category_id: p.category_id })))
        setProducts(uniqueProducts)
        setShopkeepers(shopkeepersData || [])
        setCategoriesList(categoriesData || [])
      } catch (error) {
        console.error("[v0] Failed to load data for receipt:", error)
        toast({
          title: "Error",
          description: "Failed to load data. Please try again.",
          variant: "destructive",
        })
      } finally {
        setLoadingProducts(false)
      }
    }

    loadData()
  }, [toast])

  useEffect(() => {
    const loadReceipts = async () => {
      try {
        const receiptsData = await syncManager.getReceipts()
        setPreviousReceipts(receiptsData || [])
      } catch (error) {
        console.error("[v0] Failed to load receipts for returns:", error)
      }
    }

    loadReceipts()
  }, [])

  useEffect(() => {
    if (cartItems && cartItems.length > 0) {
      const cartReceiptItems = cartItems.map((item) => ({
        productId: item.product_id,
        productName: item.product?.name || "Unknown Product",
        price: item.product?.selling_price || 0,
        quantity: item.quantity,
        total: (item.product?.selling_price || 0) * item.quantity,
      }))
      setItems(cartReceiptItems)
      console.log("[v0] Auto-populated receipt with cart items:", cartReceiptItems.length)
    }
  }, [cartItems])

  useEffect(() => {
    if (initialCheckoutData && !loadingProducts && products.length > 0) {
      const cName = initialCheckoutData.n || initialCheckoutData.customerName
      const cPhone = initialCheckoutData.p || initialCheckoutData.customerPhone

      // Auto-match customer from shopkeepers by phone
      if (cPhone) {
        const phoneDigits = cPhone.replace(/\D/g, '');
        const matchedSk = shopkeepers.find(sk => (sk.contact || '').replace(/\D/g, '') === phoneDigits);
        if (matchedSk) {
          selectCustomer(matchedSk);
        } else {
          if (cName) setCustomerName(cName)
          if (cPhone) setCustomerPhone(cPhone)
        }
      } else if (cName) {
        setCustomerName(cName)
      }

      const itemsList = initialCheckoutData.i || initialCheckoutData.items
      if (itemsList && itemsList.length > 0) {
        const checkoutItems = itemsList.map((item: any) => {
          const targetId = item.id || item.product_id;
          const realProduct = products.find((p: any) => p.id === targetId || p._id === targetId);

          // CRITICAL SECURITY FIX: Never blindly trust the URL price payload!
          const price = realProduct ? (realProduct.selling_price || 0) : (item.pr || item.price || 0);

          const quantity = item.q || item.quantity || 1
          return {
            productId: targetId,
            productName: realProduct ? realProduct.name : (item.nm || item.productName || item.product?.name || "Unknown Product"),
            price: price,
            quantity: quantity,
            total: price * quantity,
          }
        })
        setItems(checkoutItems)
        setStep(2)
        console.log("[v0] Auto-populated receipt from WhatsApp checkout link with items:", checkoutItems.length)
      }
    }
  }, [initialCheckoutData, loadingProducts, products, shopkeepers])

  const handleCustomerNameChange = (value: string) => {
    setCustomerName(value)

    if (value.length > 0) {
      const suggestions = shopkeepers
        .filter((shopkeeper) => shopkeeper.name.toLowerCase().includes(value.toLowerCase()))
        .slice(0, 5)
        .map((shopkeeper) => {
          // Compute totalOrders from previousReceipts
          const orderCount = previousReceipts.filter(
            (r: any) => r.shopkeeper_id === shopkeeper.id || r.shopkeeperId === shopkeeper.id ||
              (r.customerName || r.customer_name || "").toLowerCase() === (shopkeeper.name || "").toLowerCase()
          ).length;
          return { ...shopkeeper, totalOrders: orderCount };
        });
      setCustomerSuggestions(suggestions)
      setShowCustomerSuggestions(suggestions.length > 0)
    } else {
      setShowCustomerSuggestions(false)
    }
  }

  const selectCustomer = (shopkeeper: any) => {
    setCustomerName(shopkeeper.name)
    setCustomerPhone(shopkeeper.contact)
    setCustomerLocation(shopkeeper.address || "")
    setShowCustomerSuggestions(false)
  }

  // Phone validation: must be exactly 11 digits (Pakistani mobile format)
  const phoneDigits = customerPhone.replace(/\D/g, '')
  const isPhoneValid = phoneDigits.length === 11
  const phoneError = customerPhone && !isPhoneValid
    ? `Phone must be 11 digits (e.g., 0300-1234567). Currently ${phoneDigits.length} digits.`
    : null

  // Auto-format phone with dash: 0300-1234567
  const handlePhoneChange = (value: string) => {
    // Strip non-digits
    const digits = value.replace(/\D/g, '').slice(0, 11)
    // Format with dash after 4th digit
    if (digits.length > 4) {
      setCustomerPhone(digits.slice(0, 4) + '-' + digits.slice(4))
    } else {
      setCustomerPhone(digits)
    }
  }

  // Check if a different shopkeeper already uses this name or phone
  const duplicateWarning = (() => {
    if (!customerName && !customerPhone) return null
    const trimmedName = customerName.toLowerCase().trim()
    const trimmedPhone = customerPhone.trim()

    const matchByName = trimmedName
      ? shopkeepers.find(sk => sk.name?.toLowerCase().trim() === trimmedName)
      : null
    const matchByPhone = trimmedPhone
      ? shopkeepers.find(sk => sk.contact?.trim() === trimmedPhone)
      : null

    // If both match the SAME shopkeeper, no conflict — this is a returning customer
    if (matchByName && matchByPhone && matchByName.id === matchByPhone.id) return null

    // If name matches one shopkeeper but phone matches a DIFFERENT one — cross-conflict
    if (matchByName && matchByPhone && matchByName.id !== matchByPhone.id) {
      return `⚠️ Name "${matchByName.name}" belongs to phone ${matchByName.contact}, but phone "${customerPhone}" belongs to "${matchByPhone.name}". Please use consistent details.`
    }

    // Name already exists but typed phone is different from the registered one
    if (matchByName && trimmedPhone && matchByName.contact?.trim() !== trimmedPhone) {
      return `⚠️ Name "${matchByName.name}" is already registered with phone "${matchByName.contact}". Please use the correct phone number or a different name.`
    }

    // Phone already exists but typed name is different from the registered one
    if (matchByPhone && trimmedName && matchByPhone.name?.toLowerCase().trim() !== trimmedName) {
      return `⚠️ Phone "${customerPhone}" is already registered to "${matchByPhone.name}". Please use the correct name or a different phone number.`
    }

    return null
  })()

  const addItem = async (product: any) => {
    const requestedQuantity = 1
    const existingItem = items.find((item) => item.productId === product.id)
    const totalQuantity = existingItem ? Number(existingItem.quantity) + requestedQuantity : requestedQuantity

    // Check stock before adding
    if (product.current_stock < totalQuantity) {
      toast({
        title: "Insufficient Stock",
        description: `Only ${product.current_stock} units available for ${product.name}`,
        variant: "destructive",
      })
      return
    }

    if (existingItem) {
      setItems(
        items.map((item) =>
          item.productId === product.id
            ? { ...item, quantity: Number(item.quantity) + 1, total: (Number(item.quantity) + 1) * item.price }
            : item,
        ),
      )
    } else {
      setItems([
        ...items,
        {
          productId: product.id,
          productName: product.name,
          price: product.selling_price || 0,
          quantity: 1,
          total: product.selling_price || 0,
        },
      ])
    }
    setProductSearch("")
  }

  const updateItemQuantity = (productId: number, quantity: any) => {
    if (quantity !== "" && (isNaN(quantity) || quantity < 1)) {
      return
    }

    const product = products.find((p) => p.id === productId)
    if (product && quantity !== "" && product.current_stock < quantity) {
      toast({
        title: "Insufficient Stock",
        description: `Only ${product.current_stock} units available for ${product.name}`,
        variant: "destructive",
      })
      return
    }

    setItems(
      items.map((item) => (item.productId === productId ? { ...item, quantity, total: (Number(quantity) || 0) * item.price } : item)),
    )
  }

  const updateItemPrice = (productId: number, newPrice: number) => {
    setItems(
      items.map((item) => (
        item.productId === productId ? { ...item, price: newPrice, total: (Number(item.quantity) || 0) * newPrice } : item
      )),
    )
  }

  const startEditingPrice = (productId: number, currentPrice: number) => {
    setEditingPrice(productId)
    setTempPrice(currentPrice.toString())
  }

  const savePrice = (productId: number) => {
    const newPrice = Number.parseFloat(tempPrice) || 0
    if (newPrice > 0) {
      updateItemPrice(productId, newPrice)
    }
    setEditingPrice(null)
    setTempPrice("")
  }

  const cancelEditingPrice = () => {
    setEditingPrice(null)
    setTempPrice("")
  }

  const removeItem = (productId: number) => {
    setItems(items.filter((item) => item.productId !== productId))
  }

  const updateReturnItemPrice = (productId: number, newPrice: number) => {
    setReturnItems(
      returnItems.map((item) => (item.productId === productId ? { ...item, amount: (Number(item.quantity) || 0) * newPrice } : item)),
    )
  }

  const startEditingReturnPrice = (productId: number, currentAmount: number, quantity: number) => {
    setEditingReturnPrice(productId)
    setTempReturnPrice((currentAmount / quantity).toString())
  }

  const saveReturnPrice = (productId: number, quantity: number) => {
    const newPrice = Number.parseFloat(tempReturnPrice) || 0
    if (newPrice > 0) {
      updateReturnItemPrice(productId, newPrice)
    }
    setEditingReturnPrice(null)
    setTempReturnPrice("")
  }

  const cancelEditingReturnPrice = () => {
    setEditingReturnPrice(null)
    setTempReturnPrice("")
  }

  const removeReturnItem = (productId: number) => {
    setReturnItems(returnItems.filter((item) => item.productId !== productId))
  }

  const subtotal = items.reduce((sum, item) => sum + item.total, 0)
  const returnTotal = returnItems.reduce((sum, item) => sum + item.amount, 0)
  const safeDiscount = typeof discount === "number" ? discount : 0
  const safeAmountReceived = typeof amountReceived === "number" ? amountReceived : 0
  const total = subtotal - safeDiscount - returnTotal
  const pendingAmount = Math.max(0, total - safeAmountReceived)

  const handleSubmit = async () => {
    console.log("[v0] Starting receipt creation...")
    console.log("[v0] Customer:", customerName, customerPhone)
    console.log("[v0] Items:", items.length)

    if (!customerName || !customerPhone || items.length === 0) {
      console.log("[v0] Validation failed - missing required fields")
      toast({
        title: "Missing Information",
        description: "Please fill in customer name, phone, and add at least one item.",
        variant: "destructive",
      })
      return
    }

    try {
      setIsSubmitting(true)

      // Validate stock availability
      console.log("[v0] Validating stock...")
      const itemsToValidate = items.map(item => ({ ...item, quantity: Number(item.quantity) || 0 }))
      const stockValidation = await validateStock(itemsToValidate)
      if (!stockValidation.isValid) {
        console.log("[v0] Stock validation failed:", stockValidation.invalidItems)
        toast({
          title: "Insufficient Stock",
          description: `Not enough stock for: ${stockValidation.invalidItems.join(", ")}`,
          variant: "destructive",
        })
        return
      }

      console.log("[v0] Creating receipt...")

      // Import direct database functions (receipts need complex transactions)
      const { createOrGetShopkeeper, createReceipt } = await import("@/lib/database")

      console.log("[v0] Creating/updating shopkeeper in database...")
      const shopkeeper = await createOrGetShopkeeper(customerName, customerPhone, customerLocation)
      console.log("[v0] Shopkeeper created/found:", shopkeeper.id)

      // Calculate receipt amounts
      const receiptPendingAmount = Math.max(0, total - safeAmountReceived)
      console.log("[v0] Receipt pending:", receiptPendingAmount)

      // Prepare receipt data for database
      const receiptData = {
        shopkeeper_id: shopkeeper.id,
        customer_name: customerName,
        customer_phone: customerPhone,
        customer_location: customerLocation,
        subtotal,
        return_total: returnTotal,
        final_total: total,
        amount_received: safeAmountReceived,
        pending_amount: receiptPendingAmount,
        discount: safeDiscount,
        notes,
        return_items: returnItems.map((item) => ({
          product_id: String(item.productId),
          product_name: item.productName,
          quantity: Number(item.quantity) || 0,
          amount: item.amount,
        })),
        items: items.map((item) => ({
          product_id: String(item.productId),
          product_name: item.productName,
          quantity: Number(item.quantity) || 0,
          unit_price: item.price,
          total_price: item.total,
        })),
      }

      console.log("[v0] Creating receipt in database...")
      const createdReceipt = await createReceipt(receiptData)
      console.log("[v0] Receipt created successfully:", createdReceipt.receipt_number)

      // Update local storage with the new receipt for immediate UI feedback
      const { syncManager } = await import("@/lib/sync-manager")
      const receiptWithItems = {
        ...createdReceipt,
        items: items.map((item) => ({
          productId: item.productId,
          productName: item.productName,
          quantity: Number(item.quantity) || 0,
          price: item.price,
          total: item.total,
        })),
      }
      await syncManager.syncFromServer() // Refresh local data from server

      // CRITICAL: Re-fetch products so the local state has updated stock values
      // Without this, opening the modal again or adding more items uses stale stock
      try {
        const [freshSyncProducts, freshDbProducts] = await Promise.all([
          syncManager.getProducts(),
          getProducts(),
        ])
        const allFresh = [...(freshSyncProducts || []), ...(freshDbProducts || [])]
        const uniqueFresh = allFresh.filter(
          (product, index, self) => index === self.findIndex((p) => p.id === product.id),
        )
        setProducts(uniqueFresh)
      } catch (e) {
        console.error("[v0] Failed to refresh products after receipt creation:", e)
      }

      // Calculate extra payment and other needed variables  
      const extraPayment = Math.max(0, safeAmountReceived - total)
      const currentDate = new Date().toISOString()

      // Get the updated shopkeeper balance from database (since we just updated it)
      // The database logic now handles: newBalance = currentBalance + pendingAmount - extraPayment
      const updatedShopkeeper = await createOrGetShopkeeper(customerName, customerPhone)
      const newShopkeeperBalance = updatedShopkeeper.current_balance

      // Create the receipt object for UI/callback with proper data
      const newReceipt = {
        id: createdReceipt.id,
        receiptNumber: createdReceipt.receipt_number,
        shopName: "HZ Shop",
        customerName,
        customerPhone,
        customerLocation,
        items,
        returnItems,
        subtotal,
        discount: safeDiscount,
        returnTotal,
        total,
        receivedAmount: safeAmountReceived,
        changeAmount: Math.max(0, safeAmountReceived - total),
        pendingAmount: receiptPendingAmount,
        shopkeeperBalance: newShopkeeperBalance,
        extraPayment,
        notes,
        date: createdReceipt.created_at,
        status: receiptPendingAmount > 0 ? "partial" : "paid",
        createdBy: "Admin",
      }

      // Note: Payment history can be added later if needed as a separate feature

      onCreateReceipt(newReceipt)

      // Save return items as separate return records if any exist
      if (returnItems.length > 0) {
        console.log("[v0] Processing return items:", returnItems.length)

        // Import the proper database function
        const { createReturnWithItems } = await import("@/lib/database")

        // Create a single return record with multiple items
        const returnData = {
          original_receipt_id: createdReceipt.id,
          customer_name: customerName,
          customer_phone: customerPhone,
          reason: "Return processed during receipt creation",
          description: `Return processed during receipt ${createdReceipt.receipt_number} creation`,
          refund_method: "cash",
          status: "pending",  // Must be "pending" so shopkeeper can Approve (restore stock) or Reject (no change)
          shopkeeper_id: shopkeeper.id,
          items: returnItems.map((returnItem) => ({
            product_id: String(returnItem.productId),
            product_name: returnItem.productName,
            quantity: Number(returnItem.quantity) || 0,
            unit_price: returnItem.amount / (Number(returnItem.quantity) || 1),
            total_price: returnItem.amount,
          })),
        }

        console.log(`[v0] Creating return with data:`, {
          original_receipt_id: returnData.original_receipt_id,
          status: returnData.status,
          shopkeeper_id: returnData.shopkeeper_id,
          items_count: returnData.items.length,
        })

        try {
          const createdReturn = await createReturnWithItems(returnData)
          console.log("[v0] Return created successfully:", createdReturn.return_number)

          // Create UI-compatible return data for immediate display
          // Get product image for the return item
          const returnProduct = products.find(p => p.id === returnData.items[0]?.product_id)
          const productImages = returnProduct?.image_url ? [returnProduct.image_url] : []

          const uiReturnData = {
            id: createdReturn.id,
            return_number: createdReturn.return_number,
            receiptId: createdReceipt.receipt_number,
            customerName: customerName,
            customerPhone: customerPhone,
            reason: returnData.reason,
            description: returnData.description,
            amount: returnData.items.reduce((sum, item) => sum + item.total_price, 0),
            refundMethod: returnData.refund_method,
            status: returnData.status,
            date: currentDate,
            processedDate: currentDate,
            productId: returnData.items[0]?.product_id || "",
            productName: returnData.items[0]?.product_name || "",
            quantity: returnData.items[0]?.quantity || 0,
            notes: returnData.description,
            images: productImages, // Include actual product images
          }

          // Dispatch event for immediate UI update in Returns section
          window.dispatchEvent(new CustomEvent("new-return-created", { detail: uiReturnData }))
        } catch (error) {
          console.error("[v0] Failed to create return in database:", error)
          // Fallback to sync manager for offline handling
          for (const returnItem of returnItems) {
            // Get product image for the return item
            const returnProduct = products.find(p => p.id === returnItem.productId)
            const productImages = returnProduct?.image_url ? [returnProduct.image_url] : []

            const fallbackReturnData = {
              id: crypto.randomUUID(),
              return_number: "", // Will be auto-generated
              original_receipt_id: createdReceipt.id,
              customer_name: customerName,
              customer_phone: customerPhone,
              product_name: returnItem.productName,
              product_id: String(returnItem.productId),
              quantity: Number(returnItem.quantity) || 0,
              unit_price: returnItem.amount / (Number(returnItem.quantity) || 1),
              total_amount: returnItem.amount,
              reason: "Return processed during receipt creation",
              description: `Return processed during receipt ${createdReceipt.receipt_number} creation`,
              refund_method: "cash",
              status: "pending",  // Must be "pending" so shopkeeper can Approve (restore stock) or Reject (no change)
              shopkeeper_id: shopkeeper.id,
              created_at: currentDate,
              updated_at: currentDate,
              date: currentDate,
              receiptId: createdReceipt.receipt_number,
              amount: returnItem.amount,
              customerName: customerName,
              productName: returnItem.productName,
              images: productImages, // Include actual product images
            }

            await syncManager.saveReturn(fallbackReturnData)
            window.dispatchEvent(new CustomEvent("new-return-created", { detail: fallbackReturnData }))
          }
        }

        console.log("[v0] All return items processed successfully")
      }

      window.dispatchEvent(
        new CustomEvent("update-shopkeeper-balance", {
          detail: {
            shopkeeperName: customerName,
            shopkeeperPhone: customerPhone,
            receiptNumber: createdReceipt.receipt_number,
            receiptDate: currentDate,
            totalAmount: total,
            amountReceived,
            extraPayment,
            pendingAmount: receiptPendingAmount,
            newShopkeeperBalance,
          },
        }),
      )

      console.log("[v0] Creating new receipt:", newReceipt)
      console.log("[v0] Receipt created successfully!")

      // Low Stock Push Notifications
      if (settings.pushNotifications && settings.lowStockAlerts && "Notification" in window) {
        if (Notification.permission === "granted") {
          items.forEach(item => {
            const product = products.find((p) => p.id === item.productId)
            if (product) {
              const itemQty = Number(item.quantity) || 0;
              const newStock = (product.current_stock || 0) - itemQty;
              const minLevel = product.min_stock_level || 5;

              // Only notify if it just crossed the threshold to avoid spamming for every sale when already low
              if (newStock <= minLevel && (product.current_stock || 0) > minLevel) {
                new Notification("Low Stock Alert 📉", {
                  body: `${product.name} stock has dropped to ${newStock} units (Minimum: ${minLevel}). Please reorder.`,
                  icon: "/icon-192.png"
                });
              } else if (newStock <= 0 && (product.current_stock || 0) > 0) {
                new Notification("Out of Stock Alert 🚨", {
                  body: `${product.name} is completely out of stock!`,
                  icon: "/icon-192.png"
                });
              }
            }
          });
        }
      }

      // Reset form
      setCustomerName("")
      setCustomerPhone("")
      setCustomerLocation("")
      setItems([])
      setReturnItems([])
      setAmountReceived(0)
      setDiscount(0)
      setNotes("")
      setProductSearch("")

      toast({
        title: "Receipt Created",
        description: `Receipt ${createdReceipt.receipt_number} created successfully!${extraPayment > 0 ? ` Extra payment of ${formatCurrency(extraPayment)} applied to balance.` : ""}`,
      })

      onClose()
    } catch (error) {
      console.error("[v0] Failed to create receipt:", error)
      toast({
        title: "Error",
        description: "Failed to create receipt. Please try again.",
        variant: "destructive",
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleAddReturn = () => {
    const safeReturnPrice = typeof returnProductPrice === "number" ? returnProductPrice : 0
    if (!selectedReturnProduct || safeReturnPrice <= 0) {
      toast({
        title: "Missing Return Information",
        description: "Please select a product and enter a valid return price.",
        variant: "destructive",
      })
      return
    }

    let selectedProduct: any = null
    let originalPrice = safeReturnPrice

    if (returnMode === 'previous') {
      const allReceiptItems = previousReceipts.flatMap(
        (receipt) =>
          receipt.items?.map((item: any) => ({
            ...item,
            receiptId: receipt.receiptNumber,
            receiptDate: receipt.date,
            customerName: receipt.customerName,
          })) || [],
      )

      selectedProduct = allReceiptItems.find((item) => item.productId === selectedReturnProduct)
      if (!selectedProduct) return
      originalPrice = selectedProduct.price
    } else {
      // returnMode === 'inventory'
      selectedProduct = products.find((product) => product.id === selectedReturnProduct)
      if (!selectedProduct) return
      originalPrice = selectedProduct.price || safeReturnPrice
    }

    const newReturn: ReturnItem = {
      productId: selectedReturnProduct,
      productName: selectedProduct.productName || selectedProduct.name,
      quantity: returnQuantity,
      amount: safeReturnPrice * returnQuantity,
      originalPrice: originalPrice,
    }

    setReturnItems([...returnItems, newReturn])
    setSelectedReturnProduct(null)
    setReturnQuantity(1)
    setReturnProductPrice(0)
    setReturnProductSearch("")
    setShowReturnForm(false)

    toast({
      title: "Return Added",
      description: `Return for ${selectedProduct.productName} has been added to this receipt.`,
    })
  }

  const filteredProducts = products.filter((product) =>
    product.name?.toLowerCase().includes(productSearch.toLowerCase()),
  )

  const allReceiptItems = previousReceipts
    .filter((receipt) => {
      // Only show previous sales for the CURRENT customer
      const receiptCustomer = (receipt.customerName || "").toLowerCase().trim()
      const receiptPhone = (receipt.customerPhone || receipt.contact || "").trim()
      const currentCustomer = customerName.toLowerCase().trim()
      const currentPhone = customerPhone.trim()
      return (
        (currentCustomer && receiptCustomer === currentCustomer) ||
        (currentPhone && receiptPhone === currentPhone)
      )
    })
    .flatMap(
      (receipt) =>
        receipt.items?.map((item: any) => ({
          ...item,
          receiptId: receipt.receiptNumber,
          receiptDate: receipt.date,
          customerName: receipt.customerName,
        })) || [],
    )

  const filteredPreviousItems = allReceiptItems.filter((item) =>
    item.productName?.toLowerCase().includes(returnProductSearch.toLowerCase()),
  )

  const filteredInventoryItems = products.filter((product) =>
    product.name?.toLowerCase().includes(returnProductSearch.toLowerCase()) &&
    product.is_active !== false &&
    product.status !== "inactive"
  )

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center sm:p-4 z-[60]">
      <div className="w-full h-full sm:h-auto sm:max-h-[95vh] sm:max-w-4xl bg-background sm:rounded-2xl overflow-hidden flex flex-col shadow-2xl relative">
        
        {/* ================= STEP 1: CUSTOMER SELECTION (KHATABOOK) ================= */}
        {step === 1 && (
          <div className="flex flex-col h-full bg-white dark:bg-slate-950">
            <div className="bg-gradient-to-r from-indigo-600 to-violet-600 text-white p-4 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <BookUser className="h-5 w-5" />
                <h3 className="font-semibold text-base">Select Customer</h3>
                <Badge className="bg-white/20 text-white text-[10px] border-0">{shopkeepers.length}</Badge>
              </div>
              <Button variant="ghost" size="icon" className="text-white hover:bg-white/20 h-8 w-8" onClick={onClose}>
                <X className="h-5 w-5" />
              </Button>
            </div>
            
            <div className="p-3 border-b shrink-0">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search by name or phone..."
                  value={phonebookSearch}
                  onChange={(e) => setPhonebookSearch(e.target.value)}
                  className="pl-10"
                  autoFocus
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto divide-y">
              {(() => {
                const filtered = shopkeepers
                  .filter(sk => {
                    if (!phonebookSearch) return true;
                    const q = phonebookSearch.toLowerCase();
                    const nameMatch = (sk.name || '').toLowerCase().includes(q);
                    const phoneDigits = phonebookSearch.replace(/\D/g, '');
                    const phoneMatch = phoneDigits.length > 0 && (sk.contact || '').replace(/\D/g, '').includes(phoneDigits);
                    return nameMatch || phoneMatch;
                  })
                  .sort((a, b) => (a.name || '').localeCompare(b.name || ''));

                if (filtered.length === 0) {
                  return (
                    <div className="p-8 text-center text-muted-foreground">
                      <BookUser className="h-10 w-10 mx-auto mb-2 opacity-30" />
                      <p className="text-sm">No customers found{phonebookSearch ? ` for "${phonebookSearch}"` : ''}</p>
                    </div>
                  );
                }

                return filtered.map((sk) => (
                  <div
                    key={sk.id}
                    className="p-4 hover:bg-indigo-50 dark:hover:bg-indigo-900/20 cursor-pointer transition-colors"
                    onClick={() => {
                      selectCustomer(sk);
                      setStep(2);
                    }}
                  >
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-10 rounded-full bg-gradient-to-br from-indigo-400 to-violet-500 flex items-center justify-center shrink-0">
                        <span className="text-white font-bold text-sm">{(sk.name || '?')[0].toUpperCase()}</span>
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-sm truncate">{sk.name}</p>
                        <p className="text-xs text-muted-foreground font-mono">{sk.contact || 'No phone'}</p>
                      </div>
                      <div className="text-right shrink-0">
                        {sk.address && <Badge variant="outline" className="text-[10px]">{sk.address}</Badge>}
                      </div>
                    </div>
                  </div>
                ));
              })()}
            </div>
            
            <div className="p-3 border-t text-center text-xs text-muted-foreground shrink-0 flex justify-between items-center">
              <span>Tap a customer to select • {shopkeepers.length} total</span>
              <Button variant="ghost" size="sm" onClick={() => { selectCustomer({ id: "guest", name: "Guest Customer", contact: "" }); setStep(2); }}>Skip (Guest)</Button>
            </div>
          </div>
        )}

        {/* ================= STEP 2: PRODUCT BOOK ================= */}
        {step === 2 && (
          <div className="flex flex-col h-full bg-white dark:bg-slate-950">
            <div className="bg-gradient-to-r from-blue-600 to-indigo-600 text-white p-4 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <Button variant="ghost" size="icon" className="text-white hover:bg-white/20 h-8 w-8 -ml-2" onClick={() => setStep(1)}>
                  <ArrowLeft className="h-5 w-5" />
                </Button>
                <Package className="h-5 w-5" />
                <h3 className="font-semibold text-base">Select Products</h3>
                <Badge className="bg-white/20 text-white text-[10px] border-0">{items.length} Selected</Badge>
              </div>
              <Button 
                variant="secondary" 
                size="sm" 
                className="bg-white text-blue-600 hover:bg-blue-50 font-semibold" 
                onClick={() => setStep(3)}
              >
                Done
              </Button>
            </div>

            <div className="p-2 border-b shrink-0 flex gap-2">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search products..."
                  value={productBookSearch}
                  onChange={(e) => setProductBookSearch(e.target.value)}
                  className="pl-9 h-10"
                  autoFocus
                />
              </div>
              <Select value={productBookCategory} onValueChange={setProductBookCategory}>
                <SelectTrigger className="w-[140px] h-10">
                  <SelectValue placeholder="Category" />
                </SelectTrigger>
                <SelectContent position="popper" side="bottom" className="z-[100]">
                  <SelectItem value="all">All Categories</SelectItem>
                  {categoriesList.map(cat => (
                    <SelectItem key={cat.id || cat._id} value={cat.id || cat._id}>{cat.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex-1 overflow-y-auto p-2">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {(() => {
                  const filtered = products.filter(p => {
                    const matchesSearch = p.name?.toLowerCase().includes(productBookSearch.toLowerCase());
                    const matchesCat = productBookCategory === "all" || p.category_id === productBookCategory;
                    return matchesSearch && matchesCat && p.is_active !== false && p.status !== "inactive";
                  });

                  if (filtered.length === 0) {
                    return (
                      <div className="col-span-full p-8 text-center text-muted-foreground">
                        <Package className="h-10 w-10 mx-auto mb-2 opacity-30" />
                        <p className="text-sm">No products found</p>
                      </div>
                    );
                  }

                  return filtered.map(product => {
                    const isSelected = items.some(i => i.productId === product.id);
                    // Find actual category name using the category_id
                    const catName = categoriesList.find(c => c.id === product.category_id || c._id === product.category_id)?.name;
                    return (
                      <div
                        key={product.id}
                        onClick={() => {
                          if (isSelected) {
                            removeItem(product.id);
                          } else {
                            addItem(product);
                          }
                        }}
                        className={`p-3 border rounded-xl cursor-pointer transition-all ${
                          isSelected 
                            ? "border-blue-500 bg-blue-50 dark:bg-blue-900/20 ring-1 ring-blue-500" 
                            : "hover:border-blue-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                        }`}
                      >
                        <div className="flex justify-between items-start mb-1">
                          <p className="font-semibold text-sm flex-1">{product.name}</p>
                          <div className="ml-2">
                            {isSelected && <Badge className="bg-blue-500">Selected</Badge>}
                          </div>
                        </div>
                        <div className="flex justify-between items-center text-xs text-muted-foreground">
                          <span>{catName || "Uncategorized"}</span>
                          <span className="font-medium text-slate-900 dark:text-slate-100">{formatCurrency(product.selling_price || product.price)}</span>
                        </div>
                      </div>
                    );
                  });
                })()}
              </div>
            </div>
            
            <div className="p-3 border-t bg-slate-50 dark:bg-slate-900 shrink-0 flex justify-between items-center">
              <div className="text-sm">
                <span className="text-muted-foreground">Subtotal: </span>
                <span className="font-bold text-lg">{formatCurrency(subtotal)}</span>
              </div>
              <Button onClick={() => setStep(3)}>Next →</Button>
            </div>
          </div>
        )}

        {/* ================= STEP 3: RETURN BOOK ================= */}
        {step === 3 && (
          <div className="flex flex-col h-full bg-white dark:bg-slate-950">
            <div className="bg-gradient-to-r from-orange-500 to-red-500 text-white p-4 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <Button variant="ghost" size="icon" className="text-white hover:bg-white/20 h-8 w-8 -ml-2" onClick={() => setStep(2)}>
                  <ArrowLeft className="h-5 w-5" />
                </Button>
                <RotateCcw className="h-5 w-5" />
                <h3 className="font-semibold text-base">Select Returns (Optional)</h3>
                <Badge className="bg-white/20 text-white text-[10px] border-0">{returnItems.length} Selected</Badge>
              </div>
              <Button 
                variant="secondary" 
                size="sm" 
                className="bg-white text-orange-600 hover:bg-orange-50 font-semibold" 
                onClick={() => setStep(4)}
              >
                Done
              </Button>
            </div>

            <div className="p-2 border-b shrink-0 flex gap-2">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search products to return..."
                  value={productBookSearch}
                  onChange={(e) => setProductBookSearch(e.target.value)}
                  className="pl-9 h-10"
                />
              </div>
              <Select value={productBookCategory} onValueChange={setProductBookCategory}>
                <SelectTrigger className="w-[140px] h-10">
                  <SelectValue placeholder="Category" />
                </SelectTrigger>
                <SelectContent position="popper" side="bottom" className="z-[100]">
                  <SelectItem value="all">All Categories</SelectItem>
                  {categoriesList.map(cat => (
                    <SelectItem key={cat.id || cat._id} value={cat.id || cat._id}>{cat.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex-1 overflow-y-auto p-2 bg-orange-50/30 dark:bg-orange-950/10">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {(() => {
                  const filtered = products.filter(p => {
                    const matchesSearch = p.name?.toLowerCase().includes(productBookSearch.toLowerCase());
                    const matchesCat = productBookCategory === "all" || p.category_id === productBookCategory;
                    return matchesSearch && matchesCat && p.is_active !== false && p.status !== "inactive";
                  });

                  if (filtered.length === 0) {
                    return (
                      <div className="col-span-full p-8 text-center text-muted-foreground">
                        <RotateCcw className="h-10 w-10 mx-auto mb-2 opacity-30 text-orange-300" />
                        <p className="text-sm">No products found</p>
                      </div>
                    );
                  }

                  return filtered.map(product => {
                    const isSelected = returnItems.some(i => i.productId === product.id);
                    const catName = categoriesList.find(c => c.id === product.category_id || c._id === product.category_id)?.name;
                    return (
                      <div
                        key={product.id}
                        onClick={() => {
                          if (isSelected) {
                            removeReturnItem(product.id);
                          } else {
                            const price = product.selling_price || product.price || 0;
                            setReturnItems([...returnItems, {
                              productId: product.id,
                              productName: product.name,
                              quantity: 1,
                              amount: price,
                              originalPrice: price
                            }]);
                          }
                        }}
                        className={`p-3 border rounded-xl cursor-pointer transition-all ${
                          isSelected 
                            ? "border-orange-500 bg-orange-50 dark:bg-orange-900/20 ring-1 ring-orange-500" 
                            : "hover:border-orange-300 hover:bg-orange-50/50 dark:hover:bg-orange-900/10"
                        }`}
                      >
                        <div className="flex justify-between items-start mb-1">
                          <p className="font-semibold text-sm flex-1 text-orange-950 dark:text-orange-100">{product.name}</p>
                          <div className="ml-2">
                            {isSelected && <Badge className="bg-orange-500 hover:bg-orange-600">Selected</Badge>}
                          </div>
                        </div>
                        <div className="flex justify-between items-center text-xs text-muted-foreground">
                          <span>{catName || "Uncategorized"}</span>
                          <span className="font-medium text-orange-700 dark:text-orange-300">{formatCurrency(product.selling_price || product.price)}</span>
                        </div>
                      </div>
                    );
                  });
                })()}
              </div>
            </div>
            
            <div className="p-3 border-t bg-slate-50 dark:bg-slate-900 shrink-0 flex justify-between items-center">
              <div className="text-sm">
                <span className="text-muted-foreground">Return Total: </span>
                <span className="font-bold text-lg text-orange-600">-{formatCurrency(returnTotal)}</span>
              </div>
              <Button onClick={() => setStep(4)}>Next →</Button>
            </div>
          </div>
        )}

        {/* ================= STEP 4: PAYMENT DETAILS ================= */}
        {step === 4 && (
          <div className="flex flex-col h-full bg-white dark:bg-slate-950">
            <div className="bg-slate-100 dark:bg-slate-900 p-4 border-b flex items-center gap-3 shrink-0">
              <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => setStep(3)}>
                <ArrowLeft className="h-4 w-4" />
              </Button>
              <div>
                <h3 className="font-bold">Payment Details</h3>
                <p className="text-xs text-muted-foreground">Review items and apply balances</p>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-6">
              {/* Product List */}
              <div className="space-y-3">
                <h4 className="font-medium flex items-center gap-2">
                  <Package className="h-4 w-4" /> Products ({items.length})
                </h4>
                <div className="border rounded-xl divide-y">
                  {items.map((item) => {
                    const product = products.find(p => p.id === item.productId);
                    return (
                    <div key={item.productId} className="p-3 flex items-center justify-between gap-4">
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <p className="font-semibold text-sm">{item.productName}</p>
                          {product && <span className="text-[10px] text-muted-foreground bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded-full">Stock: {product.current_stock}</span>}
                        </div>
                        <div className="flex items-center gap-2 mt-1">
                          {editingPrice === item.productId ? (
                            <div className="flex items-center gap-1">
                              <Input
                                type="number"
                                value={tempPrice}
                                onChange={(e) => setTempPrice(e.target.value)}
                                onWheel={(e) => {
                                  e.preventDefault();
                                  const val = Number(tempPrice) || 0;
                                  setTempPrice(Math.max(1, val + (e.deltaY < 0 ? 1 : -1)).toString());
                                }}
                                onTouchStart={(e) => handleTouchStart(e, Number(tempPrice) || 0)}
                                onTouchMove={(e) => handleTouchMove(e, (val) => setTempPrice(val.toString()))}
                                onTouchEnd={handleTouchEnd}
                                style={{ touchAction: 'none' }}
                                className="h-6 w-20 text-xs p-1 touch-none"
                                autoFocus
                              />
                              <Button size="icon" variant="ghost" className="h-6 w-6 text-green-600" onClick={() => savePrice(item.productId)}><Check className="h-4 w-4" /></Button>
                              <Button size="icon" variant="ghost" className="h-6 w-6 text-red-600" onClick={() => setEditingPrice(null)}><X className="h-4 w-4" /></Button>
                            </div>
                          ) : (
                            <div className="text-xs text-muted-foreground flex items-center gap-1">
                              {formatCurrency(item.price)}
                              <button onClick={() => { setEditingPrice(item.productId); setTempPrice(item.price.toString()); }} className="text-indigo-600 hover:text-indigo-800"><Edit2 className="h-3 w-3" /></button>
                            </div>
                          )}
                          <span className="text-xs text-muted-foreground">×</span>
                          <Input
                            type="number"
                            min="1"
                            value={item.quantity}
                            onChange={(e) => {
                              const parsed = parseInt(e.target.value)
                              if (!isNaN(parsed) && parsed > 0) {
                                updateItemQuantity(item.productId, parsed)
                              } else if (e.target.value === "") {
                                updateItemQuantity(item.productId, "")
                              }
                            }}
                            onWheel={(e) => {
                              e.preventDefault();
                              const current = Number(item.quantity) || 0;
                              const delta = e.deltaY < 0 ? 1 : -1;
                              const next = Math.max(1, current + delta);
                              updateItemQuantity(item.productId, next);
                            }}
                            onTouchStart={(e) => handleTouchStart(e, Number(item.quantity) || 0)}
                            onTouchMove={(e) => handleTouchMove(e, (val) => updateItemQuantity(item.productId, val))}
                            onTouchEnd={handleTouchEnd}
                            style={{ touchAction: 'none' }}
                            className="w-14 h-6 text-xs text-center border-0 p-0 text-indigo-600 font-medium bg-indigo-50/50 touch-none"
                          />
                        </div>
                      </div>
                      <span className="font-semibold text-sm w-20 text-right">{formatCurrency(item.total)}</span>
                    </div>
                    )
                  })}
                </div>
              </div>

              {/* Returns List */}
              {returnItems.length > 0 && (
                <div className="space-y-3">
                  <h4 className="font-medium flex items-center gap-2 text-orange-700">
                    <RotateCcw className="h-4 w-4" /> Returns ({returnItems.length})
                  </h4>
                  <div className="border rounded-xl divide-y border-orange-200">
                    {returnItems.map((returnItem) => (
                      <div key={returnItem.productId} className="p-3 flex items-center justify-between gap-4 bg-orange-50/30">
                        <div className="flex-1">
                          <p className="font-semibold text-sm text-orange-950">{returnItem.productName}</p>
                          <div className="flex items-center gap-2 mt-1">
                            {editingReturnPrice === returnItem.productId ? (
                              <div className="flex items-center gap-1">
                                <Input
                                  type="number"
                                  value={tempReturnPrice}
                                  onChange={(e) => setTempReturnPrice(e.target.value)}
                                  onWheel={(e) => {
                                    e.preventDefault();
                                    const val = Number(tempReturnPrice) || 0;
                                    setTempReturnPrice(Math.max(1, val + (e.deltaY < 0 ? 1 : -1)).toString());
                                  }}
                                  onTouchStart={(e) => handleTouchStart(e, Number(tempReturnPrice) || 0)}
                                  onTouchMove={(e) => handleTouchMove(e, (val) => setTempReturnPrice(val.toString()))}
                                  onTouchEnd={handleTouchEnd}
                                  style={{ touchAction: 'none' }}
                                  className="h-6 w-20 text-xs p-1 touch-none"
                                  autoFocus
                                />
                                <Button size="icon" variant="ghost" className="h-6 w-6 text-green-600" onClick={() => saveReturnPrice(returnItem.productId, Number(returnItem.quantity) || 0)}><Check className="h-4 w-4" /></Button>
                                <Button size="icon" variant="ghost" className="h-6 w-6 text-red-600" onClick={() => setEditingReturnPrice(null)}><X className="h-4 w-4" /></Button>
                              </div>
                            ) : (
                              <div className="text-xs text-orange-700/80 flex items-center gap-1">
                                {formatCurrency(returnItem.amount / (Number(returnItem.quantity) || 1))}
                                <button onClick={() => { setEditingReturnPrice(returnItem.productId); setTempReturnPrice((returnItem.amount / (Number(returnItem.quantity) || 1)).toString()); }} className="text-orange-600 hover:text-orange-800"><Edit2 className="h-3 w-3" /></button>
                              </div>
                            )}
                            <span className="text-xs text-orange-700/80">×</span>
                            <Input
                              type="number"
                              min="1"
                              value={returnItem.quantity}
                              onChange={(e) => {
                                const parsed = parseInt(e.target.value)
                                const price = returnItem.amount / (Number(returnItem.quantity) || 1);
                                if (!isNaN(parsed) && parsed > 0) {
                                  const newItems = [...returnItems];
                                  const idx = newItems.findIndex(r => r.productId === returnItem.productId);
                                  if (idx !== -1) {
                                    newItems[idx].quantity = parsed;
                                    newItems[idx].amount = price * parsed;
                                    setReturnItems(newItems);
                                  }
                                } else if (e.target.value === "") {
                                  const newItems = [...returnItems];
                                  const idx = newItems.findIndex(r => r.productId === returnItem.productId);
                                  if (idx !== -1) {
                                    newItems[idx].quantity = "";
                                    newItems[idx].amount = 0;
                                    setReturnItems(newItems);
                                  }
                                }
                              }}
                              onWheel={(e) => {
                                e.preventDefault();
                                const current = Number(returnItem.quantity) || 0;
                                const delta = e.deltaY < 0 ? 1 : -1;
                                const next = Math.max(1, current + delta);
                                const price = returnItem.amount / (Number(returnItem.quantity) || 1);
                                const newItems = [...returnItems];
                                const idx = newItems.findIndex(r => r.productId === returnItem.productId);
                                if (idx !== -1) {
                                  newItems[idx].quantity = next;
                                  newItems[idx].amount = price * next;
                                  setReturnItems(newItems);
                                }
                              }}
                              onTouchStart={(e) => handleTouchStart(e, Number(returnItem.quantity) || 0)}
                              onTouchMove={(e) => {
                                handleTouchMove(e, (next) => {
                                  const price = returnItem.amount / (Number(returnItem.quantity) || 1);
                                  const newItems = [...returnItems];
                                  const idx = newItems.findIndex(r => r.productId === returnItem.productId);
                                  if (idx !== -1) {
                                    newItems[idx].quantity = next;
                                    newItems[idx].amount = price * next;
                                    setReturnItems(newItems);
                                  }
                                })
                              }}
                              onTouchEnd={handleTouchEnd}
                              style={{ touchAction: 'none' }}
                              className="w-14 h-6 text-xs text-center border-0 p-0 text-orange-600 font-medium bg-orange-50/50 touch-none"
                            />
                          </div>
                        </div>
                        <span className="font-semibold text-sm w-20 text-right text-orange-800">-{formatCurrency(returnItem.amount)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Udhaar / Advance Toggle */}
              {(() => {
                const matchedShopkeeper = shopkeepers.find(
                  (sk) => sk.name?.toLowerCase() === customerName?.toLowerCase() || sk.contact === customerPhone
                )
                const existingBalance = matchedShopkeeper?.current_balance || 0
                
                if (existingBalance !== 0) {
                  return (
                    <div className={`p-4 rounded-xl border ${existingBalance > 0 ? 'bg-amber-50/50 border-amber-200' : 'bg-blue-50/50 border-blue-200'}`}>
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <p className={`font-semibold text-sm ${existingBalance > 0 ? 'text-amber-900' : 'text-blue-900'}`}>
                            {existingBalance > 0 ? 'Existing Udhaar (Pending Balance)' : 'Existing Advance'}
                          </p>
                          <p className={`text-xl font-bold mt-1 ${existingBalance > 0 ? 'text-amber-700' : 'text-blue-700'}`}>
                            {formatCurrency(Math.abs(existingBalance))}
                          </p>
                        </div>
                        <div className="flex items-center space-x-2">
                          <input 
                            type="checkbox" 
                            id="applyBalance" 
                            className="w-5 h-5 rounded border-gray-300 text-indigo-600 focus:ring-indigo-600"
                            checked={applyPreviousBalance}
                            onChange={(e) => setApplyPreviousBalance(e.target.checked)}
                          />
                          <Label htmlFor="applyBalance" className="text-sm cursor-pointer">
                            Apply to Bill
                          </Label>
                        </div>
                      </div>
                    </div>
                  )
                }
                return null;
              })()}

              <div className="bg-slate-100 dark:bg-slate-800 p-4 rounded-xl border mb-4">
                <div className="flex justify-between items-center text-lg font-bold">
                  <span>Grand Total:</span>
                  <span className="text-indigo-600 dark:text-indigo-400">
                    {(() => {
                      const matchedShopkeeper = shopkeepers.find(
                        (sk) => sk.name?.toLowerCase() === customerName?.toLowerCase() || sk.contact === customerPhone
                      )
                      const existingBalance = matchedShopkeeper?.current_balance || 0
                      const appliedBal = applyPreviousBalance ? existingBalance : 0
                      return formatCurrency(total + appliedBal)
                    })()}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="discount">Discount ({settings.currency})</Label>
                  <Input
                    id="discount"
                    type="number"
                    min="0"
                    value={discount}
                    onChange={(e) => setDiscount(e.target.value === "" ? "" : Number.parseFloat(e.target.value))}
                    placeholder="Enter discount amount"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="amountReceived">Amount Received ({settings.currency})</Label>
                  <Input
                    id="amountReceived"
                    type="number"
                    min="0"
                    value={amountReceived}
                    onChange={(e) => setAmountReceived(e.target.value === "" ? "" : Number.parseFloat(e.target.value))}
                    placeholder="Enter amount received"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="notes">Notes (Optional)</Label>
                <Textarea
                  id="notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Add any additional notes..."
                  rows={2}
                />
              </div>
            </div>
            
            <div className="p-4 border-t bg-slate-50 dark:bg-slate-900 shrink-0">
              <Button className="w-full h-12 text-base" onClick={() => setStep(5)}>Next: Confirm →</Button>
            </div>
          </div>
        )}

        {/* ================= STEP 5: CONFIRM ================= */}
        {step === 5 && (
          <div className="flex flex-col h-full bg-slate-50 dark:bg-slate-950">
            <div className="bg-white dark:bg-slate-900 p-4 border-b flex items-center gap-3 shrink-0 shadow-sm z-10">
              <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => setStep(4)}>
                <ArrowLeft className="h-4 w-4" />
              </Button>
              <div className="flex-1 text-center pr-8">
                <h3 className="font-bold">Review Receipt</h3>
                <p className="text-xs text-muted-foreground">Finalize the transaction</p>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 flex justify-center">
              {/* Receipt Preview Paper */}
              <div className="bg-white dark:bg-slate-900 w-full max-w-md rounded-lg shadow-lg border p-6 space-y-6 relative overflow-hidden">
                {/* Decorative top edge */}
                <div className="absolute top-0 left-0 right-0 h-2 bg-indigo-600"></div>
                
                <div className="text-center space-y-1 pt-2">
                  <ReceiptText className="h-10 w-10 mx-auto text-indigo-200 dark:text-indigo-800 mb-2" />
                  <h2 className="text-xl font-bold uppercase tracking-widest">Receipt Preview</h2>
                  <p className="text-sm text-muted-foreground">Receipt Preview</p>
                </div>

                <div className="border-t border-b py-3 text-sm flex justify-between">
                  <div>
                    <p className="text-muted-foreground text-xs">Customer</p>
                    <p className="font-semibold">{customerName || 'Guest'}</p>
                    <p className="text-muted-foreground">{customerPhone}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-muted-foreground text-xs">Date</p>
                    <p className="font-semibold">{new Date().toLocaleDateString()}</p>
                  </div>
                </div>

                <div>
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b text-muted-foreground text-xs uppercase tracking-wider">
                        <th className="text-left pb-2 font-medium">Item</th>
                        <th className="text-center pb-2 font-medium">Qty</th>
                        <th className="text-right pb-2 font-medium">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {items.map(item => (
                        <tr key={item.productId}>
                          <td className="py-2 pr-2">
                            <p className="font-medium">{item.productName}</p>
                            <p className="text-xs text-muted-foreground">{formatCurrency(item.price)}</p>
                          </td>
                          <td className="py-2 text-center">{item.quantity}</td>
                          <td className="py-2 text-right font-medium">{formatCurrency(item.total)}</td>
                        </tr>
                      ))}
                      {returnItems.map(item => (
                        <tr key={`ret-${item.productId}`} className="text-orange-700 dark:text-orange-400">
                          <td className="py-2 pr-2">
                            <p className="font-medium">Return: {item.productName}</p>
                            <p className="text-xs opacity-70">{formatCurrency(item.amount / (Number(item.quantity) || 1))}</p>
                          </td>
                          <td className="py-2 text-center">{item.quantity}</td>
                          <td className="py-2 text-right font-medium">-{formatCurrency(item.amount)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="border-t pt-4 space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Subtotal</span>
                    <span>{formatCurrency(subtotal)}</span>
                  </div>
                  {returnTotal > 0 && (
                    <div className="flex justify-between text-sm text-orange-600">
                      <span>Returns</span>
                      <span>-{formatCurrency(returnTotal)}</span>
                    </div>
                  )}
                  {Number(discount) > 0 && (
                    <div className="flex justify-between text-sm text-green-600">
                      <span>Discount</span>
                      <span>-{formatCurrency(Number(discount))}</span>
                    </div>
                  )}
                  
                  {(() => {
                    const matchedShopkeeper = shopkeepers.find(
                      (sk) => sk.name?.toLowerCase() === customerName?.toLowerCase() || sk.contact === customerPhone
                    )
                    const existingBalance = matchedShopkeeper?.current_balance || 0
                    
                    if (applyPreviousBalance && existingBalance !== 0) {
                      return (
                        <div className={`flex justify-between text-sm ${existingBalance > 0 ? 'text-amber-600' : 'text-blue-600'}`}>
                          <span>{existingBalance > 0 ? 'Old Udhaar Added' : 'Old Advance Applied'}</span>
                          <span>{existingBalance > 0 ? '+' : ''}{formatCurrency(existingBalance)}</span>
                        </div>
                      )
                    }
                    return null
                  })()}

                  <div className="flex justify-between items-center pt-2 border-t mt-2">
                    <span className="font-bold">Grand Total</span>
                    <span className="font-bold text-lg text-indigo-600 dark:text-indigo-400">
                      {(() => {
                        const matchedShopkeeper = shopkeepers.find(
                          (sk) => sk.name?.toLowerCase() === customerName?.toLowerCase() || sk.contact === customerPhone
                        )
                        const existingBalance = matchedShopkeeper?.current_balance || 0
                        const appliedBal = applyPreviousBalance ? existingBalance : 0
                        return formatCurrency(total + appliedBal)
                      })()}
                    </span>
                  </div>
                </div>

                {amountReceived !== "" && (
                  <div className="bg-slate-50 dark:bg-slate-800 rounded-lg p-3 flex justify-between items-center text-sm border">
                    <span className="font-medium">Amount Received</span>
                    <span className="font-bold text-green-600 dark:text-green-400">{formatCurrency(Number(amountReceived))}</span>
                  </div>
                )}
              </div>
            </div>
            
            <div className="p-4 bg-white dark:bg-slate-900 border-t shrink-0 flex gap-3 shadow-[0_-10px_40px_rgba(0,0,0,0.05)]">
              <Button variant="outline" className="flex-1 h-12" onClick={onClose} disabled={isSubmitting}>
                Cancel
              </Button>
              <Button 
                className="flex-[2] h-12 text-base font-bold bg-indigo-600 hover:bg-indigo-700" 
                onClick={handleSubmit} 
                disabled={isSubmitting}
              >
                {isSubmitting ? "Creating..." : "Create Receipt"}
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

async function generateReceiptNumber(): Promise<string> {
  // Offline-friendly receipt number generation
  const timestamp = Date.now().toString().slice(-6);
  const random = Math.floor(Math.random() * 1000).toString().padStart(3, '0');
  return `RCP${timestamp}${random}`;
}

async function validateStock(items: { productId: number; quantity: number }[]) {
  try {
    console.log("[v0] Validating stock for items:", items)

    const { getProducts } = await import("@/lib/database")

    // ALWAYS fetch fresh data from server for stock validation — offline cache may be stale
    const dbProducts = await getProducts()

    console.log("[v0] Available products for validation (fresh from server):", dbProducts.length)
    const invalidItems: string[] = []

    for (const item of items) {
      const product = dbProducts.find((p: any) => p.id === item.productId)
      console.log("[v0] Checking product:", item.productId, "found:", !!product, "stock:", product?.current_stock)

      if (!product || (product.current_stock || 0) < item.quantity) {
        invalidItems.push(product?.name || "Unknown Product")
      }
    }

    console.log("[v0] Stock validation result:", { isValid: invalidItems.length === 0, invalidItems })
    return {
      isValid: invalidItems.length === 0,
      invalidItems,
    }
  } catch (error) {
    console.error("[v0] Stock validation error:", error)
    // On network error, allow the receipt to proceed — server will do its own stock check
    return { isValid: true, invalidItems: [] }
  }
}
