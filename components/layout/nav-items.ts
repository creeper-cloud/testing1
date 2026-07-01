import {
  LayoutDashboard,
  Package,
  FolderOpen,
  Receipt,
  RotateCcw,
  Users,
  BarChart3,
  CatIcon as Catalog,
  Settings,
  UserCog,
  Tag,
  Trash2,
} from "lucide-react"

export interface NavItem {
  id: string
  label: string
  icon: any
  tab: string
  requiresAdmin?: boolean
}

export const ALL_NAVIGATION_ITEMS: NavItem[] = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard, tab: "dashboard" },
  { id: "products", label: "Products", icon: Package, tab: "products" },
  { id: "categories", label: "Categories", icon: FolderOpen, tab: "categories" },
  { id: "receipts", label: "Receipts", icon: Receipt, tab: "receipts" },
  { id: "returns", label: "Returns", icon: RotateCcw, tab: "returns" },
  { id: "shopkeepers", label: "Shopkeepers", icon: Users, tab: "shopkeepers" },
  { id: "reports", label: "Reports", icon: BarChart3, tab: "reports" },
  { id: "catalog", label: "Catalog", icon: Catalog, tab: "catalog" },
  { id: "deals", label: "Deals", icon: Tag, tab: "deals" },
  { id: "settings", label: "Settings", icon: Settings, tab: "settings" },
]

export const ADMIN_NAVIGATION_ITEMS: NavItem[] = [
  { id: "admin-users", label: "Manage Users", icon: UserCog, tab: "users", requiresAdmin: true },
  { id: "trash", label: "Trashbin", icon: Trash2, tab: "trash", requiresAdmin: true },
]
