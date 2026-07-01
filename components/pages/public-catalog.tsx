"use client"

import { useState, useEffect } from "react"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { ShoppingCart, Plus, Minus, X, Search, Menu, User, LogOut, LayoutGrid, TrendingUp, Star, ChevronLeft, ChevronRight, PackageOpen, Receipt, PlayCircle, CheckCircle2 } from "lucide-react"
import { useToast } from "@/hooks/use-toast"
import { addToCart, getCartItems, updateCartItemQuantity, removeFromCart } from "@/lib/database"
import { useAuth } from "@/components/auth/auth-provider"
import { useRouter } from "next/navigation"
import { useQuery, useMutation } from "convex/react"
import { useSecureQuery, useSecureMutation } from "@/lib/auth/convex-auth"
import { api } from "@convex/_generated/api"
import { OrderHistoryModal } from "@/components/modals/order-history-modal"
import { useSettings } from "@/components/settings-provider"
import type { Deal } from "@/components/pages/deals"

export function PublicCatalog() {
  const { formatCurrency, settings } = useSettings();

  const [products, setProducts] = useState<any[]>([])
  const [categories, setCategories] = useState<any[]>([])
  const [cartItems, setCartItems] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [syncManager, setSyncManager] = useState<any>(null)
  const [searchQuery, setSearchQuery] = useState("")
  const [selectedCategory, setSelectedCategory] = useState("all")
  const [sortBy, setSortBy] = useState("featured")
  const [selectedProduct, setSelectedProduct] = useState<any>(null)
  const [showCart, setShowCart] = useState(false)
  const [customerName, setCustomerName] = useState("")
  const [customerPhone, setCustomerPhone] = useState("")
  const [showProfileMenu, setShowProfileMenu] = useState(false)
  const [showHistory, setShowHistory] = useState(false)
  const [showCategoryMenu, setShowCategoryMenu] = useState(false)
  const activeDeals = useSecureQuery(api.queries.deals.getActiveDeals, {}) || []
  // State for image swiping in product modal
  const [currentImageIndex, setCurrentImageIndex] = useState(0)
  const [touchStart, setTouchStart] = useState<number | null>(null)
  const [touchEnd, setTouchEnd] = useState<number | null>(null)
  
  const [sessionId] = useState(() => {
    if (typeof window !== "undefined") {
      const stored = localStorage.getItem("cart_session_id")
      if (stored) return stored
    }
    const newSession = `session_${Date.now()}_${Math.random()}`
    if (typeof window !== "undefined") {
      localStorage.setItem("cart_session_id", newSession)
    }
    return newSession
  })

  const { toast } = useToast()
  const { profile, user, signOut } = useAuth()
  const router = useRouter()
  const createCheckoutMut = useSecureMutation(api.mutations.checkout.createCheckout)

  useEffect(() => {
    // Always sync name/phone from the auth state whenever it loads
    const name = user?.name || (profile as any)?.name || ""
    const phone = (user?.phone as string) || (profile as any)?.phone || ""
    if (name) setCustomerName(name)
    if (phone) setCustomerPhone(phone)
  }, [user, profile])

  useEffect(() => {
    const loadSyncManager = async () => {
      try {
        const { offlineStorage } = await import("@/lib/offline-storage")
        await offlineStorage.init()
        
        const { syncManager: sm } = await import("@/lib/sync-manager")
        
        if (navigator.onLine) {
          await sm.syncFromServer()
        }
        
        setSyncManager(sm)
      } catch (error) {
        console.error("Error loading syncManager:", error)
        setSyncManager(null)
      }
    }
    loadSyncManager()
  }, [])

  useEffect(() => {
    if (syncManager !== undefined) {
      loadData()
    }
  }, [syncManager])

  const loadData = async () => {
    try {
      setLoading(true)
      const [catalogProducts, catalogCategories, cartData] = await Promise.all([
        syncManager ? syncManager.getProducts() : [],
        syncManager ? syncManager.getCategories() : [],
        getCartItems(sessionId),
      ])

      const validProducts = (catalogProducts || []).filter(
        (product: any) =>
          product.id &&
          product.name &&
          product.is_active !== false &&
          typeof product.current_stock === "number" &&
          product.current_stock >= 0,
      )

      setProducts(validProducts)
      setCategories(catalogCategories || [])
      setCartItems(cartData || [])
    } catch (error) {
      toast({ title: "Error", description: "Failed to load catalog data", variant: "destructive" })
    } finally {
      setLoading(false)
    }
  }

  const getProductPrice = (product: any): { price: number; activeDeal: Deal | null; originalPrice: number } => {
    let price = Number(product?.selling_price || product?.price || 0);
    const originalPrice = price;
    let activeDeal = null;
    
    if (activeDeals && activeDeals.length > 0) {
      const prodId = product?.id || product?._id;
      for (const deal of activeDeals) {
        if (deal.productIds.includes(prodId)) {
          price = price * (1 - (deal.discountPercent / 100));
          activeDeal = deal;
          break; // apply first matched deal
        }
      }
    }
    
    return { price, activeDeal, originalPrice };
  };

  const handleAddToCart = async (product: any, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    try {
      const currentStock = Number(product.current_stock) || 0
      if (currentStock <= 0) {
        toast({ title: "Out of Stock", description: `${product.name} is out of stock.`, variant: "destructive" })
        return
      }

      const existingCartItem = cartItems.find((item) => item.product_id === product.id)
      const currentCartQuantity = existingCartItem ? existingCartItem.quantity : 0

      if (currentStock <= currentCartQuantity) {
        toast({ title: "Limit Reached", description: `Only ${currentStock} available.`, variant: "destructive" })
        return
      }

      const newQuantity = currentCartQuantity + 1
      let updatedCartItems = [];
      if (existingCartItem) {
        updatedCartItems = cartItems.map((item) => item.product_id === product.id ? { ...item, quantity: newQuantity } : item)
      } else {
        updatedCartItems = [...cartItems, { id: `temp_${Date.now()}`, product_id: product.id, quantity: 1, product }]
      }
      setCartItems(updatedCartItems)
      localStorage.setItem(`cart_${sessionId}`, JSON.stringify(updatedCartItems))

      toast({ title: "Added to Cart! 🛒", description: `${product.name} added.`, duration: 2000 })
    } catch (error: any) {
      toast({ title: "Cannot Add to Cart", description: error.message || "Failed to add item", variant: "destructive" })
    }
  }

  const updateCartQuantity = async (cartItemId: string, newQuantity: number) => {
    try {
      let updatedCartItems = [];
      if (newQuantity <= 0) {
        updatedCartItems = cartItems.filter((item) => item.id !== cartItemId)
      } else {
        updatedCartItems = cartItems.map((item) => item.id === cartItemId ? { ...item, quantity: newQuantity } : item)
      }
      
      setCartItems(updatedCartItems)
      localStorage.setItem(`cart_${sessionId}`, JSON.stringify(updatedCartItems))
    } catch (error: any) {
      toast({ title: "Error", description: "Failed to update cart", variant: "destructive" })
    }
  }

  const cartTotal = cartItems.reduce((sum, item) => sum + item.quantity * (getProductPrice(item.product).price), 0)
  const cartItemCount = cartItems.reduce((sum, item) => sum + item.quantity, 0)

  const generateCheckoutPayload = (items: any[]) => {
    if (typeof window === "undefined") return "";
    const orderData = {
      n: customerName || "Customer",
      p: customerPhone || "",
      i: items.map(item => ({
        id: item.product_id || item.product?.id || item.product?._id,
        nm: item.product?.name?.substring(0, 25),
        pr: getProductPrice(item.product).price,
        q: item.quantity
      }))
    };
    return btoa(encodeURIComponent(JSON.stringify(orderData)));
  }

  const handleWhatsAppBuyNow = async (product: any, quantity: number = 1) => {
    if (!customerName || !customerPhone) {
      toast({ title: "Contact Info Required", description: "Please enter your Name and Phone Number in the Cart to proceed.", variant: "destructive" });
      handleAddToCart(product);
      setShowCart(true);
      return;
    }

    const phoneNumber = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "+923000000000";
    const { price, activeDeal } = getProductPrice(product);
    const total = price * quantity;
    
    // Generate checkout URL
    const singleCartItem = [{
      product_id: product.id || product._id,
      product: product,
      quantity: quantity
    }];
    
    // Generate old Base64 payload, save it offline by linking to a random shortId
    const b64Payload = generateCheckoutPayload(singleCartItem);
    const shortId = Math.random().toString(36).substring(2, 10);
    
    // Await the mutation so the record exists when admin opens the link
    try {
      await createCheckoutMut({ shortId, payload: b64Payload, userId: user?.id ? String(user.id) : undefined, customerName, customerPhone });
    } catch (err) {
      console.error("[checkout] Failed to save checkout:", err);
      // Still proceed — the link may not work but WhatsApp message still sends
    }

    const checkoutUrl = `${window.location.origin}/checkout/${shortId}`;
    
    let message = `Hello HZ Shop! I want to buy this product:\n\n*${product.name}*\n`;
    if (activeDeal) {
      message += `Deal Applied: ${activeDeal.name} (${activeDeal.discountPercent}% OFF)\n`;
    }
    message += `Price: ${formatCurrency(price)}\nQuantity: ${quantity}\nTotal: ${formatCurrency(total)}\n\n`;

    message += `Click here to instantly process this order:\n${checkoutUrl}\n\nPlease confirm availability!`;
    const whatsappUrl = `https://wa.me/${phoneNumber.replace(/[^0-9]/g, '')}?text=${encodeURIComponent(message)}`;
    
    // Use window.open with fallback to prevent popup blocker issues
    const win = window.open(whatsappUrl, '_blank');
    if (!win) window.location.href = whatsappUrl;
  };

  const handleWhatsAppCheckout = async () => {
    if (!customerName || !customerPhone) {
      toast({ title: "Contact Info Required", description: "Please enter your Name and Phone Number to checkout.", variant: "destructive" });
      return;
    }

    const phoneNumber = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "+923000000000";
    let message = `Hello HZ Shop! I want to place an order for the following items:\n\n`;
    cartItems.forEach((item) => {
      const { price, activeDeal } = getProductPrice(item.product);
      const dealText = activeDeal ? ` (${activeDeal.name} -${activeDeal.discountPercent}%)` : "";
      message += `🔸 *${item.product?.name}*${dealText}\n   ${item.quantity} x ${formatCurrency(price)} = ${formatCurrency(item.quantity * price)}\n\n`;
    });
    
    // Generate old Base64 payload, save it offline by linking to a random shortId
    const b64Payload = generateCheckoutPayload(cartItems);
    const shortId = Math.random().toString(36).substring(2, 10);
    
    // Await the mutation so the record exists when admin opens the link
    try {
      await createCheckoutMut({ shortId, payload: b64Payload, userId: user?.id ? String(user.id) : undefined, customerName, customerPhone });
    } catch (err) {
      console.error("[checkout] Failed to save checkout:", err);
      // Still proceed — the link may not work but WhatsApp message still sends
    }

    const checkoutUrl = `${window.location.origin}/checkout/${shortId}`;
    
    message += `*Total Order Value: ${formatCurrency(cartTotal)}*\n\n`;

    message += `Click here to instantly process this order:\n${checkoutUrl}\n\nPlease confirm my order!`;
    const whatsappUrl = `https://wa.me/${phoneNumber.replace(/[^0-9]/g, '')}?text=${encodeURIComponent(message)}`;
    
    // Use window.open with fallback to prevent popup blocker issues
    const win = window.open(whatsappUrl, '_blank');
    if (!win) window.location.href = whatsappUrl;

    toast({ title: "Redirecting to WhatsApp", description: "Your order details have been populated." });
    setCartItems([]);
    setShowCart(false);
  };

  const filteredProducts = products.filter((p) => {
    const matchesSearch = (p.name || "").toLowerCase().includes(searchQuery.toLowerCase()) || 
                          (p.description || "").toLowerCase().includes(searchQuery.toLowerCase())
    const matchesCategory = selectedCategory === "all" || p.category_id === selectedCategory
    return matchesSearch && matchesCategory;
  }).sort((a, b) => {
    if (sortBy === "price-low") {
      return getProductPrice(a).price - getProductPrice(b).price;
    }
    if (sortBy === "price-high") {
      return getProductPrice(b).price - getProductPrice(a).price;
    }
    if (sortBy === "popularity" || sortBy === "views" || sortBy === "rating") {
      // Use created_at as a fallback for popularity metrics
      return (b.createdAt || b.created_at || 0) - (a.createdAt || a.created_at || 0);
    }
    // "featured" default (no specific sort)
    return 0;
  });

  // Reset image index when product changes
  useEffect(() => {
    if (selectedProduct) {
      setCurrentImageIndex(0)
    }
  }, [selectedProduct])

  const getSwiperTotal = (prod: any) => {
    if (!prod) return 0;
    const imagesCount = (prod.image_url ? 1 : 0) + (prod.images?.length || 0);
    return imagesCount + (prod.youtube_link ? 1 : 0);
  }

  // Support swiping images
  const nextImage = () => {
    if (selectedProduct) {
      const total = getSwiperTotal(selectedProduct);
      if (total > 0) setCurrentImageIndex((prev) => (prev + 1) % total);
    }
  }

  const prevImage = () => {
    if (selectedProduct) {
      const total = getSwiperTotal(selectedProduct);
      if (total > 0) setCurrentImageIndex((prev) => (prev - 1 + total) % total);
    }
  }

  const onTouchStart = (e: React.TouchEvent) => {
    setTouchEnd(null)
    setTouchStart(e.targetTouches[0].clientX)
  }

  const onTouchMove = (e: React.TouchEvent) => {
    setTouchEnd(e.targetTouches[0].clientX)
  }

  const onTouchEnd = () => {
    if (!touchStart || !touchEnd) return
    const distance = touchStart - touchEnd
    const minSwipeDistance = 50
    if (distance > minSwipeDistance) nextImage()
    else if (distance < -minSwipeDistance) prevImage()
  }

  // Calculate if product is within last 7 days for New Arrivals
  const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const newArrivals = products
    .filter((p) => (p.created_at || p.createdAt || 0) > sevenDaysAgo)
    .sort((a, b) => (b.created_at || b.createdAt || 0) - (a.created_at || a.createdAt || 0))
    .slice(0, 6);

  const topDeals = products.filter(p => p.current_stock > 0 && p.current_stock < 10).slice(0, 4);

  if (loading) {
    return (
      <div className="flex bg-slate-50 min-h-screen w-full items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-blue-600 border-t-transparent mx-auto"></div>
      </div>
    )
  }

  return (
    <>
    <div className="min-h-screen bg-slate-50 relative pb-20">
      
      {/* 1. Alibaba-style Global Header */}
      <header className="bg-white sticky top-0 z-40 border-b border-slate-200 shadow-sm">
        {/* Top Mini Bar */}
        <div className="bg-slate-100 px-4 py-1 text-xs text-slate-500 flex justify-between items-center hidden sm:flex">
          <div>Welcome to HZ Shop Worldwide</div>
          <div className="flex gap-4">
            <span>Help</span>
          </div>
        </div>
        
        {/* Main Nav Area */}
        <div className="container mx-auto px-4 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            {/* Hamburger Categories Menu */}
            <div className="relative">
              <button
                className={`flex items-center justify-center w-10 h-10 rounded-full transition-all duration-200 ${
                  showCategoryMenu 
                    ? "bg-slate-800 text-white shadow-md shadow-slate-200" 
                    : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 hover:border-slate-300 shadow-sm"
                }`}
                onClick={() => setShowCategoryMenu(prev => !prev)}
                aria-label="Categories menu"
              >
                {showCategoryMenu ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
              </button>
              {showCategoryMenu && (
                <>
                  <div className="fixed inset-0 z-40 bg-slate-900/10" onClick={() => setShowCategoryMenu(false)} />
                  <div className="absolute left-0 top-full mt-3 w-64 bg-white rounded-2xl shadow-xl shadow-slate-200/50 border border-slate-100 overflow-hidden z-50 animate-in fade-in slide-in-from-top-2 duration-200">
                    {/* Header */}
                    <div className="px-5 py-4 border-b border-slate-100/80 bg-slate-50/50">
                      <p className="font-semibold text-slate-800 text-[15px] tracking-tight">Categories</p>
                    </div>
                    {/* Category List */}
                    <div className="max-h-[60vh] overflow-y-auto p-2">
                      <button
                        className={`w-full text-left px-3 py-2.5 text-[14px] rounded-xl transition-all duration-150 flex items-center gap-3 ${
                          selectedCategory === "all"
                            ? "bg-slate-800 text-white font-medium shadow-sm"
                            : "text-slate-600 hover:bg-slate-50 hover:text-slate-900 font-medium"
                        }`}
                        onClick={() => { setSelectedCategory("all"); setShowCategoryMenu(false); }}
                      >
                        <LayoutGrid className={`h-4 w-4 ${selectedCategory === "all" ? "text-slate-300" : "text-slate-400"}`} />
                        <span>All Products</span>
                      </button>
                      
                      {categories.length > 0 && <div className="h-px bg-slate-100 my-1 mx-2"></div>}
                      
                      {categories.map((cat) => (
                        <button
                          key={cat.id}
                          className={`w-full text-left px-3 py-2.5 text-[14px] rounded-xl transition-all duration-150 flex items-center justify-between group ${
                            selectedCategory === cat.id
                              ? "bg-slate-800 text-white font-medium shadow-sm"
                              : "text-slate-600 hover:bg-slate-50 hover:text-slate-900 font-medium"
                          }`}
                          onClick={() => { setSelectedCategory(cat.id); setShowCategoryMenu(false); }}
                        >
                          <span className="truncate pr-2">{cat.name}</span>
                          <ChevronRight className={`h-3.5 w-3.5 shrink-0 transition-transform ${
                            selectedCategory === cat.id ? "text-slate-400" : "text-slate-300 group-hover:translate-x-0.5 group-hover:text-slate-400"
                          }`} />
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Logo */}
            <div className="flex items-center gap-2 cursor-pointer" onClick={() => setSelectedCategory("all")}>
              <div className="bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-black text-2xl p-2 rounded-lg leading-none shadow-md">
                HZ
              </div>
              <span className="text-xl font-bold text-slate-800 hidden sm:block">Shop</span>
            </div>
          </div>

          <div className="flex-1 max-w-2xl hidden sm:flex border-2 border-blue-600 rounded-full overflow-hidden focus-within:ring-4 focus-within:ring-blue-600/20 transition-all">
            <div className="bg-slate-50 border-r px-4 flex items-center text-sm font-medium text-slate-600 cursor-pointer">
              Products <ChevronRight className="h-4 w-4 ml-1" />
            </div>
            <input 
              type="text" 
              placeholder="What are you looking for..." 
              className="flex-1 outline-none px-4"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            <button className="bg-blue-600 text-white px-6 hover:bg-blue-700 transition-colors flex items-center font-semibold">
              <Search className="h-5 w-5" />
            </button>
          </div>

          <div className="flex items-center gap-4 sm:gap-6">
            {/* Profile button with dropdown */}
            <div className="relative">
              <button
                className="flex flex-col items-center text-slate-600 hover:text-blue-600"
                onClick={() => setShowProfileMenu(prev => !prev)}
              >
                <div className="w-8 h-8 md:w-9 md:h-9 bg-slate-800 rounded-full flex items-center justify-center text-white font-bold text-sm">
                  {(user?.name || customerName || "U").charAt(0).toUpperCase()}
                </div>
                <span className="text-[10px] font-medium mt-1 hidden sm:block">{user?.name?.split(" ")[0] || customerName || "Account"}</span>
              </button>
              {showProfileMenu && (
                <div
                  className="absolute right-0 top-full mt-2 w-52 bg-white rounded-xl shadow-xl border border-slate-100 overflow-hidden z-50"
                  onMouseLeave={() => setShowProfileMenu(false)}
                >
                  <div className="px-4 py-3 border-b border-slate-100 bg-slate-50">
                    <p className="font-semibold text-slate-800 text-sm truncate">{user?.name || customerName || "Guest"}</p>
                    <p className="text-xs text-slate-400 truncate">{user?.email || ""}</p>
                  </div>
                  <button
                    className="w-full flex items-center gap-3 px-4 py-3 text-sm text-slate-700 hover:bg-blue-50 hover:text-blue-700 transition-colors"
                    onClick={() => { setShowProfileMenu(false); setShowHistory(true); }}
                  >
                    <Receipt className="h-4 w-4" />
                    Order History
                  </button>
                  <button
                    className="w-full flex items-center gap-3 px-4 py-3 text-sm text-red-600 hover:bg-red-50 transition-colors"
                    onClick={() => { signOut(); setTimeout(() => router.push("/auth/login"), 50); }}
                  >
                    <LogOut className="h-4 w-4" />
                    Sign Out
                  </button>
                </div>
              )}
            </div>
            <button className="flex flex-col items-center text-slate-600 hover:text-orange-500 relative" onClick={() => setShowCart(true)}>
              <div className="relative">
                <ShoppingCart className="h-6 w-6 mt-1 sm:mt-0" />
                {cartItemCount > 0 && (
                  <span className="absolute -top-1 -right-2 bg-red-500 text-white text-[10px] font-bold h-4 min-w-[16px] rounded-full flex items-center justify-center px-1 border-2 border-white">
                    {cartItemCount}
                  </span>
                )}
              </div>
              <span className="text-[10px] font-medium mt-1 hidden sm:block">Cart</span>
            </button>
          </div>
        </div>

        {/* Mobile Search Bar */}
        <div className="px-4 pb-3 sm:hidden border-t pt-3">
          <div className="flex border-2 border-blue-600 rounded-full overflow-hidden">
            <input 
              type="text" 
              placeholder="Search products..." 
              className="flex-1 outline-none px-4 py-2 text-sm"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            <button className="bg-blue-600 text-white px-4">
              <Search className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="container mx-auto px-4 py-6 space-y-8">
        
        {/* Hero Section: Categories + Banner */}
        <section className="h-auto md:h-[400px]">
          {/* Dynamic Deal Banner — Full Width */}
          <div className="w-full h-full bg-gradient-to-br from-orange-500 via-orange-600 to-red-600 rounded-xl overflow-hidden relative shadow-lg flex items-center px-8 md:px-12 py-12 md:py-0">
            <div className="absolute top-0 right-0 w-1/2 h-full bg-white/5 skew-x-12 transform origin-top-left"></div>
            <div className="absolute -bottom-24 -right-24 w-64 h-64 bg-orange-400/20 rounded-full blur-3xl"></div>
            
            {activeDeals.length > 0 ? (
              <div className="relative z-10 max-w-md text-white">
                <Badge className="bg-white/20 hover:bg-white/30 text-white border-0 mb-4 backdrop-blur-sm">{activeDeals[0].name}</Badge>
                <h2 className="text-3xl md:text-5xl font-black mb-4 leading-tight">{activeDeals[0].description || `Up to ${activeDeals[0].discountPercent}% Off!`}</h2>
                <p className="text-orange-100 mb-8 text-sm md:text-base">{activeDeals[0].productIds.length} products included in this deal.</p>
                <Button size="lg" className="bg-white text-orange-600 hover:bg-slate-100 rounded-full font-bold px-8" onClick={() => {
                    window.scrollTo({ top: 800, behavior: 'smooth' });
                }}>
                  Shop Now <ChevronRight className="h-4 w-4 ml-2" />
                </Button>
              </div>
            ) : (
              <div className="relative z-10 max-w-md text-white">
                <Badge className="bg-white/20 hover:bg-white/30 text-white border-0 mb-4 backdrop-blur-sm">Welcome</Badge>
                <h2 className="text-3xl md:text-5xl font-black mb-4 leading-tight">Explore Our Catalog</h2>
                <p className="text-orange-100 mb-8 text-sm md:text-base">Browse premium products from our reliable inventory.</p>
                <Button size="lg" className="bg-white text-orange-600 hover:bg-slate-100 rounded-full font-bold px-8" onClick={() => {
                    window.scrollTo({ top: 800, behavior: 'smooth' });
                }}>
                  Start Browsing <ChevronRight className="h-4 w-4 ml-2" />
                </Button>
              </div>
            )}
          </div>
        </section>

        {/* Featured Sections (Only visible if not searching/filtering) */}
        {selectedCategory === "all" && searchQuery === "" && (
          <>
            {/* Active Deals Sections */}
            {activeDeals.map((deal: any) => {
              const dealProducts = products.filter(p => deal.productIds.includes(p.id))
              if (dealProducts.length === 0) return null
              const colorMap: Record<string, string> = {
                orange: "bg-orange-500",
                blue: "bg-blue-500",
                green: "bg-emerald-500",
                purple: "bg-purple-500",
                gold: "bg-amber-500",
              }
              const borderMap: Record<string, string> = {
                orange: "border-orange-100",
                blue: "border-blue-100",
                green: "border-emerald-100",
                purple: "border-purple-100",
                gold: "border-amber-100",
              }
              const textMap: Record<string, string> = {
                orange: "text-orange-500",
                blue: "text-blue-500",
                green: "text-emerald-500",
                purple: "text-purple-500",
                gold: "text-amber-500",
              }
              const bgBadge: Record<string, string> = {
                orange: "bg-orange-500",
                blue: "bg-blue-500",
                green: "bg-emerald-500",
                purple: "bg-purple-500",
                gold: "bg-amber-500",
              }
              return (
                <section key={deal.id} className={`bg-white p-6 rounded-xl shadow-sm border ${borderMap[deal.color] || "border-orange-100"} relative overflow-hidden`}>
                  <div className={`absolute top-0 left-0 w-2 h-full ${colorMap[deal.color] || "bg-orange-500"}`}></div>
                  <div className="flex items-center justify-between mb-6">
                    <h3 className={`text-xl font-bold flex items-center text-slate-800`}>
                      <TrendingUp className={`h-6 w-6 mr-2 ${textMap[deal.color] || "text-orange-500"}`} /> {deal.name}
                      {deal.discountPercent > 0 && (
                        <Badge className="ml-3 bg-red-500 text-white border-0 text-xs">{deal.discountPercent}% OFF</Badge>
                      )}
                    </h3>
                  </div>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    {dealProducts.slice(0, 8).map(product => {
                      const originalPrice = Number(product.selling_price || 0)
                      const discountedPrice = deal.discountPercent > 0 ? originalPrice * (1 - deal.discountPercent / 100) : originalPrice
                      return (
                        <Card key={product.id} className="border-0 shadow-none hover:shadow-lg transition-all cursor-pointer group flex flex-col rounded-lg overflow-hidden bg-slate-50 sm:bg-white h-full" onClick={() => setSelectedProduct(product)}>
                          <div className="relative p-4 flex justify-center bg-white h-48 items-center rounded-t-lg">
                            <Badge className={`absolute top-2 left-2 ${bgBadge[deal.color] || "bg-orange-500"} text-white border-0 z-10`}>Deal</Badge>
                            <img src={product.image_url || "/placeholder.svg?height=150&width=150"} alt={product.name} className="max-h-full max-w-full object-contain group-hover:scale-110 transition-transform duration-300" />
                          </div>
                          <div className="p-4 flex flex-col flex-1 bg-slate-50">
                            <p className="font-bold text-red-600 text-lg leading-none">{formatCurrency(discountedPrice)}</p>
                            {deal.discountPercent > 0 && <p className="text-slate-400 text-xs font-medium line-through mt-1">{formatCurrency(originalPrice)}</p>}
                            <p className="text-sm font-medium mt-2 line-clamp-2 text-slate-800 flex-1">{product.name}</p>
                            
                            <div className="mt-3 pt-3 border-t border-slate-200/60 flex items-center justify-between">
                              <span className="text-xs text-slate-500 font-medium">Stock: {product.current_stock}</span>
                              <Button 
                                size="icon" 
                                variant="secondary"
                                className={`h-8 w-8 rounded-full transition-colors ${cartItems.some(i => i.product_id === product.id) ? 'bg-emerald-100 text-emerald-600 pointer-events-none' : 'bg-orange-100 text-orange-600 hover:bg-orange-600 hover:text-white'}`}
                                disabled={product.current_stock <= 0 || cartItems.some(i => i.product_id === product.id)}
                                onClick={(e) => handleAddToCart(product, e)}
                              >
                                {cartItems.some(i => i.product_id === product.id) ? <span className="font-bold text-lg">✓</span> : <ShoppingCart className="h-4 w-4" />}
                              </Button>
                            </div>
                          </div>
                        </Card>
                      )
                    })}
                  </div>
                </section>
              )
            })}

            {/* New Arrivals Row */}
            {newArrivals.length > 0 && (
              <div className="grid grid-cols-1 gap-6">
                <Card className="rounded-xl shadow-sm border-slate-200 overflow-hidden">
                  <div className="p-4 flex items-center justify-between border-b">
                    <h3 className="font-bold text-lg flex items-center"><PackageOpen className="h-5 w-5 mr-2 text-blue-600" /> New Arrivals</h3>
                  </div>
                  <div className="grid grid-cols-2 md:grid-cols-6 divide-x divide-slate-100">
                    {newArrivals.map((product) => (
                      <div key={product.id} className="p-4 cursor-pointer hover:bg-slate-50 transition-colors flex flex-col items-center text-center group h-full relative" onClick={() => setSelectedProduct(product)}>
                        <img src={product.image_url || "/placeholder.svg?height=100&width=100"} alt={product.name} className="h-24 w-24 object-contain mb-3 group-hover:scale-110 transition-transform" />
                        <p className="text-xs font-medium line-clamp-2 text-slate-700 mb-1 flex-1">{product.name}</p>
                        <p className="text-sm font-bold text-slate-900 mb-2">{formatCurrency(Number(product.selling_price || 0))}</p>
                        
                        <Button 
                          size="icon" 
                          variant="secondary"
                          className={`h-7 w-7 sm:h-8 sm:w-8 rounded-full transition-colors ${cartItems.some(i => i.product_id === product.id) ? 'bg-emerald-100 text-emerald-600 pointer-events-none' : 'bg-blue-50 text-blue-600 hover:bg-blue-600 hover:text-white'}`}
                          disabled={product.current_stock <= 0 || cartItems.some(i => i.product_id === product.id)}
                          onClick={(e) => handleAddToCart(product, e)}
                        >
                          {cartItems.some(i => i.product_id === product.id) ? <span className="font-bold text-sm">✓</span> : <ShoppingCart className="h-3 w-3 sm:h-4 sm:w-4" />}
                        </Button>
                      </div>
                    ))}
                  </div>
                </Card>
              </div>
            )}
          </>
        )}

        {/* Dynamic Product Grid */}
        <section className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-6 pb-4 border-b gap-4">
            <h3 className="text-xl font-bold flex items-center text-slate-800">
              <LayoutGrid className="h-6 w-6 mr-2 text-blue-600" /> 
              {searchQuery ? `Search Results for "${searchQuery}"` : selectedCategory !== "all" ? categories.find(c => c.id === selectedCategory)?.name : "All Products"}
              <span className="text-sm font-normal text-slate-500 ml-3">({filteredProducts.length} items)</span>
            </h3>
            
            <div className="flex items-center gap-2">
              <span className="text-sm text-slate-500 font-medium whitespace-nowrap">Sort By:</span>
              <select 
                className="border rounded-full px-4 py-2 text-sm bg-slate-50 focus:ring-2 focus:ring-blue-600 outline-none w-full sm:w-48 text-slate-700 font-medium"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
              >
                <option value="featured">Best Match</option>
                <option value="popularity">Popularity</option>
                <option value="views">Most Views</option>
                <option value="rating">Top Rated</option>
                <option value="price-low">Price: Low to High</option>
                <option value="price-high">Price: High to Low</option>
              </select>
            </div>
          </div>

          {filteredProducts.length === 0 ? (
            <div className="text-center py-16">
              <div className="w-24 h-24 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <Search className="h-10 w-10 text-slate-400" />
              </div>
              <h3 className="text-xl font-bold mb-2">No items match your search</h3>
              <p className="text-slate-500">Try adjusting your filters or search terms to find what you're looking for.</p>
              <Button variant="outline" className="mt-6 rounded-full px-8" onClick={() => { setSearchQuery(""); setSelectedCategory("all"); }}>Clear All Filters</Button>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
              {filteredProducts.map((product) => (
                <div key={product.id} className="group border border-transparent hover:border-blue-500 hover:shadow-xl transition-all duration-300 rounded-xl overflow-hidden bg-white p-3 cursor-pointer relative flex flex-col h-full" onClick={() => setSelectedProduct(product)}>
                  
                  <div className="aspect-square relative mb-3 bg-slate-50 rounded-lg flex items-center justify-center p-2">
                    <img
                      src={product.image_url || "/placeholder.svg?height=200&width=200"}
                      alt={product.name}
                      className="max-h-full max-w-full object-contain group-hover:scale-105 transition-transform duration-300"
                    />
                    {product.current_stock <= 0 && (
                      <div className="absolute inset-0 bg-white/70 backdrop-blur-[1px] flex items-center justify-center rounded-lg">
                        <Badge variant="destructive" className="font-bold border-2 border-white">SOLDOUT</Badge>
                      </div>
                    )}
                  </div>
                  
                  <div className="flex-1 flex flex-col">
                    {(() => {
                      const { price, activeDeal, originalPrice } = getProductPrice(product);
                      return (
                        <div className="flex items-center gap-2 mb-1">
                          <p className="font-bold text-lg text-slate-900 leading-tight">
                            {formatCurrency(price)}
                          </p>
                          {activeDeal && (
                            <p className="text-xs text-slate-400 line-through font-medium">
                              {formatCurrency(originalPrice)}
                            </p>
                          )}
                        </div>
                      )
                    })()}
                    <h4 className="text-sm text-slate-600 line-clamp-2 mb-2 min-h-[40px] leading-snug group-hover:text-blue-600 transition-colors">
                      {product.name}
                    </h4>
                    
                    <div className="mt-auto pt-3 border-t border-slate-100 flex items-center justify-between">
                      <span className="text-xs text-slate-500 font-medium">In stock: {product.current_stock}</span>
                      <Button 
                        size="icon" 
                        variant="secondary"
                        className={`h-8 w-8 rounded-full transition-colors ${cartItems.some(i => i.product_id === product.id) ? 'bg-emerald-100 text-emerald-600 pointer-events-none' : 'bg-blue-50 text-blue-600 hover:bg-blue-600 hover:text-white'}`}
                        disabled={product.current_stock <= 0 || cartItems.some(i => i.product_id === product.id)}
                        onClick={(e) => handleAddToCart(product, e)}
                      >
                        {cartItems.some(i => i.product_id === product.id) ? <span className="font-bold text-lg">✓</span> : <ShoppingCart className="h-4 w-4" />}
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

      </main>

      {/* Cart Drawer */}
      {showCart && (
        <div className="fixed inset-0 z-[60] bg-black/60 backdrop-blur-sm flex justify-end">
          <div className="bg-white w-full max-w-md h-full flex flex-col transform transition-transform animate-in slide-in-from-right">
            <div className="p-4 border-b flex items-center justify-between bg-orange-50/50">
              <h2 className="text-xl font-bold flex items-center text-slate-800">
                <ShoppingCart className="mr-2 h-6 w-6 text-orange-600" /> Cart Summary
              </h2>
              <Button variant="ghost" size="icon" onClick={() => setShowCart(false)} className="rounded-full">
                <X className="h-5 w-5" />
              </Button>
            </div>
            
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {cartItems.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-slate-400">
                  <ShoppingCart className="h-16 w-16 mb-4 opacity-50" />
                  <p className="font-medium text-lg">Your cart is empty</p>
                  <Button variant="outline" className="mt-4 rounded-full" onClick={() => setShowCart(false)}>Browse Products</Button>
                </div>
              ) : (
                cartItems.map((item) => (
                  <div key={item.id} className="flex gap-4 p-3 bg-white border border-slate-100 rounded-xl shadow-sm relative">
                    <button 
                      className="absolute -top-2 -right-2 bg-slate-100 text-slate-500 hover:bg-red-100 hover:text-red-600 rounded-full p-1 transition-colors border shadow-sm"
                      onClick={() => updateCartQuantity(item.id, 0)}
                    >
                      <X className="h-3 w-3" />
                    </button>
                    <div className="w-20 h-20 bg-slate-50 rounded-lg flex items-center justify-center p-2 shrink-0">
                      <img src={item.product?.image_url || "/placeholder.svg?height=80&width=80"} alt={item.product?.name} className="max-h-full object-contain" />
                    </div>
                    <div className="flex-1 flex flex-col justify-between py-1">
                      <div>
                        <h4 className="text-sm font-semibold line-clamp-2 text-slate-800 leading-snug">{item.product?.name}</h4>
                        {(() => {
                          const { price, activeDeal } = getProductPrice(item.product);
                          return (
                            <p className="text-orange-600 font-bold mt-1 text-sm flex items-center gap-2">
                              {formatCurrency(price)}
                              {activeDeal && (
                                <span className="text-[10px] bg-orange-100 text-orange-700 px-1.5 py-0.5 rounded font-bold">-{activeDeal.discountPercent}%</span>
                              )}
                            </p>
                          )
                        })()}
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="flex items-center border rounded-lg overflow-hidden shrink-0 mt-2 bg-slate-50">
                          <button className="px-2 py-1 text-slate-500 hover:bg-slate-200 transition-colors" onClick={() => updateCartQuantity(item.id, item.quantity - 1)}>-</button>
                          <input
                            type="number"
                            min="1"
                            max={item.product?.current_stock || 99}
                            value={item.quantity}
                            onChange={(e) => {
                              const val = parseInt(e.target.value)
                              if (!isNaN(val) && val >= 1 && val <= (item.product?.current_stock || 99)) {
                                updateCartQuantity(item.id, val)
                              }
                            }}
                            onFocus={(e) => e.target.select()}
                            className="w-12 text-sm font-medium text-center bg-transparent outline-none border-none appearance-none [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                            inputMode="numeric"
                          />
                          <button className="px-2 py-1 text-slate-500 hover:bg-slate-200 transition-colors" onClick={() => updateCartQuantity(item.id, item.quantity + 1)} disabled={item.quantity >= (item.product?.current_stock || 0)}>+</button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
            
            {cartItems.length > 0 && (
              <div className="border-t p-6 pb-10 bg-slate-50">
                <div className="bg-orange-50 border border-orange-100 p-3 rounded-lg flex items-center gap-3 mb-6">
                   <div className="w-5 h-5 bg-orange-500 rounded-full flex items-center justify-center text-white shrink-0 text-[10px] font-bold">✓</div>
                   <div className="text-xs text-orange-800 leading-tight">
                     <span className="font-bold">Trade Assurance</span> protects your B2B orders on HZ Shop.
                   </div>
                </div>
                


                <div className="flex justify-between items-center mb-4">
                  <span className="text-slate-500 font-medium">Subtotal ({cartItemCount} items)</span>
                  <span className="text-xl font-bold text-slate-900">{formatCurrency(cartTotal)}</span>
                </div>
                <div className="flex gap-3">
                  <Button variant="outline" className="flex-1 rounded-full h-12 border-slate-300 text-slate-600 font-semibold" onClick={() => setShowCart(false)}>
                    Browse
                  </Button>
                  <Button className="flex-1 bg-orange-600 hover:bg-orange-700 text-white rounded-full h-12 text-sm font-bold shadow-lg shadow-orange-600/20" onClick={handleWhatsAppCheckout}>
                    Checkout
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Product Detail Modal */}
      {selectedProduct && (
        <div className="fixed inset-0 z-[60] bg-slate-900/60 backdrop-blur-md flex items-center justify-center p-4 sm:p-6">
          <Card className="w-full max-w-5xl max-h-[90vh] overflow-hidden flex flex-col rounded-[2rem] shadow-2xl border-0 bg-slate-50">
            <div className="p-5 border-b border-slate-200 flex items-center justify-between bg-white shrink-0">
              <h2 className="font-bold text-lg md:text-xl tracking-tight text-slate-800 truncate pr-4">{selectedProduct.name}</h2>
              <Button variant="ghost" size="icon" onClick={() => setSelectedProduct(null)} className="rounded-full bg-slate-100 hover:bg-slate-200 shrink-0 h-10 w-10">
                <X className="h-5 w-5 text-slate-600" />
              </Button>
            </div>
            <CardContent className="overflow-y-auto p-0 scrollbar-none">
              <div className="flex flex-col lg:flex-row p-6 md:p-8 lg:p-10 gap-8 lg:gap-12">
                {/* Image & Media Section */}
                <div className="w-full md:w-[45%] lg:w-1/2">
                  {(() => {
                    // Build a unified, deduplicated images array
                    const allImages: string[] = [];
                    if (selectedProduct.images?.length) {
                      // Use images array as primary source (already includes main)
                      selectedProduct.images.forEach((img: string) => {
                        if (img && !allImages.includes(img)) allImages.push(img);
                      });
                    }
                    // If image_url exists but isn't in the images array, prepend it
                    if (selectedProduct.image_url && !allImages.includes(selectedProduct.image_url)) {
                      allImages.unshift(selectedProduct.image_url);
                    }
                    const totalSlides = allImages.length + (selectedProduct.youtube_link ? 1 : 0);
                    const isVideoSlide = selectedProduct.youtube_link && currentImageIndex >= allImages.length;

                    return (
                      <>
                        {/* Main image / video viewer */}
                        <div 
                          className="bg-white rounded-xl flex items-center justify-center p-4 border shadow-sm aspect-square overflow-hidden mb-4 relative"
                          onTouchStart={onTouchStart}
                          onTouchMove={onTouchMove}
                          onTouchEnd={onTouchEnd}
                        >
                          {isVideoSlide ? (() => {
                            const getYoutubeId = (url: string) => {
                              const match = url.match(/^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=)([^#&?]*).*/);
                              return (match && match[2].length === 11) ? match[2] : null;
                            };
                            const ytId = getYoutubeId(selectedProduct.youtube_link);
                            const embedUrl = ytId ? `https://www.youtube.com/embed/${ytId}` : selectedProduct.youtube_link;
                            return (
                              <iframe 
                                src={embedUrl} 
                                className="absolute inset-0 w-full h-full rounded-2xl"
                                allowFullScreen
                                title="Product Video"
                              ></iframe>
                            );
                          })() : (
                            <>
                              <img
                                src={allImages[currentImageIndex] || "/placeholder.svg?height=400&width=400"}
                                alt={selectedProduct.name}
                                className="max-w-full max-h-full object-contain transition-transform hover:scale-110 duration-500"
                              />
                              {selectedProduct.current_stock <= 0 && (
                                <Badge variant="destructive" className="absolute top-4 left-4 font-bold tracking-widest px-3 py-1 text-sm bg-red-600">OUT OF STOCK</Badge>
                              )}
                            </>
                          )}
                          
                          {/* Navigation arrows */}
                          {totalSlides > 1 && (
                            <>
                              <button 
                                className="absolute left-2 top-1/2 -translate-y-1/2 bg-white/80 hover:bg-white shadow-md rounded-full p-1.5 transition-all opacity-0 group-hover:opacity-100 sm:opacity-70"
                                onClick={(e) => { e.stopPropagation(); setCurrentImageIndex(prev => (prev - 1 + totalSlides) % totalSlides); }}
                              >
                                <ChevronLeft className="h-5 w-5 text-slate-700" />
                              </button>
                              <button 
                                className="absolute right-2 top-1/2 -translate-y-1/2 bg-white/80 hover:bg-white shadow-md rounded-full p-1.5 transition-all opacity-0 group-hover:opacity-100 sm:opacity-70"
                                onClick={(e) => { e.stopPropagation(); setCurrentImageIndex(prev => (prev + 1) % totalSlides); }}
                              >
                                <ChevronRight className="h-5 w-5 text-slate-700" />
                              </button>
                              {/* Slide indicator dots */}
                              <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex gap-1.5">
                                {Array.from({ length: totalSlides }).map((_, i) => (
                                  <button 
                                    key={i}
                                    className={`w-2 h-2 rounded-full transition-all ${currentImageIndex === i ? 'bg-orange-500 w-4' : 'bg-slate-300 hover:bg-slate-400'}`}
                                    onClick={(e) => { e.stopPropagation(); setCurrentImageIndex(i); }}
                                  />
                                ))}
                              </div>
                            </>
                          )}
                        </div>

                        {/* Thumbnails strip */}
                        <div className="flex gap-2 mb-4 overflow-x-auto pb-2 scrollbar-none">
                          {allImages.map((img: string, idx: number) => (
                            <div 
                              key={idx} 
                              className={`w-16 h-16 shrink-0 border-2 rounded-lg p-1 bg-white cursor-pointer transition-all ${currentImageIndex === idx ? 'border-orange-500 shadow-md' : 'border-slate-200 opacity-70 hover:opacity-100'}`}
                              onClick={() => setCurrentImageIndex(idx)}
                            >
                              <img src={img} className="w-full h-full object-contain" />
                            </div>
                          ))}
                          {selectedProduct.youtube_link && (() => {
                            const getYoutubeId = (url: string) => {
                              const match = url.match(/^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=)([^#&?]*).*/);
                              return (match && match[2].length === 11) ? match[2] : null;
                            };
                            const ytId = getYoutubeId(selectedProduct.youtube_link);
                            const thumbUrl = ytId ? `https://img.youtube.com/vi/${ytId}/hqdefault.jpg` : null;
                            
                            return (
                              <div 
                                className={`w-16 h-16 shrink-0 flex items-center justify-center bg-black border-2 rounded-lg cursor-pointer transition-all overflow-hidden relative ${currentImageIndex === allImages.length ? 'border-orange-500' : 'border-slate-200 opacity-80 hover:opacity-100'}`}
                                onClick={() => setCurrentImageIndex(allImages.length)}
                              >
                                 {thumbUrl && <img src={thumbUrl} className="absolute inset-0 w-full h-full object-cover opacity-60" />}
                                 <PlayCircle className="text-white h-8 w-8 relative z-10 opacity-90 shadow-sm" />
                              </div>
                            )
                          })()}
                          
                          {/* Fallback placeholder if entirely missing media */}
                          {allImages.length === 0 && !selectedProduct.youtube_link && (
                            <div className="w-16 h-16 border-2 border-orange-500 rounded-lg p-1 bg-white cursor-pointer"><img src="/placeholder.svg?height=100&width=100" className="w-full h-full object-contain opacity-100" /></div>
                          )}
                        </div>
                      </>
                    );
                  })()}
                </div>
                
                {/* Details Section */}
                <div className="w-full lg:w-1/2 space-y-8 flex flex-col justify-center">
                  <div>
                    <h1 className="text-3xl lg:text-5xl font-extrabold text-slate-900 tracking-tighter leading-[1.1] mb-6">{selectedProduct.name}</h1>
                    
                    <div className="bg-orange-600/5 border border-orange-500/20 p-5 rounded-3xl">
                      {(() => {
                        const { price, activeDeal, originalPrice } = getProductPrice(selectedProduct);
                        return (
                          <>
                            <div className="flex items-center justify-between mb-1">
                              <p className="text-sm font-semibold text-orange-800 uppercase tracking-wider">Price</p>
                              {activeDeal && (
                                <Badge className="bg-orange-500 hover:bg-orange-600 text-white font-bold border-0 text-xs shadow-sm shadow-orange-500/20">
                                  {activeDeal.name} (-{activeDeal.discountPercent}%)
                                </Badge>
                              )}
                            </div>
                            <div className="flex items-end gap-3 mt-1">
                              <div className="text-4xl lg:text-5xl font-black text-orange-600 flex items-start gap-1">
                                <span className="text-xl lg:text-2xl mt-1.5 font-bold opacity-80">{settings.currency}</span> {price.toLocaleString()}
                              </div>
                              {activeDeal && (
                                <div className="text-xl font-bold text-slate-400 line-through mb-1">
                                  {settings.currency} {originalPrice.toLocaleString()}
                                </div>
                              )}
                            </div>
                          </>
                        )
                      })()}
                    </div>
                  </div>

                  <div className="space-y-4 pt-2">
                    <div className="flex items-center">
                      <span className="w-28 text-slate-500 text-sm font-medium uppercase tracking-wide">Status</span>
                      <Badge variant={selectedProduct.is_active ? "default" : "secondary"} className={selectedProduct.is_active ? "bg-emerald-100 text-emerald-800 hover:bg-emerald-100 border-0 px-3 py-1 font-bold tracking-wide" : ""}>
                        {selectedProduct.is_active ? "In Stock & Active" : "Inactive"}
                      </Badge>
                    </div>
                    <div className="flex items-center">
                      <span className="w-28 text-slate-500 text-sm font-medium uppercase tracking-wide">Stock Count</span>
                      <span className="font-extrabold text-slate-800">{selectedProduct.current_stock} Pieces Available</span>
                    </div>
                    <div className="flex items-center">
                      <span className="w-28 text-slate-500 text-sm font-medium uppercase tracking-wide">Category</span>
                      <span className="text-slate-800 font-bold hover:text-orange-600 transition-colors cursor-pointer border-b-2 border-slate-200 hover:border-orange-600 pb-0.5">{categories.find(c => c.id === selectedProduct.category_id)?.name || "General"}</span>
                    </div>
                  </div>

                  {(() => {
                    const specs = Object.entries(selectedProduct.specifications || {});

                    return (
                      <>
                        {specs.length > 0 && (
                          <div className="pt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
                            {specs.map(([key, val]: [string, any], idx) => (
                              <div key={idx} className="flex items-start gap-2 text-sm text-slate-700 font-medium tracking-tight bg-slate-50 rounded-lg p-2 border border-slate-100">
                                <CheckCircle2 className="h-5 w-5 text-emerald-500 shrink-0" />
                                <span className="mt-0.5 leading-snug">{key}: {String(val)}</span>
                              </div>
                            ))}
                          </div>
                        )}
                        
                        <div className="pt-6 flex flex-col sm:flex-row gap-4">
                          <Button 
                            className={`flex-1 text-white rounded-2xl h-14 md:h-16 text-[15px] md:text-[17px] font-extrabold tracking-wide shadow-xl transition-all ${cartItems.some(i => i.product_id === selectedProduct.id) ? 'bg-slate-300 shadow-none' : 'bg-[#25D366] hover:bg-[#128C7E] shadow-[#25D366]/30'}`}
                            disabled={selectedProduct.current_stock <= 0 || cartItems.some(i => i.product_id === selectedProduct.id)}
                            onClick={() => {
                              handleWhatsAppBuyNow(selectedProduct);
                            }}
                          >
                            Buy Now (WhatsApp)
                          </Button>
                          <Button 
                            className={`flex-1 rounded-2xl h-14 md:h-16 text-[15px] md:text-[17px] font-extrabold tracking-wide text-white transition-all shadow-xl ${cartItems.some(i => i.product_id === selectedProduct.id) ? 'bg-emerald-500 hover:bg-emerald-600 shadow-emerald-500/30' : 'bg-orange-500 hover:bg-orange-600 shadow-orange-500/30'}`}
                            disabled={selectedProduct.current_stock <= 0 || cartItems.some(i => i.product_id === selectedProduct.id)}
                            onClick={() => handleAddToCart(selectedProduct)}
                          >
                            {cartItems.some(i => i.product_id === selectedProduct.id) ? "Added ✓" : "Add to Cart"}
                          </Button>
                        </div>
                      </>
                    )
                  })()}
                </div>
              </div>

              {/* Description Section */}
              <div className="mt-4 bg-white rounded-t-3xl border-t border-slate-100 shadow-[0_-10px_40px_rgba(0,0,0,0.03)] z-10 relative px-6 md:px-12 py-10">
                <div className="max-w-4xl mx-auto">
                  <h3 className="text-2xl font-black tracking-tight text-slate-900 mb-6">Product Overview</h3>
                  <div className="text-slate-600 leading-[1.8] text-[16px] whitespace-pre-line font-medium">
                    {selectedProduct.description || "Premium quality product available for wholesale bulk orders. Direct from verified supplier."}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>

    {showHistory && (
      <OrderHistoryModal
        userId={user?.id ? String(user.id) : ((profile as any)?.id ? String((profile as any).id) : "")}
        customerPhone={customerPhone || user?.phone || ""}
        customerName={customerName || user?.name || ""}
        onClose={() => setShowHistory(false)}
      />
    )}
    </>
  )
}
