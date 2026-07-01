"use client"

import { useState } from "react"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { Badge } from "@/components/ui/badge"
import { Edit, Trash2, Package, PlayCircle, ChevronLeft, ChevronRight, TrendingUp, Clock, History } from "lucide-react"
import { useSettings } from "@/components/settings-provider"
import { useQuery } from "convex/react"
import { api } from "@convex/_generated/api"
import { useSecureQuery } from "@/lib/auth/convex-auth"

interface Product {
  id: string
  name: string
  category: string
  category_id: string
  cost_price: number
  selling_price: number
  current_stock: number
  min_stock_level: number
  images?: string[]
  status: string
  description: string
  specifications: Record<string, string>
  youtube_link?: string
  image_url?: string
  created_at: string
  updated_at: string
}

interface ProductDetailModalProps {
  product: Product
  onClose: () => void
  onEdit?: (product: Product) => void
  onDelete?: (productId: string) => void
}

function getYouTubeId(url: string) {
  const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=)([^#&?]*).*/
  const match = url.match(regExp)
  return match && match[2].length === 11 ? match[2] : null
}

export function ProductDetailModal({ product, onClose, onEdit, onDelete }: ProductDetailModalProps) {
  const { formatCurrency } = useSettings();

  const [currentImageIndex, setCurrentImageIndex] = useState(0)

  // Fetch edit history from Convex
  const editHistory = useSecureQuery(api.queries.productEditHistory.getProductEditHistory, { productId: product.id })

  const images = product.images?.length ? product.images : (product.image_url ? [product.image_url] : [])
  const hasImages = images.length > 0

  const profit = (product.selling_price || 0) - (product.cost_price || 0)
  const margin = product.cost_price ? ((profit / product.cost_price) * 100).toFixed(1) : "0.0"
  
  const isOutOfStock = product.current_stock === 0
  const isLowStock = product.current_stock > 0 && product.current_stock <= (product.min_stock_level || 5)
  const ytVideoId = product.youtube_link ? getYouTubeId(product.youtube_link) : null

  const [touchStart, setTouchStart] = useState<number | null>(null)
  const [touchEnd, setTouchEnd] = useState<number | null>(null)

  const handleEdit = () => {
    if (onEdit) onEdit(product)
  }

  const handleDelete = () => {
    if (onDelete) onDelete(product.id)
  }

  const nextImage = () => {
    if (hasImages) setCurrentImageIndex((prev) => (prev + 1) % images.length)
  }

  const prevImage = () => {
    if (hasImages) setCurrentImageIndex((prev) => (prev - 1 + images.length) % images.length)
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

  return (
    <Dialog open={true} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-4xl p-0 overflow-hidden bg-background border-border shadow-xl rounded-xl">
        
        {/* Visually Hidden Header for Screen Readers */}
        <DialogHeader className="sr-only">
          <DialogTitle>{product.name}</DialogTitle>
          <DialogDescription>Product Details</DialogDescription>
        </DialogHeader>

        <div className="flex flex-col md:flex-row h-full max-h-[85vh] overflow-y-auto md:overflow-y-hidden">
          
          {/* Left Column: Image Gallery & Media (Minimalist Gray BG) */}
          <div className="md:w-[45%] bg-muted/30 p-6 md:p-8 flex flex-col justify-center relative border-b md:border-b-0 md:border-r border-border/50 shrink-0">
            <div 
              className="relative aspect-square max-h-[250px] md:max-h-none w-full rounded-2xl overflow-hidden bg-white dark:bg-black/20 flex items-center justify-center border border-border/50 shadow-sm group py-2 md:py-0"
              onTouchStart={onTouchStart}
              onTouchMove={onTouchMove}
              onTouchEnd={onTouchEnd}
            >
              {hasImages ? (
                <>
                  <img
                    src={images[currentImageIndex]}
                    alt={product.name}
                    className="w-full h-full object-contain p-4 transition-transform duration-500 group-hover:scale-105"
                    onError={(e) => { e.currentTarget.src = "/broken-image.png" }}
                  />
                  {images.length > 1 && (
                    <div className="hidden md:flex absolute inset-0 items-center justify-between px-3 opacity-0 group-hover:opacity-100 transition-opacity">
                      <Button variant="outline" size="icon" className="h-8 w-8 rounded-full shadow-sm bg-background/80 backdrop-blur-sm" onClick={prevImage}>
                        <ChevronLeft className="h-4 w-4" />
                      </Button>
                      <Button variant="outline" size="icon" className="h-8 w-8 rounded-full shadow-sm bg-background/80 backdrop-blur-sm" onClick={nextImage}>
                        <ChevronRight className="h-4 w-4" />
                      </Button>
                    </div>
                  )}
                </>
              ) : (
                <div className="text-muted-foreground/40 flex flex-col items-center">
                  <Package className="h-20 w-20 mb-4 stroke-[1]" />
                  <span className="text-sm tracking-widest uppercase font-medium">No Image</span>
                </div>
              )}
            </div>

            {/* Pagination Dots */}
            {hasImages && images.length > 1 && (
              <div className="flex justify-center gap-1.5 mt-6">
                {images.map((_, idx) => (
                  <button
                    key={idx}
                    onClick={() => setCurrentImageIndex(idx)}
                    className={`h-1.5 rounded-full transition-all ${idx === currentImageIndex ? 'w-6 bg-primary' : 'w-1.5 bg-primary/20 hover:bg-primary/40'}`}
                  />
                ))}
              </div>
            )}
          </div>

          {/* Right Column: Details */}
          <div className="md:w-[55%] flex flex-col h-auto md:h-full bg-background md:overflow-y-auto">
            
            {/* Header Actions */}
            <div className="sticky top-0 z-10 flex justify-end gap-2 p-4 bg-background/80 backdrop-blur-md">
              {onEdit && (
                <Button variant="outline" size="sm" onClick={handleEdit} className="h-8 text-xs font-medium">
                  <Edit className="h-3.5 w-3.5 mr-1.5" /> Edit
                </Button>
              )}
              {onDelete && (
                <Button variant="destructive" size="sm" onClick={handleDelete} className="h-8 text-xs font-medium">
                  <Trash2 className="h-3.5 w-3.5 mr-1.5" /> Delete
                </Button>
              )}
            </div>

            <div className="px-8 pb-8 flex-1">
              
              {/* Product Title & Status */}
              <div className="mb-8">
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                    {product.category || "Uncategorized"}
                  </span>
                  <span className="text-muted-foreground/30">•</span>
                  <span className="text-xs tracking-wider text-muted-foreground uppercase">
                    SKU: {product.id.slice(-6)}
                  </span>
                </div>
                <h1 className="text-3xl font-bold tracking-tight text-foreground mb-4">
                  {product.name || "Unnamed Product"}
                </h1>
                
                <div className="flex items-center gap-3">
                  <div className="flex items-baseline gap-1">
                    <span className="text-2xl font-bold">{formatCurrency((product.selling_price || 0))}</span>
                  </div>
                  <div className="h-4 w-px bg-border"></div>
                  <div className="flex items-center gap-1.5">
                    <div className={`h-2.5 w-2.5 rounded-full ${isOutOfStock ? 'bg-red-500' : isLowStock ? 'bg-amber-500' : 'bg-emerald-500'}`} />
                    <span className="text-sm font-medium text-muted-foreground">
                      {isOutOfStock ? "Out of Stock" : isLowStock ? `${product.current_stock} Low Stock` : `${product.current_stock} in stock`}
                    </span>
                  </div>
                </div>
              </div>

              {/* Financials (Sleek B2B Data) */}
              <div className="grid grid-cols-3 gap-4 mb-8 p-4 bg-muted/40 rounded-xl border border-border/50">
                <div className="flex flex-col gap-1">
                  <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Cost</span>
                  <span className="text-sm font-semibold">{formatCurrency((product.cost_price || 0))}</span>
                </div>
                <div className="flex flex-col gap-1">
                  <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Profit</span>
                  <span className="text-sm font-semibold text-emerald-600 dark:text-emerald-400">{formatCurrency(profit)}</span>
                </div>
                <div className="flex flex-col gap-1">
                  <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Margin</span>
                  <div className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                    <TrendingUp className="h-3.5 w-3.5" />
                    <span className="text-sm font-semibold">{margin}%</span>
                  </div>
                </div>
              </div>

              {/* Description */}
              {product.description && (
                <div className="mb-8">
                  <h3 className="text-sm font-semibold mb-2 text-foreground">About this product</h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    {product.description}
                  </p>
                </div>
              )}

              <Separator className="my-8" />

              {/* Specifications */}
              <div className="mb-8">
                <h3 className="text-sm font-semibold mb-4 text-foreground">Technical Specifications</h3>
                {product.specifications && Object.keys(product.specifications).length > 0 ? (
                  <div className="grid grid-cols-1 gap-y-3">
                    {Object.entries(product.specifications).map(([key, value]) => (
                      <div key={key} className="flex grid-cols-2 text-sm border-b border-border/40 pb-2">
                        <span className="w-1/3 text-muted-foreground font-medium">{key}</span>
                        <span className="w-2/3 text-foreground font-medium text-right md:text-left">{value}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground italic">No specifications provided.</p>
                )}
              </div>

              {/* Video Player */}
              {ytVideoId && (
                <div className="mb-8">
                  <h3 className="text-sm font-semibold mb-4 text-foreground flex items-center gap-2">
                    <PlayCircle className="h-4 w-4" /> Product Video
                  </h3>
                  <div className="aspect-video w-full rounded-xl overflow-hidden bg-muted border border-border/50">
                    <iframe
                      src={`https://www.youtube.com/embed/${ytVideoId}?rel=0`}
                      title="YouTube video"
                      allowFullScreen
                      className="w-full h-full border-0"
                    />
                  </div>
                </div>
              )}

              {/* Edit History */}
              <Separator className="my-8" />
              <div className="mb-8">
                <h3 className="text-sm font-semibold mb-4 text-foreground flex items-center gap-2">
                  <History className="h-4 w-4" /> Edit History
                </h3>
                {editHistory && editHistory.length > 0 ? (
                  <div className="space-y-3 max-h-60 overflow-y-auto">
                    {editHistory.map((entry: any, idx: number) => {
                      const date = new Date(entry.editedAt)
                      const formattedDate = date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
                      const formattedTime = date.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" })
                      return (
                        <div key={entry._id || idx} className="flex items-start gap-3 text-sm">
                          <div className="mt-1 flex-shrink-0">
                            <div className="w-2 h-2 rounded-full bg-blue-500" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="font-medium text-foreground">
                              <span className="text-blue-600 dark:text-blue-400">{entry.field}</span> was changed
                            </p>
                            <p className="text-muted-foreground text-xs mt-0.5">
                              <span className="line-through text-red-400">{entry.oldValue || "(empty)"}</span>
                              {" → "}
                              <span className="text-emerald-600 dark:text-emerald-400 font-medium">{entry.newValue || "(empty)"}</span>
                            </p>
                          </div>
                          <div className="text-xs text-muted-foreground whitespace-nowrap flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            <span>{formattedDate}, {formattedTime}</span>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground italic">No edit history available yet.</p>
                )}
              </div>
              
            </div>

          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
