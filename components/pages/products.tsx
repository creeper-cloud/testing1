"use client"

import { useState, useEffect } from "react"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Checkbox } from "@/components/ui/checkbox"
import { ProductDetailModal } from "@/components/modals/product-detail-modal"
import { AddProductModal } from "@/components/modals/add-product-modal"
import { EditProductModal } from "@/components/modals/edit-product-modal"
import { Search, Filter, Plus, Eye, Edit, Trash2, Grid, List, X } from "lucide-react"
import { useToast } from "@/hooks/use-toast"
import { syncManager } from "@/lib/sync-manager"
import { getCategories } from "@/lib/database"
import { useSettings } from "@/components/settings-provider"
import { useMutation } from "convex/react"
import { api } from "@convex/_generated/api"
import { useSecureMutation } from "@/lib/auth/convex-auth"

const sortOptions = [
  { value: "name-asc", label: "Name (A-Z)" },
  { value: "name-desc", label: "Name (Z-A)" },
  { value: "price-asc", label: "Price (Low to High)" },
  { value: "price-desc", label: "Price (High to Low)" },
  { value: "stock-asc", label: "Stock (Low to High)" },
  { value: "stock-desc", label: "Stock (High to Low)" },
]

interface ProductsProps {
  selectedCategory?: string | null
  onClearCategory?: () => void
}

export function Products({ selectedCategory, onClearCategory }: ProductsProps) {
  const { settings, formatCurrency } = useSettings();

  const [products, setProducts] = useState<any[]>([])
  const [categories, setCategories] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState("")
  const [categoryFilter, setCategoryFilter] = useState("All")
  const [sortBy, setSortBy] = useState("name-asc")
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid")
  const [selectedProducts, setSelectedProducts] = useState<string[]>([])
  const [selectedProduct, setSelectedProduct] = useState<any | null>(null)
  const [showAddModal, setShowAddModal] = useState(false)
  const [showFilters, setShowFilters] = useState(false)
  const [showMobileSearch, setShowMobileSearch] = useState(false)
  const [editingProduct, setEditingProduct] = useState<any | null>(null)
  const [stockFilter, setStockFilter] = useState<string[]>([])
  const [minPrice, setMinPrice] = useState("")
  const [maxPrice, setMaxPrice] = useState("")
  const [deleteConfirmStep, setDeleteConfirmStep] = useState(0)
  const { toast } = useToast()
  const logEditsMut = useSecureMutation(api.mutations.productEditHistory.logProductEdits)
  
  // TEMPORARY: Backfill search keys for older products
  const backfillMut = useMutation(api.mutations.products.backfillSearchKeys)
  useEffect(() => {
    backfillMut().then(res => console.log(res)).catch(e => console.error("Backfill failed:", e))
  }, [backfillMut])

  useEffect(() => {
    const loadData = async () => {
      try {
        setLoading(true)
        const [productsData, categoriesData] = await Promise.all([syncManager.getProducts(), getCategories()])

        // Filter out inactive products and ensure only real database products are shown
        const validProducts = (productsData || []).filter(
          (product) =>
            product.id &&
            product.name &&
            product.is_active !== false &&
            typeof product.current_stock === "number" &&
            product.current_stock >= 0,
        )

        console.log("[v0] Loaded products from sync manager:", productsData.length)
        console.log("[v0] Valid active products:", validProducts.length)
        setProducts(validProducts)

        setCategories([{ id: "all", name: "All" }, ...categoriesData])
      } catch (error) {
        console.error("[v0] Failed to load data:", error)
        toast({
          title: "Error",
          description: "Failed to load data. Please try again.",
          variant: "destructive",
        })
      } finally {
        setLoading(false)
      }
    }

    loadData()

    const handleStockUpdate = (event: CustomEvent) => {
      const { productId, newStock } = event.detail
      console.log("[v0] Received stock update event:", productId, newStock)

      setProducts((prev) =>
        prev.map((product) => (product.id === productId ? { ...product, current_stock: newStock } : product)),
      )
    }

    window.addEventListener("product-stock-updated", handleStockUpdate as EventListener)
    window.addEventListener("force-data-reload", loadData)
    window.addEventListener("data-synced-from-server", loadData)

    return () => {
      window.removeEventListener("product-stock-updated", handleStockUpdate as EventListener)
      window.removeEventListener("force-data-reload", loadData)
      window.removeEventListener("data-synced-from-server", loadData)
    }
  }, [toast])

  useEffect(() => {
    if (selectedCategory) {
      setCategoryFilter(selectedCategory)
      setSearchTerm("") // Clear search when navigating from categories
    }
  }, [selectedCategory])

  const handleAddProduct = async (newProduct: any) => {
    try {
      // Use the database function directly like categories do
      const { addProduct } = await import("@/lib/database")

      // Prepare the product data for the database
      const productData = {
        name: newProduct.name,
        sku: newProduct.sku,
        description: newProduct.description || "",
        cost_price: newProduct.cost_price,
        selling_price: newProduct.selling_price,
        current_stock: newProduct.current_stock,
        min_stock_level: newProduct.min_stock_level,
        category_id: newProduct.category_id,
        image_url: newProduct.image_url,
        images: newProduct.images || [],
        youtube_link: newProduct.youtube_link,
        specifications: newProduct.specifications,
      }

      // Save to database first (like categories)
      const savedProduct = await addProduct(productData)

      // Also save to local storage for immediate availability
      const { offlineStorage } = await import("@/lib/offline-storage")
      await offlineStorage.save("products", savedProduct)

      // Update local state
      setProducts((prev) => [...prev, savedProduct])

      toast({
        title: "Product Added",
        description: `${newProduct.name} has been added successfully.`,
      })

      console.log("[v0] Product added to database and local storage:", savedProduct.name)
    } catch (error: any) {
      console.error("[v0] Failed to add product:", error)
      
      // ConvexError puts payload in .data, ConvexHttpClient may use .message
      const errStr = String(error?.data ?? "") + String(error?.message ?? "") + String(error ?? "")
      if (errStr.includes("DUPLICATE_ITEM")) {
        // Extract the ID from whichever string contains it
        const match = errStr.match(/DUPLICATE_ITEM:([^\s"']+)/)
        const duplicateId = match?.[1]
        const duplicateProduct = products.find(p => p.id === duplicateId)
        
        toast({
          title: "Product Already Exists!",
          description: "A product with this exact name or barcode already exists in your inventory.",
          variant: "destructive",
          action: duplicateProduct ? (
            <Button 
              variant="outline" 
              size="sm" 
              className="bg-red-50 text-red-600 border-red-200 hover:bg-red-100 dark:bg-red-900/20"
              onClick={() => {
                setShowAddModal(false)
                handleEditProduct(duplicateProduct)
              }}
            >
              Update Existing
            </Button>
          ) : undefined
        })
        throw error // Re-throw so the modal stays open
      }

      toast({
        title: "Error",
        description: "Failed to add product. Please try again.",
        variant: "destructive",
      })
      throw error // Re-throw so the modal stays open
    }
  }

  const handleEditProduct = (product: any) => {
    setEditingProduct(product)
    setSelectedProduct(null)
  }

  const handleUpdateProduct = async (updatedProduct: any) => {
    try {
      // Find the old product to compare changes
      const oldProduct = products.find(p => p.id === updatedProduct.id)

      // Detect changed fields and log them
      if (oldProduct) {
        const fieldsToTrack: { key: string; label: string }[] = [
          { key: "name", label: "Name" },
          { key: "selling_price", label: "Selling Price" },
          { key: "cost_price", label: "Cost Price" },
          { key: "current_stock", label: "Stock" },
          { key: "min_stock_level", label: "Min Stock Level" },
          { key: "description", label: "Description" },
          { key: "category_id", label: "Category" },
          { key: "youtube_link", label: "YouTube Link" },
        ]

        const edits: { productId: string; field: string; oldValue: string; newValue: string }[] = []

        for (const { key, label } of fieldsToTrack) {
          const oldVal = String(oldProduct[key] ?? "")
          const newVal = String(updatedProduct[key] ?? "")
          if (oldVal !== newVal) {
            edits.push({
              productId: updatedProduct.id,
              field: label,
              oldValue: oldVal,
              newValue: newVal,
            })
          }
        }

        if (edits.length > 0) {
          logEditsMut({ edits }).catch((err: any) => console.error("[v0] Failed to log edits:", err))
        }
      }

      const { updateProduct } = await import("@/lib/database")

      // Clean up internal tracking fields before sending to database
      const { _stockDelta, _originalStock, ...cleanProduct } = updatedProduct

      if (syncManager.isOnline()) {
        // ONLINE: Use atomic delta-based stock update to prevent multi-admin conflicts
        if (_stockDelta !== undefined && _stockDelta !== 0) {
          try {
            const { convex: convexClient } = await import("@/lib/database")
            const { api: convexApi } = await import("@convex/_generated/api")
            await convexClient.mutation(convexApi.mutations.products.updateProductStock, {
              id: updatedProduct.id,
              quantity: _stockDelta,
            })
            console.log(`[v0] Atomic stock update: ${_stockDelta > 0 ? '+' : ''}${_stockDelta}`)
          } catch (e) {
            console.error("[v0] Atomic stock update failed, falling back to absolute:", e)
          }
          // Update all OTHER fields (name, price, etc.) WITHOUT stock
          const { current_stock, ...otherFields } = cleanProduct
          await updateProduct(updatedProduct.id, otherFields)
        } else {
          // No stock change — just update normally
          await updateProduct(updatedProduct.id, cleanProduct)
        }

        const { offlineStorage } = await import("@/lib/offline-storage")
        await offlineStorage.save("products", cleanProduct)
      } else {
        // OFFLINE: Save to sync queue with delta info preserved for later sync
        await syncManager.saveProduct(updatedProduct)
      }

      setProducts((prev) => prev.map((p) => (p.id === updatedProduct.id ? updatedProduct : p)))

      toast({
        title: "Product Updated",
        description: `${updatedProduct.name} has been updated successfully.`,
      })
    } catch (error: any) {
      console.error("[v0] Failed to update product:", error)
      
      const errStr = String(error?.data ?? "") + String(error?.message ?? "") + String(error ?? "")
      if (errStr.includes("DUPLICATE_ITEM")) {
        toast({
          title: "Name Already Exists!",
          description: "Cannot rename to this because a product with this exact name or barcode already exists.",
          variant: "destructive",
        })
        return
      }

      toast({
        title: "Error",
        description: "Failed to update product. Please try again.",
        variant: "destructive",
      })
    }
  }

  const handleDeleteProduct = async (productId: string) => {
    try {
      const { deleteProduct } = await import("@/lib/database")
      await deleteProduct(productId)

      // Also delete from local database manager
      await syncManager.deleteProduct(productId)

      setProducts((prev) => prev.filter((p) => p.id !== productId))
      if (selectedProduct?.id === productId) {
        setSelectedProduct(null)
      }

      toast({
        title: "Product Deleted",
        description: "Product has been permanently removed from inventory.",
      })
    } catch (error) {
      console.error("[v0] Failed to delete product:", error)
      toast({
        title: "Error",
        description: "Failed to delete product. Please try again.",
        variant: "destructive",
      })
    }
  }

  const handleSelectProduct = (productId: string) => {
    setSelectedProducts((prev) =>
      prev.includes(productId) ? prev.filter((id) => id !== productId) : [...prev, productId],
    )
    setDeleteConfirmStep(0)
  }

  const handleBulkDelete = async () => {
    if (deleteConfirmStep === 0) {
      setDeleteConfirmStep(1)
      return
    }

    try {
      const { deleteProduct } = await import("@/lib/database")
      let count = 0;
      for (const id of selectedProducts) {
        await deleteProduct(id)
        await syncManager.deleteProduct(id)
        count++
      }
      
      setProducts((prev) => prev.filter((p) => !selectedProducts.includes(p.id)))
      
      toast({
        title: "Products Deleted",
        description: `${count} products have been moved to the trashbin.`,
      })
      setSelectedProducts([])
      setDeleteConfirmStep(0)
    } catch (error) {
      console.error("[v0] Failed to delete products:", error)
      toast({
        title: "Error",
        description: "Failed to delete products. Please try again.",
        variant: "destructive",
      })
      setDeleteConfirmStep(0)
    }
  }

  const handleClearCategoryFilter = () => {
    setCategoryFilter("All")
    if (onClearCategory) {
      onClearCategory()
    }
  }

  const filteredProducts = products
    .filter((product) => {
      const matchesSearch =
        product.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        categories
          .find((c) => c.id === product.category_id)
          ?.name?.toLowerCase()
          .includes(searchTerm.toLowerCase()) ||
        product.description?.toLowerCase().includes(searchTerm.toLowerCase())

      const matchesCategory =
        categoryFilter === "All" || product.category_id === categories.find((c) => c.name === categoryFilter)?.id

      // Stock status filter
      let matchesStock = true;
      if (stockFilter.length > 0) {
        const stock = product.current_stock || 0;
        const lowAlert = product.low_stock_alert || 5;
        const isInStock = stock > lowAlert;
        const isLowStock = stock > 0 && stock <= lowAlert;
        const isOutOfStock = stock <= 0;
        matchesStock = (
          (stockFilter.includes("in-stock") && isInStock) ||
          (stockFilter.includes("low-stock") && isLowStock) ||
          (stockFilter.includes("out-of-stock") && isOutOfStock)
        );
      }

      // Price range filter
      let matchesPrice = true;
      const price = product.selling_price || 0;
      if (minPrice !== "" && price < Number(minPrice)) matchesPrice = false;
      if (maxPrice !== "" && price > Number(maxPrice)) matchesPrice = false;

      return matchesSearch && matchesCategory && matchesStock && matchesPrice
    })
    .sort((a, b) => {
      switch (sortBy) {
        case "name-asc":
          return (a.name || "").localeCompare(b.name || "")
        case "name-desc":
          return (b.name || "").localeCompare(a.name || "")
        case "price-asc":
          return (a.selling_price || 0) - (b.selling_price || 0)
        case "price-desc":
          return (b.selling_price || 0) - (a.selling_price || 0)
        case "stock-asc":
          return (a.current_stock || 0) - (b.current_stock || 0)
        case "stock-desc":
          return (b.current_stock || 0) - (a.current_stock || 0)
        default:
          return 0
      }
    })

  const handleSelectAll = () => {
    if (filteredProducts.length === 0) return;
    
    // Check if all filtered products are currently selected
    const allFilteredSelected = filteredProducts.every(p => selectedProducts.includes(p.id));
    
    if (allFilteredSelected) {
      // Deselect only the filtered products
      const filteredIds = filteredProducts.map(p => p.id);
      setSelectedProducts(prev => prev.filter(id => !filteredIds.includes(id)));
    } else {
      // Select all filtered products, keeping previously selected items
      const filteredIds = filteredProducts.map(p => p.id);
      setSelectedProducts(prev => Array.from(new Set([...prev, ...filteredIds])));
    }
    setDeleteConfirmStep(0);
  }

  return (
    <div className="space-y-6 overflow-hidden">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold">Products</h1>
          <p className="text-sm text-muted-foreground">
            Manage your inventory ({filteredProducts.length} products)
            {selectedCategory && selectedCategory !== "All" && (
              <span className="ml-1">
                — <strong>{selectedCategory}</strong>
              </span>
            )}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button 
            variant={showMobileSearch ? "default" : "outline"} 
            size="sm" 
            onClick={() => setShowMobileSearch(!showMobileSearch)} 
            className="sm:hidden"
          >
            <Search className="h-4 w-4" />
          </Button>
          <Button 
            variant="outline" 
            size="sm" 
            onClick={() => setViewMode(viewMode === "grid" ? "list" : "grid")} 
            className="border-blue-200 dark:border-blue-800 hover:bg-blue-50 dark:hover:bg-blue-900/20"
            title={`Current view: ${viewMode}. Click to change.`}
          >
            {viewMode === "grid" ? <List className="h-4 w-4" /> : <Grid className="h-4 w-4" />}
          </Button>
          <Button size="sm" onClick={() => setShowAddModal(true)} className="hidden sm:flex bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white shadow-md shadow-blue-500/25">
            <Plus className="h-4 w-4 mr-1" />
            Add Product
          </Button>
        </div>
      </div>

      {selectedCategory && selectedCategory !== "All" && (
        <div className="flex items-center gap-2">
          <Badge variant="secondary" className="flex items-center gap-2">
            Filtered by: {selectedCategory}
            <Button
              variant="ghost"
              size="sm"
              className="h-4 w-4 p-0 hover:bg-transparent"
              onClick={handleClearCategoryFilter}
            >
              <X className="h-3 w-3" />
            </Button>
          </Badge>
        </div>
      )}

      {/* Search and Filters */}
      <Card className={showMobileSearch ? "block" : "hidden sm:block"}>
        <CardContent className="pt-6">
          <div className="space-y-3">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search products..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                <SelectTrigger className="w-full sm:w-36">
                  <SelectValue placeholder="Category" />
                </SelectTrigger>
                <SelectContent>
                  {categories.map((category) => (
                    <SelectItem key={category.id} value={category.name}>
                      {category.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={sortBy} onValueChange={setSortBy}>
                <SelectTrigger className="w-full sm:w-44">
                  <SelectValue placeholder="Sort by" />
                </SelectTrigger>
                <SelectContent>
                  {sortOptions.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button variant="outline" size="sm" onClick={() => setShowFilters(!showFilters)} className="w-full sm:w-auto">
                <Filter className="h-4 w-4 mr-2" />
                Filters
              </Button>
            </div>

            {/* Advanced Filters */}
            {showFilters && (
              <div className="border-t pt-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="text-sm font-medium mb-2 block">Stock Status</label>
                    <div className="space-y-2">
                      <div className="flex items-center space-x-2">
                        <Checkbox id="in-stock" checked={stockFilter.includes("in-stock")} onCheckedChange={(checked) => setStockFilter(prev => checked ? [...prev, "in-stock"] : prev.filter(f => f !== "in-stock"))} />
                        <label htmlFor="in-stock" className="text-sm">
                          In Stock
                        </label>
                      </div>
                      <div className="flex items-center space-x-2">
                        <Checkbox id="low-stock" checked={stockFilter.includes("low-stock")} onCheckedChange={(checked) => setStockFilter(prev => checked ? [...prev, "low-stock"] : prev.filter(f => f !== "low-stock"))} />
                        <label htmlFor="low-stock" className="text-sm">
                          Low Stock
                        </label>
                      </div>
                      <div className="flex items-center space-x-2">
                        <Checkbox id="out-of-stock" checked={stockFilter.includes("out-of-stock")} onCheckedChange={(checked) => setStockFilter(prev => checked ? [...prev, "out-of-stock"] : prev.filter(f => f !== "out-of-stock"))} />
                        <label htmlFor="out-of-stock" className="text-sm">
                          Out of Stock
                        </label>
                      </div>
                    </div>
                  </div>
                  <div>
                    <label className="text-sm font-medium mb-2 block">Price Range</label>
                    <div className="space-y-2">
                      <Input placeholder="Min price" type="number" value={minPrice} onChange={e => setMinPrice(e.target.value)} />
                      <Input placeholder="Max price" type="number" value={maxPrice} onChange={e => setMaxPrice(e.target.value)} />
                    </div>
                  </div>
                </div>
                <div className="flex justify-end mt-3">
                  <Button variant="ghost" size="sm" onClick={() => { setStockFilter([]); setMinPrice(""); setMaxPrice(""); }}>Clear Filters</Button>
                </div>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Bulk Actions */}
      {selectedProducts.length > 0 && (
        <Card>
          <CardContent className="pt-4 sm:pt-6">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 sm:gap-4">
              <div className="flex items-center gap-3 sm:gap-4">
                <Checkbox checked={selectedProducts.length === products.length} onCheckedChange={handleSelectAll} />
                <span className="text-sm font-medium">{selectedProducts.length} products selected</span>
              </div>
              <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                <Button 
                  variant={deleteConfirmStep === 0 ? "destructive" : "default"} 
                  size="sm" 
                  onClick={handleBulkDelete}
                  className={`w-full sm:w-auto ${deleteConfirmStep === 1 ? "bg-red-600 hover:bg-red-700 text-white shadow-sm" : ""}`}
                >
                  <Trash2 className="h-4 w-4 mr-2" />
                  {deleteConfirmStep === 0 ? "Delete Selected" : "Click again to confirm"}
                </Button>
                {deleteConfirmStep === 1 && (
                  <Button variant="ghost" size="sm" onClick={() => setDeleteConfirmStep(0)} className="w-full sm:w-auto">
                    Cancel
                  </Button>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Products Display */}
      {viewMode === "grid" ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4 overflow-hidden">
          {filteredProducts.map((product) => (
            <Card key={product.id} className="hover:shadow-lg hover:shadow-blue-500/5 transition-all duration-300 group border-blue-50 dark:border-slate-800 overflow-hidden">
              <CardContent className="p-3 sm:p-4">
                <div className="flex items-start gap-2 sm:gap-4">
                  <Checkbox
                    checked={selectedProducts.includes(product.id)}
                    onCheckedChange={() => handleSelectProduct(product.id)}
                    className="mt-1"
                  />
                  <div className="relative overflow-hidden rounded-xl">
                    <img
                      src={product.image_url || "/placeholder.svg?height=64&width=64"}
                      alt={product.name}
                      className="w-12 h-12 sm:w-16 sm:h-16 rounded-xl object-cover bg-blue-50 dark:bg-slate-800 cursor-pointer group-hover:scale-110 transition-transform duration-300"
                      onClick={() => setSelectedProduct(product)}
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-semibold truncate pr-2" title={product.name}>{product.name}</h3>
                    <p className="text-sm text-muted-foreground truncate">
                      {categories.find((c) => c.id === product.category_id)?.name || "No Category"}
                    </p>
                    <div className="flex items-center gap-2 mt-2">
                      <span
                        className={`text-xs font-medium px-2.5 py-1 rounded-full ${product.current_stock > 0
                          ? product.current_stock <= (product.min_stock_level || 0)
                            ? "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400"
                            : "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400"
                          : "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400"
                          }`}
                      >
                        {product.current_stock > 0
                          ? product.current_stock <= (product.min_stock_level || 0)
                            ? `Low: ${product.current_stock}`
                            : `${product.current_stock} in stock`
                          : "Out of stock"}
                      </span>
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs sm:text-sm">
                      <span><span className="text-muted-foreground">Sale:</span> <span className="font-medium">{formatCurrency((product.selling_price || 0))}</span></span>
                      <span className="hidden sm:inline"><span className="text-muted-foreground">Profit:</span> <span className="text-emerald-600 dark:text-emerald-400 font-medium">{formatCurrency(((product.selling_price || 0) - (product.cost_price || 0)))}</span></span>
                    </div>
                  </div>
                </div>
                <div className="flex justify-end gap-1 mt-4 pt-3 border-t border-blue-50 dark:border-slate-800">
                  <Button variant="ghost" size="sm" onClick={() => setSelectedProduct(product)} className="text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/20">
                    <Eye className="h-4 w-4" />
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => handleEditProduct(product)} className="text-slate-600 dark:text-slate-400 hover:bg-blue-50 dark:hover:bg-blue-900/20">
                    <Edit className="h-4 w-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <Card className="overflow-hidden">
          <CardContent className="p-0">
            <div className="divide-y">
              {filteredProducts.map((product) => (
                <div key={product.id} className={`${settings.compactMode ? 'px-2 py-1.5 sm:p-3' : 'px-3 py-2 sm:p-4'} hover:bg-muted/50 flex items-center gap-2 sm:gap-4 overflow-hidden`}>
                  <div className="flex items-center gap-2 sm:gap-4 flex-1 min-w-0">
                    <Checkbox
                      checked={selectedProducts.includes(product.id)}
                      onCheckedChange={() => handleSelectProduct(product.id)}
                      className="shrink-0"
                    />
                    
                    {!settings.compactMode && (
                      <img
                        src={product.image_url || "/placeholder.svg?height=48&width=48"}
                        alt={product.name}
                        className="w-10 h-10 sm:w-12 sm:h-12 rounded object-cover bg-muted cursor-pointer shrink-0 hidden sm:block"
                        onClick={() => setSelectedProduct(product)}
                      />
                    )}
                    
                    <div className="flex-1 min-w-0">
                      <h3 className="font-semibold text-sm sm:text-base truncate cursor-pointer hover:text-blue-600" title={product.name} onClick={() => setSelectedProduct(product)}>
                        {product.name}
                      </h3>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[10px] sm:text-xs text-muted-foreground mt-0.5">
                        <span className="truncate max-w-[80px] sm:max-w-none">{categories.find((c) => c.id === product.category_id)?.name || "No Category"}</span>
                        <span className="hidden sm:inline">•</span>
                        <span className={`hidden sm:inline ${
                          product.current_stock > 0 
                            ? product.current_stock <= (product.min_stock_level || 0) 
                              ? "text-amber-600 font-medium" 
                              : "text-emerald-600" 
                            : "text-red-600 font-bold"
                        }`}>
                          {product.current_stock > 0 ? `${product.current_stock} left` : 'Out'}
                        </span>
                      </div>
                    </div>
                  </div>
                  
                  <div className="flex items-center gap-2 sm:gap-3 shrink-0">
                    <div className="text-right">
                      <p className="text-sm font-semibold">{formatCurrency((product.selling_price || 0))}</p>
                      {!settings.compactMode && (
                        <p className="text-[10px] text-muted-foreground hidden sm:block">Profit: {formatCurrency(((product.selling_price || 0) - (product.cost_price || 0)))}</p>
                      )}
                    </div>
                    <div className="flex gap-1 border-l pl-2 border-border ml-1 sm:ml-2">
                      <Button variant="ghost" size="sm" className="h-7 w-7 sm:h-8 sm:w-8 p-0" onClick={() => setSelectedProduct(product)}>
                        <Eye className="h-3 w-3 sm:h-4 sm:w-4" />
                      </Button>
                      <Button variant="ghost" size="sm" className="h-7 w-7 sm:h-8 sm:w-8 p-0" onClick={() => handleEditProduct(product)}>
                        <Edit className="h-3 w-3 sm:h-4 sm:w-4" />
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Show empty state if no products */}
      {filteredProducts.length === 0 && !loading && (
        <Card>
          <CardContent className="py-12 text-center">
            <div className="text-muted-foreground">
              <h3 className="text-lg font-medium mb-2">No products found</h3>
              <p className="mb-4">
                {searchTerm || categoryFilter !== "All"
                  ? "Try adjusting your search or filters"
                  : "Start by adding your first product"}
              </p>
              <Button onClick={() => setShowAddModal(true)}>
                <Plus className="h-4 w-4 mr-2" />
                Add Product
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Modals */}
      {selectedProduct && (
        <ProductDetailModal
          product={{
            ...selectedProduct,
            category: categories.find((c) => c.id === selectedProduct.category_id)?.name || "Uncategorized"
          }}
          onClose={() => setSelectedProduct(null)}
          onEdit={handleEditProduct}
        />
      )}
      {showAddModal && <AddProductModal onClose={() => setShowAddModal(false)} onAddProduct={handleAddProduct} />}
      {editingProduct && (
        <EditProductModal
          product={editingProduct}
          onClose={() => setEditingProduct(null)}
          onEditProduct={handleUpdateProduct}
        />
      )}

      {/* Mobile Floating Action Button */}
      <div className="fixed inset-0 mx-auto w-full max-w-[480px] pointer-events-none z-50">
        <div className="absolute bottom-20 right-4 pointer-events-auto">
          <Button size="icon" onClick={() => setShowAddModal(true)} className="h-14 w-14 rounded-full bg-gradient-to-r from-blue-600 to-indigo-600 shadow-xl shadow-blue-500/40 text-white">
            <Plus className="h-6 w-6" />
          </Button>
        </div>
      </div>
    </div>
  )
}
