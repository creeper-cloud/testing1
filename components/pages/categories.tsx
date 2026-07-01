"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Checkbox } from "@/components/ui/checkbox"
import { Plus, Package, Trash2, X } from "lucide-react"
import { AddCategoryModal } from "@/components/modals/add-category-modal"
import { useToast } from "@/hooks/use-toast"
import { getCategories, deleteCategory, getProducts, type Category } from "@/lib/database"
import { syncManager } from "@/lib/sync-manager"
import { useMutation } from "convex/react"
import { api } from "@convex/_generated/api"

interface CategoriesProps {
  onNavigateToProducts?: (category: string) => void
}

export function Categories({ onNavigateToProducts }: CategoriesProps) {
  const [showAddModal, setShowAddModal] = useState(false)
  const [categories, setCategories] = useState<Category[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedCategories, setSelectedCategories] = useState<string[]>([])
  const [deleteConfirmStep, setDeleteConfirmStep] = useState(0)
  const { toast } = useToast()

  // TEMPORARY: Backfill search keys for older categories
  const backfillMut = useMutation(api.mutations.categories.backfillSearchKeys);
  useEffect(() => {
    backfillMut().then((res: any) => console.log(res)).catch((e: any) => console.error("Category backfill failed:", e));
  }, [backfillMut]);

  const loadCategories = async () => {
    try {
      setLoading(true)
      const categoriesData = await getCategories()

      const categoriesWithCorrectCount = await Promise.all(
        categoriesData.map(async (category: any) => {
          const products = await getProducts(category.id)
          return {
            ...category,
            product_count: products.length,
          }
        }),
      )

      setCategories(categoriesWithCorrectCount)
    } catch (error) {
      console.error("[v0] Failed to load categories:", error)
      toast({
        title: "Error",
        description: "Failed to load categories. Please try again.",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadCategories()
  }, [])

  const handleViewProducts = async (categoryId: string, categoryName: string) => {
    try {
      const categoryProducts = await getProducts(categoryId)

      if (onNavigateToProducts) {
        onNavigateToProducts(categoryName)
        toast({
          title: "Navigating to Products",
          description: `Showing ${categoryProducts.length} products in ${categoryName} category`,
        })
      }
    } catch (error) {
      console.error("[v0] Failed to load category products:", error)
      toast({
        title: "Error",
        description: "Failed to load category products.",
        variant: "destructive",
      })
    }
  }

  const handleCategoryAdded = () => {
    setShowAddModal(false)
    loadCategories() // Reload categories after adding
    toast({
      title: "Category Added",
      description: "Category has been added successfully.",
    })
  }

  const handleSelectCategory = (categoryId: string) => {
    setSelectedCategories((prev) =>
      prev.includes(categoryId) ? prev.filter((id) => id !== categoryId) : [...prev, categoryId],
    )
    setDeleteConfirmStep(0)
  }

  const handleSelectAll = () => {
    if (selectedCategories.length === categories.length) {
      setSelectedCategories([])
    } else {
      setSelectedCategories(categories.map((c) => c.id))
    }
    setDeleteConfirmStep(0)
  }

  const handleBulkDelete = async () => {
    if (deleteConfirmStep === 0) {
      setDeleteConfirmStep(1)
      return
    }

    // Check if any selected category has products
    const categoriesWithProducts = categories.filter(
      (c) => selectedCategories.includes(c.id) && (c.product_count ?? 0) > 0
    )

    if (categoriesWithProducts.length > 0) {
      toast({
        title: "Cannot Delete",
        description: `${categoriesWithProducts.length} selected categor${categoriesWithProducts.length === 1 ? 'y has' : 'ies have'} products and cannot be deleted. Remove their products first.`,
        variant: "destructive",
      })
      setDeleteConfirmStep(0)
      return
    }

    try {
      let count = 0
      for (const id of selectedCategories) {
        await deleteCategory(id)
        await syncManager.deleteCategory(id)
        count++
      }

      // Notify other components that categories have been updated
      window.dispatchEvent(new CustomEvent('categoriesUpdated'))

      toast({
        title: "Categories Deleted",
        description: `${count} categor${count === 1 ? 'y has' : 'ies have'} been moved to the trashbin.`,
      })
      setSelectedCategories([])
      setDeleteConfirmStep(0)
      loadCategories()
    } catch (error: any) {
      console.error("[v0] Failed to delete categories:", error)
      toast({
        title: "Error",
        description: error.message || "Failed to delete categories. Please try again.",
        variant: "destructive",
      })
      setDeleteConfirmStep(0)
    }
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-2xl font-bold">Categories</h1>
            <p className="text-muted-foreground">Organize your products by categories</p>
          </div>
          <Button disabled className="bg-gradient-to-r from-blue-600 to-indigo-600 text-white">
            <Plus className="h-4 w-4 mr-2" />
            Add Category
          </Button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[...Array(6)].map((_, i) => (
            <Card key={i}>
              <div className="animate-pulse">
                <div className="h-48 bg-muted rounded-t-lg"></div>
                <CardHeader>
                  <div className="h-6 bg-muted rounded mb-2"></div>
                  <div className="h-4 bg-muted rounded"></div>
                </CardHeader>
              </div>
            </Card>
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 sm:gap-4">
        <div className="min-w-0 w-full sm:w-auto">
          <h1 className="text-xl sm:text-2xl font-bold truncate">Categories</h1>
          <p className="text-xs sm:text-sm text-muted-foreground truncate">Organize your products by categories</p>
        </div>
        <Button size="sm" onClick={() => setShowAddModal(true)} className="w-full sm:w-auto bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white shadow-md shadow-blue-500/25 shrink-0">
          <Plus className="h-4 w-4 mr-1 sm:mr-2" />
          Add Category
        </Button>
      </div>

      {/* Bulk Actions */}
      {selectedCategories.length > 0 && (
        <Card className="overflow-hidden">
          <CardContent className="p-3 sm:pt-6">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <Checkbox checked={selectedCategories.length === categories.length} onCheckedChange={handleSelectAll} />
                <span className="text-xs sm:text-sm font-medium">{selectedCategories.length} categor{selectedCategories.length === 1 ? 'y' : 'ies'} selected</span>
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
                <Button variant="ghost" size="sm" onClick={() => { setSelectedCategories([]); setDeleteConfirmStep(0) }} className="px-2">
                  <X className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Categories Grid */}
      {categories.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-6 overflow-hidden">
          {categories.map((category) => (
            <Card key={category.id} className="hover:shadow-xl hover:shadow-blue-500/10 transition-all duration-300 cursor-pointer group overflow-hidden border-blue-50 dark:border-slate-800">
              <div className="relative overflow-hidden">
                <img
                  src={category.image_url || "/placeholder.svg?height=200&width=300&query=category"}
                  alt={category.name}
                  className="w-full h-40 sm:h-48 object-cover bg-blue-50 dark:bg-slate-800 group-hover:scale-110 transition-transform duration-500"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
                <div className="absolute top-2 left-2">
                  <Checkbox
                    checked={selectedCategories.includes(category.id)}
                    onCheckedChange={() => handleSelectCategory(category.id)}
                    className="bg-white/80 backdrop-blur-sm border-white/50 data-[state=checked]:bg-blue-600 data-[state=checked]:border-blue-600"
                    onClick={(e) => e.stopPropagation()}
                  />
                </div>
                <div className="absolute bottom-2 left-3 opacity-100 sm:opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                  <span className="text-white text-[10px] sm:text-xs font-medium bg-black/40 sm:bg-white/20 backdrop-blur-sm px-2 py-1 rounded-full">
                    {(category as any).product_count || 0} products
                  </span>
                </div>
              </div>
              <CardHeader className="p-3 sm:p-6 sm:pb-2">
                <CardTitle className="text-base sm:text-lg truncate">
                  {category.name}
                </CardTitle>
                <CardDescription className="text-xs sm:text-sm truncate">{category.description || "No description"}</CardDescription>
              </CardHeader>
              <CardContent className="p-3 sm:p-6 pt-0 sm:pt-4">
                <Button
                  variant="outline"
                  className="w-full border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/20"
                  onClick={() => handleViewProducts(category.id, category.name)}
                >
                  <Package className="h-4 w-4 mr-2" />
                  View Products
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <Card className="border-blue-100 dark:border-slate-800">
          <CardContent className="flex flex-col items-center justify-center py-16">
            <div className="w-16 h-16 bg-blue-100 dark:bg-blue-900/30 rounded-2xl flex items-center justify-center mb-4">
              <Package className="h-8 w-8 text-blue-600 dark:text-blue-400" />
            </div>
            <h3 className="text-lg font-semibold mb-2">No Categories Found</h3>
            <p className="text-muted-foreground text-center mb-6">
              Get started by creating your first product category.
            </p>
            <Button onClick={() => setShowAddModal(true)} className="bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white shadow-md shadow-blue-500/25">
              <Plus className="h-4 w-4 mr-2" />
              Add Category
            </Button>
          </CardContent>
        </Card>
      )}

      {showAddModal && (
        <AddCategoryModal onClose={() => setShowAddModal(false)} onCategoryAdded={handleCategoryAdded} />
      )}
    </div>
  )
}
