"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { X, Plus, Trash2, ChevronLeft, ChevronRight, Check } from "lucide-react"
import { ImageUploader } from "@/components/ui/image-uploader"
import { useToast } from "@/hooks/use-toast"
import { syncManager } from "@/lib/sync-manager"
import { useSettings } from "@/components/settings-provider"

interface EditProductModalProps {
  product: any
  onClose: () => void
  onEditProduct: (product: any) => void
}

export function EditProductModal({ product, onClose, onEditProduct }: EditProductModalProps) {
  const { formatCurrency, settings } = useSettings();

  const [currentStep, setCurrentStep] = useState(1)
  const totalSteps = 4

  const [formData, setFormData] = useState({
    name: product.name || "",
    category: "",
    purchasePrice: product.cost_price?.toString() || "",
    salePrice: product.selling_price?.toString() || "",
    stock: product.current_stock?.toString() || "",
    minStock: product.min_stock_level?.toString() || "",
    description: product.description || "",
    youtubeLink: product.youtube_link || "",
    specifications: product.specifications || ({} as Record<string, string>),
  })

  const [imageUrls, setImageUrls] = useState<string[]>(
    product.images || (product.image_url ? [product.image_url] : [])
  )
  const [newSpecKey, setNewSpecKey] = useState("")
  const [newSpecValue, setNewSpecValue] = useState("")
  const [categories, setCategories] = useState<any[]>([])
  const [loadingCategories, setLoadingCategories] = useState(true)
  const { toast } = useToast()

  const loadCategories = async () => {
    try {
      setLoadingCategories(true)
      const { getCategories } = await import("@/lib/database")
      const categoriesData = await getCategories()
      setCategories(categoriesData || [])

      // Auto-set the category dropdown name based on product.category_id
      if (product.category_id && categoriesData) {
        const found = categoriesData.find((c: any) => c.id === product.category_id)
        if (found) {
          setFormData((prev) => ({ ...prev, category: found.name }))
        }
      }
    } catch (error) {
      console.error("[v0] Failed to load categories:", error)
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
  }, [])

  const handleInputChange = (field: string, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }))
  }

  const handleNext = () => {
    if (currentStep === 1) {
      if (!formData.name || !formData.category || !formData.stock) {
        toast({
          title: "Missing Information",
          description: "Please fill in all required fields (Name, Category, Stock).",
          variant: "destructive",
        })
        return
      }
    } else if (currentStep === 2) {
      if (!formData.purchasePrice || !formData.salePrice) {
        toast({
          title: "Missing Pricing",
          description: "Please set purchase and sale prices.",
          variant: "destructive",
        })
        return
      }
    }

    if (currentStep < totalSteps) setCurrentStep((prev) => prev + 1)
  }

  const handlePrev = () => {
    if (currentStep > 1) setCurrentStep((prev) => prev - 1)
  }

  const addSpecification = () => {
    if (newSpecKey && newSpecValue) {
      setFormData((prev) => ({
        ...prev,
        specifications: { ...prev.specifications, [newSpecKey]: newSpecValue },
      }))
      setNewSpecKey("")
      setNewSpecValue("")
    }
  }

  const removeSpecification = (key: string) => {
    setFormData((prev) => {
      const newSpecs = { ...prev.specifications }
      delete newSpecs[key]
      return { ...prev, specifications: newSpecs }
    })
  }



  const handleSubmit = () => {
    if (!formData.name || !formData.category || !formData.purchasePrice || !formData.salePrice || !formData.stock) {
      toast({
        title: "Missing Information",
        description: "Please fill in all required fields.",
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

    const finalSpecs = { ...formData.specifications }
    if (newSpecKey && newSpecValue) {
      finalSpecs[newSpecKey] = newSpecValue
    }

    const finalImages = [...imageUrls]

    // Compute stock delta for safe multi-admin sync
    // Instead of "set stock to X", we track "change stock by +/-N"
    const originalStock = product.current_stock || 0
    const newStock = Number(formData.stock)
    const stockDelta = newStock - originalStock

    const updatedProduct = {
      ...product,
      name: formData.name,
      category_id: selectedCategory.id,
      cost_price: Number(formData.purchasePrice),
      selling_price: Number(formData.salePrice),
      current_stock: newStock,
      _stockDelta: stockDelta, // Delta for atomic sync (e.g., +100 instead of "set to 189")
      _originalStock: originalStock, // Original value for conflict detection
      min_stock_level: Number(formData.minStock) || 5,
      description: formData.description,
      youtube_link: formData.youtubeLink,
      specifications: finalSpecs,
      images: finalImages,
      image_url: finalImages[0] || undefined,
      is_active: product.is_active !== undefined ? product.is_active : true,
      profit: Number(formData.salePrice) - Number(formData.purchasePrice),
      profit_margin: (
        ((Number(formData.salePrice) - Number(formData.purchasePrice)) / Number(formData.purchasePrice)) *
        100
      ).toFixed(1),
      status: newStock <= Number(formData.minStock || 5) ? "Low Stock" : "In Stock",
      updated_at: new Date().toISOString(),
    }

    onEditProduct(updatedProduct)
    onClose()
  }

  const renderProgress = () => {
    const steps = ["Basic Info", "Pricing", "Specifications", "Media"]

    return (
      <div className="mb-8">
        <div className="flex items-center justify-between relative px-2 sm:px-4">
          <div className="absolute left-[10%] right-[10%] top-1/2 -mt-px w-[80%] h-0.5 bg-muted -z-10" />
          {[1, 2, 3, 4].map((step) => {
            const isCompleted = currentStep > step
            const isCurrent = currentStep === step

            return (
              <div key={step} className="flex flex-col items-center">
                <div
                  className={`flex items-center justify-center w-8 h-8 rounded-full text-sm font-medium border-2 mb-2 transition-all duration-300
                    ${isCurrent ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400 dark:border-blue-500 scale-110 shadow-sm' :
                      isCompleted ? 'border-emerald-500 bg-emerald-500 text-white' :
                        'border-muted bg-background text-muted-foreground'}`}
                >
                  {isCompleted ? <Check className="h-4 w-4" /> : step}
                </div>
                <span className={`text-xs font-medium hidden sm:block ${isCurrent ? 'text-blue-700 dark:text-blue-400' :
                    isCompleted ? 'text-emerald-600 dark:text-emerald-500' :
                      'text-muted-foreground'
                  }`}>
                  {steps[step - 1]}
                </span>
              </div>
            )
          })}
        </div>
      </div>
    )
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-[60] backdrop-blur-sm">
      <Card className="w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col shadow-2xl border-blue-100 dark:border-slate-800">
        <CardHeader className="flex flex-row items-center justify-between pb-4 border-b">
          <div>
            <CardTitle className="text-xl">Edit Product</CardTitle>
            <CardDescription>Step {currentStep} of {totalSteps}</CardDescription>
          </div>
          <Button variant="ghost" size="icon" onClick={onClose} className="rounded-full hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-950/50">
            <X className="h-5 w-5" />
          </Button>
        </CardHeader>

        <CardContent className="flex-1 overflow-y-auto p-6">
          {renderProgress()}

          <div className="min-h-[300px] animate-in fade-in slide-in-from-bottom-4 duration-300">
            {currentStep === 1 && (
              <div className="space-y-5">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div className="space-y-2">
                    <Label htmlFor="name">Product Name <span className="text-red-500">*</span></Label>
                    <Input
                      id="name"
                      value={formData.name}
                      autoFocus
                      onChange={(e) => handleInputChange("name", e.target.value)}
                      placeholder="Enter product name"
                      className="transition-all focus-visible:ring-blue-500"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="category">Category <span className="text-red-500">*</span></Label>
                    <Select value={formData.category} onValueChange={(value) => handleInputChange("category", value)}>
                      <SelectTrigger className="transition-all focus-visible:ring-blue-500">
                        <SelectValue placeholder={loadingCategories ? "Loading..." : "Select category"} />
                      </SelectTrigger>
                      <SelectContent className="z-[70]">
                        {categories.map((category) => (
                          <SelectItem key={category.id} value={category.name}>
                            {category.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="stock">Current Stock <span className="text-red-500">*</span></Label>
                    <Input
                      id="stock"
                      type="number"
                      value={formData.stock}
                      onChange={(e) => handleInputChange("stock", e.target.value)}
                      placeholder="Quantity"
                      className="transition-all focus-visible:ring-blue-500"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="minStock">Minimum Stock Level</Label>
                    <Input
                      id="minStock"
                      type="number"
                      value={formData.minStock}
                      onChange={(e) => handleInputChange("minStock", e.target.value)}
                      placeholder="Alert threshold"
                      className="transition-all focus-visible:ring-blue-500"
                    />
                  </div>
                  <div className="space-y-2 md:col-span-2">
                    <Label htmlFor="description">Description</Label>
                    <Textarea
                      id="description"
                      value={formData.description}
                      onChange={(e) => handleInputChange("description", e.target.value)}
                      placeholder="Provide product details..."
                      rows={4}
                      className="resize-none transition-all focus-visible:ring-blue-500"
                    />
                  </div>
                </div>
              </div>
            )}

            {currentStep === 2 && (
              <div className="space-y-5">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div className="space-y-2">
                    <Label htmlFor="purchasePrice">Purchase Price (Cost) <span className="text-red-500">*</span></Label>
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">{settings.currency}</span>
                      <Input
                        id="purchasePrice"
                        type="number"
                        value={formData.purchasePrice}
                        autoFocus
                        onChange={(e) => handleInputChange("purchasePrice", e.target.value)}
                        placeholder="0.00"
                        className="pl-12 transition-all focus-visible:ring-blue-500"
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="salePrice">Sale Price (Retail) <span className="text-red-500">*</span></Label>
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">{settings.currency}</span>
                      <Input
                        id="salePrice"
                        type="number"
                        value={formData.salePrice}
                        onChange={(e) => handleInputChange("salePrice", e.target.value)}
                        placeholder="0.00"
                        className="pl-12 transition-all focus-visible:ring-blue-500"
                      />
                    </div>
                  </div>
                  {formData.purchasePrice && formData.salePrice && (
                    <div className="md:col-span-2 p-5 bg-gradient-to-br from-emerald-50 to-blue-50 dark:from-emerald-950/20 dark:to-blue-900/10 rounded-xl border border-emerald-100 dark:border-emerald-900/30">
                      <h3 className="font-semibold mb-3 flex items-center gap-2">
                        <span className="bg-emerald-100 text-emerald-700 dark:bg-emerald-900 dark:text-emerald-400 p-1 rounded">💰</span>
                        Profit Analysis
                      </h3>
                      <div className="grid grid-cols-2 gap-4">
                        <div className="bg-white/50 dark:bg-black/20 p-3 rounded-lg">
                          <span className="text-xs uppercase tracking-wider text-muted-foreground font-semibold">Profit per unit</span>
                          <p className="text-2xl mt-1 font-bold text-emerald-600 dark:text-emerald-400">
                            {formatCurrency((Number(formData.salePrice) - Number(formData.purchasePrice)))}
                          </p>
                        </div>
                        <div className="bg-white/50 dark:bg-black/20 p-3 rounded-lg">
                          <span className="text-xs uppercase tracking-wider text-muted-foreground font-semibold">Profit margin</span>
                          <p className="text-2xl mt-1 font-bold text-emerald-600 dark:text-emerald-400">
                            {(
                              ((Number(formData.salePrice) - Number(formData.purchasePrice)) /
                                Number(formData.purchasePrice)) *
                              100
                            ).toFixed(1)}
                            %
                          </p>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {currentStep === 3 && (
              <div className="space-y-6">
                <div>
                  <h3 className="text-lg font-medium mb-1">Specifications</h3>
                  <p className="text-sm text-muted-foreground mb-4">Add custom details like Brand, Color, Weight, etc.</p>
                </div>

                <div className="flex gap-3">
                  <div className="flex-1 space-y-1">
                    <Input
                      placeholder="e.g. Brand"
                      value={newSpecKey}
                      autoFocus
                      onChange={(e) => setNewSpecKey(e.target.value)}
                      className="transition-all focus-visible:ring-blue-500"
                    />
                  </div>
                  <div className="flex-[2] space-y-1">
                    <Input
                      placeholder="e.g. Apple"
                      value={newSpecValue}
                      onChange={(e) => setNewSpecValue(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && addSpecification()}
                      className="transition-all focus-visible:ring-blue-500"
                    />
                  </div>
                  <Button onClick={addSpecification} type="button" variant="secondary" className="px-5">
                    <Plus className="h-4 w-4 mr-2" /> Add
                  </Button>
                </div>

                <div className="space-y-2 mt-4 bg-muted/30 rounded-xl p-4 min-h-[150px] border border-dashed border-muted-foreground/30">
                  {Object.keys(formData.specifications || {}).length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center text-muted-foreground opacity-60 pt-4">
                      <p className="text-sm">No specifications added yet</p>
                      <p className="text-xs mt-1">Add specs above like "Brand: Apple" or "Output: 5V"</p>
                    </div>
                  ) : (
                    Object.entries(formData.specifications as Record<string, string>).map(([key, value]) => (
                      <div key={key} className="flex items-center justify-between p-3 bg-background border rounded-lg shadow-sm group hover:border-blue-200 dark:hover:border-blue-800 transition-colors">
                        <div>
                          <span className="font-semibold text-foreground/80">{key}:</span>
                          <span className="ml-3 text-foreground">{value}</span>
                        </div>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => removeSpecification(key)}
                          className="h-8 w-8 text-muted-foreground hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/50 opacity-0 group-hover:opacity-100 transition-all"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {currentStep === 4 && (
              <div className="space-y-6">
                <div>
                  <h3 className="text-lg font-medium mb-1">Product Media</h3>
                  <p className="text-sm text-muted-foreground mb-4">Add images and a YouTube video link to showcase the product.</p>
                </div>

                <div className="space-y-3 p-5 bg-blue-50/50 dark:bg-blue-950/10 rounded-xl border border-blue-100 dark:border-blue-900/30">
                  <Label htmlFor="youtubeLink" className="font-semibold text-blue-800 dark:text-blue-300">YouTube Video Review/Demo</Label>
                  <Input
                    id="youtubeLink"
                    value={formData.youtubeLink}
                    onChange={(e) => handleInputChange("youtubeLink", e.target.value)}
                    placeholder="https://youtube.com/watch?v=..."
                    className="transition-all focus-visible:ring-blue-500 bg-white dark:bg-background"
                  />
                  <p className="text-xs text-blue-600/70 dark:text-blue-400/70 ml-1">Optional. Adds a video player to the product details.</p>
                </div>

                <div className="pt-2">
                  <ImageUploader
                    images={imageUrls}
                    onImagesChange={setImageUrls}
                    label="Product Images"
                    showMainBadge={true}
                    maxImages={10}
                  />
                </div>
              </div>
            )}
          </div>
        </CardContent>

        <div className="p-4 sm:p-6 border-t bg-muted/10 flex items-center justify-between">
          <Button
            variant="outline"
            onClick={currentStep === 1 ? onClose : handlePrev}
            className="w-24 border-gray-200 dark:border-gray-800"
          >
            {currentStep === 1 ? 'Cancel' : (
              <><ChevronLeft className="h-4 w-4 mr-1" /> Back</>
            )}
          </Button>

          {currentStep < totalSteps ? (
            <Button
              onClick={handleNext}
              className="w-28 bg-blue-600 hover:bg-blue-700 text-white shadow-sm transition-all hover:shadow-md hover:-translate-y-0.5"
            >
              Next <ChevronRight className="h-4 w-4 ml-1" />
            </Button>
          ) : (
            <Button
              onClick={handleSubmit}
              className="px-6 bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white shadow-md shadow-emerald-500/20 transition-all hover:shadow-lg hover:-translate-y-0.5"
            >
              <Check className="h-4 w-4 mr-2" />
              Complete & Update
            </Button>
          )}
        </div>
      </Card>
    </div>
  )
}
