"use client"

import { useState, useEffect, useRef } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { ArrowLeft, Check } from "lucide-react"
import { ImageUploader } from "@/components/ui/image-uploader"
import { useToast } from "@/hooks/use-toast"
import { useSettings } from "@/components/settings-provider"

interface AddProductModalProps {
  onClose: () => void
  onAddProduct: (product: any) => Promise<void>
}

export function AddProductModal({ onClose, onAddProduct }: AddProductModalProps) {
  const { settings } = useSettings();
  
  const [formData, setFormData] = useState({
    name: "",
    category: "",
    purchasePrice: "",
    salePrice: "",
    stock: "",
    minStock: "",
    description: "",
    youtubeLink: "",
  })
  const [imageUrls, setImageUrls] = useState<string[]>([])
  const [categories, setCategories] = useState<any[]>([])
  const [loadingCategories, setLoadingCategories] = useState(true)
  const { toast } = useToast()

  // Refs for auto-focus flow
  const stockRef = useRef<HTMLInputElement>(null)
  const minStockRef = useRef<HTMLInputElement>(null)
  const descRef = useRef<HTMLTextAreaElement>(null)
  const purchaseRef = useRef<HTMLInputElement>(null)
  const saleRef = useRef<HTMLInputElement>(null)
  const youtubeRef = useRef<HTMLInputElement>(null)
  const submitRef = useRef<HTMLButtonElement>(null)

  const [categoryOpen, setCategoryOpen] = useState(false)

  const handleKeyDown = (
    e: React.KeyboardEvent,
    nextRef?: React.RefObject<HTMLElement>,
    action?: () => void
  ) => {
    // 13 is the standard enter keycode, but some mobile keyboards use it specifically for 'Next'
    if (e.key === 'Enter' || e.keyCode === 13) {
      e.preventDefault()
      if (action) {
        action()
      } else if (nextRef && nextRef.current) {
        nextRef.current.focus()
      }
    }
  }

  const loadCategories = async () => {
    try {
      setLoadingCategories(true)
      const { getCategories } = await import("@/lib/database")
      const categoriesData = await getCategories()
      setCategories(categoriesData || [])
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to load categories. Please try again.",
        variant: "destructive",
      })
    } finally {
      setLoadingCategories(false)
    }
  }

  useEffect(() => {
    loadCategories()
  }, [toast])

  useEffect(() => {
    const handleCategoryUpdates = () => loadCategories()
    window.addEventListener('categoriesUpdated', handleCategoryUpdates)
    return () => window.removeEventListener('categoriesUpdated', handleCategoryUpdates)
  }, [])

  const handleInputChange = (field: string, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }))
  }

  const [isSubmitting, setIsSubmitting] = useState(false)

  const handleSubmit = async () => {
    if (!formData.name || !formData.category || !formData.purchasePrice || !formData.salePrice || !formData.stock) {
      toast({
        title: "Missing Information",
        description: "Please fill in all required fields (Name, Category, Stock, Prices).",
        variant: "destructive",
      })
      return
    }

    const selectedCategory = categories.find((cat) => cat.name === formData.category)
    if (!selectedCategory) {
      toast({
        title: "Invalid Category",
        description: "Please select a valid category.",
        variant: "destructive",
      })
      return
    }

    const newProduct = {
      id: `product_${Date.now()}`,
      name: formData.name,
      category_id: selectedCategory.id,
      cost_price: Number(formData.purchasePrice),
      selling_price: Number(formData.salePrice),
      current_stock: Number(formData.stock),
      min_stock_level: Number(formData.minStock) || 5,
      description: formData.description,
      youtube_link: formData.youtubeLink,
      specifications: {},
      images: imageUrls,
      image_url: imageUrls[0] || undefined,
      is_active: true,
      sku: `SKU-${Date.now()}`,
      profit: Number(formData.salePrice) - Number(formData.purchasePrice),
      profit_margin: (
        ((Number(formData.salePrice) - Number(formData.purchasePrice)) / Number(formData.purchasePrice)) *
        100
      ).toFixed(1),
      status: Number(formData.stock) <= Number(formData.minStock || 5) ? "Low Stock" : "In Stock",
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }

    setIsSubmitting(true)
    try {
      await onAddProduct(newProduct)
      onClose()
    } catch (error) {
      console.error("[v0] Product submission failed:", error)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex flex-col items-center justify-start sm:justify-center p-0 sm:p-4 z-[60] backdrop-blur-sm overflow-hidden">
      <Card className="w-full h-full sm:h-auto sm:max-h-[90vh] sm:max-w-xl overflow-hidden flex flex-col shadow-2xl rounded-none sm:rounded-xl border-blue-100 dark:border-slate-800">
        <CardHeader className="flex flex-row items-center justify-start gap-3 pb-4 border-b shrink-0 bg-background sticky top-0 z-10">
          <Button variant="ghost" size="icon" onClick={onClose} className="rounded-full shrink-0 -ml-2 hover:bg-slate-100 dark:hover:bg-slate-800">
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <CardTitle className="text-xl">Add Product</CardTitle>
            <CardDescription className="text-xs">Fast entry mode</CardDescription>
          </div>
        </CardHeader>
        
        <CardContent className="flex-1 overflow-y-auto p-4 sm:p-6">
          <div className="space-y-5 animate-in fade-in duration-300">
            {/* Auto-focus Flow: Name -> Category -> Stock -> MinStock -> Desc -> Cost -> Sale -> YT */}
            
            <div className="space-y-2">
              <Label htmlFor="name">Product Name <span className="text-red-500">*</span></Label>
              <Input
                id="name"
                value={formData.name}
                autoFocus
                enterKeyHint="next"
                onChange={(e) => handleInputChange("name", e.target.value)}
                onKeyDown={(e) => handleKeyDown(e, undefined, () => setCategoryOpen(true))}
                placeholder="Enter product name"
                className="transition-all focus-visible:ring-blue-500 bg-slate-50 dark:bg-slate-900/50"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="category">Category <span className="text-red-500">*</span></Label>
              <Select 
                open={categoryOpen} 
                onOpenChange={setCategoryOpen}
                value={formData.category} 
                onValueChange={(value) => {
                  handleInputChange("category", value)
                  // Close dropdown and jump to Stock
                  setCategoryOpen(false)
                  setTimeout(() => stockRef.current?.focus(), 250)
                }}
              >
                <SelectTrigger className="transition-all focus-visible:ring-blue-500 bg-slate-50 dark:bg-slate-900/50">
                  <SelectValue placeholder={loadingCategories ? "Loading..." : "Select category"} />
                </SelectTrigger>
                <SelectContent className="z-[70]">
                  {categories.map((category) => (
                    <SelectItem key={category.id} value={category.name}>
                      {category.name}
                    </SelectItem>
                  ))}
                  {categories.length === 0 && !loadingCategories && (
                    <SelectItem value="no-categories" disabled>
                      No categories available
                    </SelectItem>
                  )}
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="stock">Current Stock <span className="text-red-500">*</span></Label>
                <Input
                  id="stock"
                  ref={stockRef}
                  type="number"
                  enterKeyHint="next"
                  value={formData.stock}
                  onChange={(e) => handleInputChange("stock", e.target.value)}
                  onKeyDown={(e) => handleKeyDown(e, minStockRef)}
                  placeholder="Qty"
                  className="transition-all focus-visible:ring-blue-500 bg-slate-50 dark:bg-slate-900/50"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="minStock">Min Stock Alert</Label>
                <Input
                  id="minStock"
                  ref={minStockRef}
                  type="number"
                  enterKeyHint="next"
                  value={formData.minStock}
                  onChange={(e) => handleInputChange("minStock", e.target.value)}
                  onKeyDown={(e) => handleKeyDown(e, descRef)}
                  placeholder="Alert at"
                  className="transition-all focus-visible:ring-blue-500 bg-slate-50 dark:bg-slate-900/50"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="description">Description <span className="text-muted-foreground font-normal text-xs">(Optional)</span></Label>
              <Textarea
                id="description"
                ref={descRef}
                enterKeyHint="next"
                value={formData.description}
                onChange={(e) => handleInputChange("description", e.target.value)}
                onKeyDown={(e) => handleKeyDown(e, purchaseRef)}
                placeholder="Product details..."
                rows={2}
                className="resize-none transition-all focus-visible:ring-blue-500 bg-slate-50 dark:bg-slate-900/50"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="purchasePrice">Cost Price <span className="text-red-500">*</span></Label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">{settings.currency}</span>
                  <Input
                    id="purchasePrice"
                    ref={purchaseRef}
                    type="number"
                    enterKeyHint="next"
                    value={formData.purchasePrice}
                    onChange={(e) => handleInputChange("purchasePrice", e.target.value)}
                    onKeyDown={(e) => handleKeyDown(e, saleRef)}
                    placeholder="0.00"
                    className="pl-8 transition-all focus-visible:ring-blue-500 bg-slate-50 dark:bg-slate-900/50"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="salePrice">Sale Price <span className="text-red-500">*</span></Label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">{settings.currency}</span>
                  <Input
                    id="salePrice"
                    ref={saleRef}
                    type="number"
                    enterKeyHint="next"
                    value={formData.salePrice}
                    onChange={(e) => handleInputChange("salePrice", e.target.value)}
                    onKeyDown={(e) => handleKeyDown(e, youtubeRef)}
                    placeholder="0.00"
                    className="pl-8 transition-all focus-visible:ring-blue-500 bg-slate-50 dark:bg-slate-900/50"
                  />
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="youtubeLink">YouTube Video Link <span className="text-muted-foreground font-normal text-xs">(Optional)</span></Label>
              <Input
                id="youtubeLink"
                ref={youtubeRef}
                enterKeyHint="done"
                value={formData.youtubeLink}
                onChange={(e) => handleInputChange("youtubeLink", e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.keyCode === 13) {
                    e.preventDefault();
                    // Jump to Submit button
                    submitRef.current?.focus();
                  }
                }}
                placeholder="https://youtube.com/watch?v=..."
                className="transition-all focus-visible:ring-blue-500 bg-slate-50 dark:bg-slate-900/50"
              />
            </div>

            <div className="pt-2 pb-6">
              <ImageUploader
                images={imageUrls}
                onImagesChange={setImageUrls}
                label="Product Images"
                showMainBadge={true}
                maxImages={10}
              />
            </div>
          </div>
        </CardContent>
        
        <div className="p-4 sm:p-6 border-t bg-background shrink-0">
          <Button 
            ref={submitRef}
            onClick={handleSubmit}
            disabled={isSubmitting}
            className="w-full py-6 text-base font-semibold bg-blue-600 hover:bg-blue-700 text-white shadow-md transition-all active:scale-[0.98]"
          >
            {isSubmitting ? "Saving Product..." : "Save Product"}
            {!isSubmitting && <Check className="h-5 w-5 ml-2" />}
          </Button>
        </div>
      </Card>
    </div>
  )
}
