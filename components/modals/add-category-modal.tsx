"use client"

import type React from "react"

import { useState } from "react"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { useToast } from "@/hooks/use-toast"
import { syncManager } from "@/lib/sync-manager"
import { ImageUploader } from "@/components/ui/image-uploader"

interface AddCategoryModalProps {
  onClose: () => void
  onCategoryAdded?: () => void
}

export function AddCategoryModal({ onClose, onCategoryAdded }: AddCategoryModalProps) {
  const [formData, setFormData] = useState({
    name: "",
    description: "",
  })
  const [categoryImage, setCategoryImage] = useState<string[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const { toast } = useToast()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)

    try {
      await syncManager.saveCategory({
        name: formData.name.trim(),
        description: formData.description.trim() || undefined,
        image_url: categoryImage[0] || undefined,
      })

      toast({
        title: "Category Added",
        description: `${formData.name} has been added successfully.`,
      })

      // Notify other components that categories have been updated
      window.dispatchEvent(new CustomEvent('categoriesUpdated'))
      
      if (onCategoryAdded) {
        onCategoryAdded()
      } else {
        onClose()
      }
    } catch (error: any) {
      console.error("[v0] Failed to add category:", error)
      
      const errStr = String(error?.data ?? "") + String(error?.message ?? "") + String(error ?? "")
      if (errStr.includes("DUPLICATE_ITEM")) {
        toast({
          title: "Category Already Exists!",
          description: "A category with this exact name already exists. Please choose a different name.",
          variant: "destructive",
        })
        setIsLoading(false)
        return
      }

      toast({
        title: "Error",
        description: "Failed to add category. Please try again.",
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <Dialog open={true} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Add New Category</DialogTitle>
          <DialogDescription>Create a new product category to organize your inventory.</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="space-y-2">
            <Label htmlFor="name">Category Name *</Label>
            <Input
              id="name"
              value={formData.name}
              onChange={(e) => setFormData((prev) => ({ ...prev, name: e.target.value }))}
              placeholder="e.g., Smartphones, Laptops, Accessories"
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">Description</Label>
            <Textarea
              id="description"
              value={formData.description}
              onChange={(e) => setFormData((prev) => ({ ...prev, description: e.target.value }))}
              placeholder="Brief description of this category"
              rows={3}
            />
          </div>

          <ImageUploader
            images={categoryImage}
            onImagesChange={setCategoryImage}
            label="Category Image"
            singleImage={true}
            showMainBadge={false}
          />

          <div className="flex justify-end gap-3">
            <Button type="button" variant="outline" onClick={onClose} className="border-blue-200 dark:border-blue-800">
              Cancel
            </Button>
            <Button type="submit" disabled={isLoading || !formData.name.trim()} className="bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white shadow-md shadow-blue-500/25">
              {isLoading ? "Adding..." : "Add Category"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
