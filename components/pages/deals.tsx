"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { Plus, Trash2, Tag, Percent, Package, Edit2, X, Check, Star } from "lucide-react"
import { useToast } from "@/hooks/use-toast"
import { useSettings } from "@/components/settings-provider"
import { useQuery, useMutation } from "convex/react"
import { api } from "@convex/_generated/api"
import { useSecureMutation, useSecureQuery } from "@/lib/auth/convex-auth"

export interface Deal {
  id: string
  name: string
  description?: string
  discountPercent: number
  productIds: string[]
  isActive: boolean
  color: string
  createdAt: number
}

const DEALS_STORAGE_KEY = "hz_shop_deals"

const dealColors = [
  { label: "Orange", value: "orange", gradient: "from-orange-500 to-red-500" },
  { label: "Blue", value: "blue", gradient: "from-blue-500 to-indigo-600" },
  { label: "Green", value: "green", gradient: "from-emerald-500 to-teal-600" },
  { label: "Purple", value: "purple", gradient: "from-purple-500 to-pink-600" },
  { label: "Gold", value: "gold", gradient: "from-amber-400 to-yellow-600" },
]

function getGradient(color: string) {
  return dealColors.find(c => c.value === color)?.gradient || "from-orange-500 to-red-500"
}

export function getDeals(): Deal[] {
  if (typeof window === "undefined") return []
  try {
    const stored = localStorage.getItem(DEALS_STORAGE_KEY)
    return stored ? JSON.parse(stored) : []
  } catch {
    return []
  }
}

export function Deals() {
  const { formatCurrency } = useSettings()
  const { toast } = useToast()

  const dealsQuery = useSecureQuery(api.queries.deals.getDeals)
  const deals = dealsQuery || []
  const createDealMut = useSecureMutation(api.mutations.deals.createDeal)
  const updateDealMut = useSecureMutation(api.mutations.deals.updateDeal)
  const deleteDealMut = useSecureMutation(api.mutations.deals.deleteDeal)

  const [products, setProducts] = useState<any[]>([])
  const [showForm, setShowForm] = useState(false)
  const [editingDeal, setEditingDeal] = useState<Deal | null>(null)

  // Form state
  const [formName, setFormName] = useState("")
  const [formDescription, setFormDescription] = useState("")
  const [formDiscount, setFormDiscount] = useState(10)
  const [formColor, setFormColor] = useState("orange")
  const [formProductIds, setFormProductIds] = useState<string[]>([])
  const [formActive, setFormActive] = useState(true)

  useEffect(() => {
    loadProducts()
  }, [])

  const loadProducts = async () => {
    try {
      const { syncManager: sm } = await import("@/lib/sync-manager")
      const prods = await sm.getProducts()
      setProducts(prods || [])
    } catch {
      setProducts([])
    }
  }

  const resetForm = () => {
    setFormName("")
    setFormDescription("")
    setFormDiscount(10)
    setFormColor("orange")
    setFormProductIds([])
    setFormActive(true)
    setEditingDeal(null)
    setShowForm(false)
  }

  const handleEdit = (deal: Deal) => {
    setEditingDeal(deal)
    setFormName(deal.name)
    setFormDescription(deal.description || "")
    setFormDiscount(deal.discountPercent)
    setFormColor(deal.color)
    setFormProductIds(deal.productIds)
    setFormActive(deal.isActive)
    setShowForm(true)
  }

  const handleSave = () => {
    if (!formName.trim()) {
      toast({ title: "Name Required", description: "Please enter a deal name.", variant: "destructive" })
      return
    }

    const newDeal = {
      name: formName.trim(),
      description: formDescription.trim(),
      discountPercent: formDiscount,
      productIds: formProductIds,
      isActive: formActive,
      color: formColor,
    }

    if (editingDeal) {
      updateDealMut({ id: editingDeal.id as any, ...newDeal })
    } else {
      createDealMut(newDeal)
    }

    resetForm()
    toast({ title: editingDeal ? "Deal Updated" : "Deal Created", description: `"${newDeal.name}" has been saved.` })
  }

  const handleDelete = (id: string) => {
    deleteDealMut({ id: id as any })
    toast({ title: "Deal Deleted", description: "The deal has been removed." })
  }

  const toggleActive = (id: string) => {
    const deal = deals.find((d: any) => d.id === id)
    if (deal) {
      updateDealMut({
        id: deal.id as any,
        name: deal.name,
        description: deal.description,
        discountPercent: deal.discountPercent,
        productIds: deal.productIds,
        isActive: !deal.isActive,
        color: deal.color
      })
    }
  }

  const toggleProduct = (productId: string) => {
    setFormProductIds(prev =>
      prev.includes(productId)
        ? prev.filter(id => id !== productId)
        : [...prev, productId]
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 sm:gap-4">
        <div className="min-w-0 w-full sm:w-auto">
          <h1 className="text-xl sm:text-2xl font-bold truncate">Deals</h1>
          <p className="text-xs sm:text-sm text-muted-foreground truncate">Create and manage deals to showcase in your catalog</p>
        </div>
        <Button
          size="sm"
          onClick={() => { resetForm(); setShowForm(true) }}
          className="w-full sm:w-auto bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white shadow-md shrink-0"
        >
          <Plus className="h-4 w-4 mr-1 sm:mr-2" />
          Create Deal
        </Button>
      </div>

      {/* Create / Edit Form */}
      {showForm && (
        <Card className="border-2 border-blue-200 dark:border-blue-800 shadow-lg">
          <CardHeader className="pb-4">
            <CardTitle className="flex items-center gap-2">
              <Tag className="h-5 w-5 text-blue-500" />
              {editingDeal ? "Edit Deal" : "Create New Deal"}
            </CardTitle>
            <CardDescription>Fill in the details for your deal. Selected products will show in the catalog with discount badges.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Deal Name *</Label>
                <Input
                  placeholder="e.g. Weekly Deals, Eid Special, Summer Sale"
                  value={formName}
                  onChange={e => setFormName(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label>Discount %</Label>
                <Input
                  type="number"
                  min={0}
                  max={100}
                  value={formDiscount}
                  onChange={e => setFormDiscount(Number(e.target.value))}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Description</Label>
              <Input
                placeholder="Short description shown in the catalog banner"
                value={formDescription}
                onChange={e => setFormDescription(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Banner Color</Label>
                <Select value={formColor} onValueChange={setFormColor}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {dealColors.map(c => (
                      <SelectItem key={c.value} value={c.value}>
                        <span className="flex items-center gap-2">
                          <span className={`w-3 h-3 rounded-full bg-gradient-to-r ${c.gradient}`}></span>
                          {c.label}
                        </span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex items-center gap-3 pt-6">
                <Switch checked={formActive} onCheckedChange={setFormActive} />
                <Label>Active (visible in catalog)</Label>
              </div>
            </div>

            <Separator />

            {/* Product Selection */}
            <div className="space-y-3">
              <Label>Select Products for this Deal ({formProductIds.length} selected)</Label>
              <div className="max-h-60 overflow-y-auto border rounded-lg divide-y">
                {products.length === 0 && (
                  <p className="text-sm text-muted-foreground p-4 text-center">No products found. Add products first.</p>
                )}
                {products.map(p => (
                  <button
                    key={p.id}
                    type="button"
                    className={`w-full flex items-center justify-between px-4 py-3 text-sm hover:bg-blue-50 dark:hover:bg-slate-800 transition-colors ${
                      formProductIds.includes(p.id) ? "bg-blue-50 dark:bg-slate-800" : ""
                    }`}
                    onClick={() => toggleProduct(p.id)}
                  >
                    <div className="flex items-center gap-3">
                      {p.image_url ? (
                        <img src={p.image_url} alt={p.name} className="w-8 h-8 rounded object-cover" />
                      ) : (
                        <div className="w-8 h-8 bg-slate-100 dark:bg-slate-700 rounded flex items-center justify-center">
                          <Package className="h-4 w-4 text-slate-400" />
                        </div>
                      )}
                      <span className="font-medium">{p.name}</span>
                      <span className="text-muted-foreground">{formatCurrency(p.selling_price || 0)}</span>
                    </div>
                    {formProductIds.includes(p.id) && (
                      <Check className="h-4 w-4 text-blue-600" />
                    )}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <Button variant="outline" onClick={resetForm}>Cancel</Button>
              <Button onClick={handleSave} className="bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white">
                {editingDeal ? "Update Deal" : "Create Deal"}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Deals List */}
      {deals.length === 0 && !showForm ? (
        <Card className="border-dashed overflow-hidden">
          <CardContent className="flex flex-col items-center justify-center py-10 sm:py-16 text-center px-4">
            <div className="w-12 h-12 sm:w-16 sm:h-16 bg-blue-50 dark:bg-blue-900/20 rounded-full flex items-center justify-center mb-4">
              <Tag className="h-6 w-6 sm:h-8 sm:w-8 text-blue-400" />
            </div>
            <h3 className="text-base sm:text-lg font-semibold mb-1">No Deals Yet</h3>
            <p className="text-muted-foreground text-xs sm:text-sm mb-4">Create your first deal to showcase special offers in the catalog.</p>
            <Button
              size="sm"
              onClick={() => { resetForm(); setShowForm(true) }}
              className="bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white"
            >
              <Plus className="h-4 w-4 mr-1 sm:mr-2" /> Create First Deal
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4 overflow-hidden">
          {deals.map((deal: any) => {
            const dealProducts = products.filter((p: any) => deal.productIds.includes(p.id))
            return (
            <div key={deal.id} className="bg-white overflow-hidden rounded-xl border border-slate-200 shadow-sm hover:shadow-md transition-shadow">
              {/* Color Banner */}
              <div className={`h-2 w-full bg-gradient-to-r ${getGradient(deal.color)}`}></div>
            <CardContent className="p-3 sm:pt-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="font-bold text-base sm:text-lg truncate">{deal.name}</h3>
                      {deal.description && <p className="text-sm text-muted-foreground">{deal.description}</p>}
                    </div>
                    <Badge className={deal.isActive ? "bg-green-100 text-green-700 border-green-200" : "bg-slate-100 text-slate-500 border-slate-200"}>
                      {deal.isActive ? "Active" : "Inactive"}
                    </Badge>
                  </div>

                  <div className="flex items-center gap-4 text-sm text-muted-foreground">
                    <span className="flex items-center gap-1"><Percent className="h-3.5 w-3.5" /> {deal.discountPercent}% off</span>
                    <span className="flex items-center gap-1"><Package className="h-3.5 w-3.5" /> {dealProducts.length} products</span>
                  </div>

                  {/* Mini product preview */}
                  {dealProducts.length > 0 && (
                    <div className="flex -space-x-2">
                      {dealProducts.slice(0, 5).map((p: any) => (
                        p.image_url ? (
                          <img key={p.id} src={p.image_url} alt={p.name} className="w-8 h-8 rounded-full border-2 border-white object-cover" />
                        ) : (
                          <div key={p.id} className="w-8 h-8 rounded-full border-2 border-white bg-slate-100 dark:bg-slate-700 flex items-center justify-center">
                            <Package className="h-3 w-3 text-slate-400" />
                          </div>
                        )
                      ))}
                      {dealProducts.length > 5 && (
                        <div className="w-8 h-8 rounded-full border-2 border-white bg-slate-200 dark:bg-slate-600 flex items-center justify-center text-xs font-semibold text-slate-600 dark:text-slate-300">
                          +{dealProducts.length - 5}
                        </div>
                      )}
                    </div>
                  )}

                  <Separator />

                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Switch checked={deal.isActive} onCheckedChange={() => toggleActive(deal.id)} />
                      <span className="text-xs text-muted-foreground">Show in catalog</span>
                    </div>
                    <div className="flex gap-1">
                      <Button variant="ghost" size="sm" onClick={() => handleEdit(deal)}>
                        <Edit2 className="h-4 w-4" />
                      </Button>
                      <Button variant="ghost" size="sm" className="text-red-500 hover:text-red-700" onClick={() => handleDelete(deal.id)}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
