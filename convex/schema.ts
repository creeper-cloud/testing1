import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  // Users table
  users: defineTable({
    email: v.string(),
    password: v.optional(v.string()), // For custom auth
    role: v.union(v.literal("admin"), v.literal("seller"), v.literal("viewer")),
    permissions: v.optional(
      v.object({
        canAddProducts: v.optional(v.boolean()),
        canEditProducts: v.optional(v.boolean()),
        canDeleteProducts: v.optional(v.boolean()),
        canViewReports: v.optional(v.boolean()),
        canManageUsers: v.optional(v.boolean()),
        
        // New permission structure
        canManageCatalog: v.optional(v.boolean()),
        canManageCategories: v.optional(v.boolean()),
        canManageProducts: v.optional(v.boolean()),
        canManageReceipts: v.optional(v.boolean()),
        canManageSettings: v.optional(v.boolean()),
        canManageShopkeepers: v.optional(v.boolean()),
        canManageStock: v.optional(v.boolean()),
        canProcessReturns: v.optional(v.boolean()),
        canViewDashboard: v.optional(v.boolean()),
      })
    ),
    name: v.string(),
    phone: v.optional(v.string()),
    location: v.optional(v.string()),
    avatar: v.optional(v.string()),
    failedLoginAttempts: v.optional(v.number()),
    lockedUntil: v.optional(v.number()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_email", ["email"])
    .index("by_phone", ["phone"])
    .index("by_createdAt", ["createdAt"]),

  // User roles table (for multi-role support if needed)
  userRoles: defineTable({
    userId: v.id("users"),
    role: v.union(v.literal("admin"), v.literal("seller"), v.literal("viewer")),
    grantedAt: v.number(),
  })
    .index("by_userId", ["userId"]),

  // Products table
  products: defineTable({
    name: v.string(),
    description: v.optional(v.string()),
    price: v.number(),
    costPrice: v.optional(v.number()),
    categoryId: v.id("categories"),
    stock: v.number(),
    lowStockAlert: v.optional(v.number()),
    sku: v.optional(v.string()),
    barcode: v.optional(v.string()),
    image: v.optional(v.string()),
    images: v.optional(v.array(v.string())),
    youtubeLink: v.optional(v.string()),
    specifications: v.optional(v.record(v.string(), v.string())),
    isActive: v.boolean(),
    searchKey: v.optional(v.string()),
    isDeleted: v.optional(v.boolean()),
    deletedAt: v.optional(v.number()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_categoryId", ["categoryId"])
    .index("by_createdAt", ["createdAt"])
    .index("by_sku", ["sku"])
    .index("by_barcode", ["barcode"])
    .index("by_searchKey", ["searchKey"])
    .index("by_isDeleted", ["isDeleted"]),

  // Categories table
  categories: defineTable({
    name: v.string(),
    description: v.optional(v.string()),
    icon: v.optional(v.string()),
    displayOrder: v.optional(v.number()),
    searchKey: v.optional(v.string()),
    isDeleted: v.optional(v.boolean()),
    deletedAt: v.optional(v.number()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_createdAt", ["createdAt"])
    .index("by_displayOrder", ["displayOrder"])
    .index("by_searchKey", ["searchKey"])
    .index("by_isDeleted", ["isDeleted"]),

  // Receipts/Sales table
  receipts: defineTable({
    userId: v.optional(v.id("users")),
    shopkeeperId: v.optional(v.id("shopkeepers")),
    customerName: v.optional(v.string()),
    customerPhone: v.optional(v.string()),
    customerLocation: v.optional(v.string()),
    receiptNumber: v.optional(v.string()),
    subtotal: v.number(),
    returnTotal: v.optional(v.number()),
    tax: v.optional(v.number()),
    discount: v.optional(v.number()),
    total: v.number(),
    amountReceived: v.optional(v.number()),
    pendingAmount: v.optional(v.number()),
    paymentMethod: v.optional(v.string()),
    status: v.union(v.literal("completed"), v.literal("cancelled"), v.literal("pending"), v.literal("partial")),
    inlineReturnItems: v.optional(v.array(v.object({
      productId: v.string(),
      productName: v.string(),
      quantity: v.number(),
      amount: v.number()
    }))),
    notes: v.optional(v.string()),
    isDeleted: v.optional(v.boolean()),
    deletedAt: v.optional(v.number()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_userId", ["userId"])
    .index("by_shopkeeperId", ["shopkeeperId"])
    .index("by_createdAt", ["createdAt"])
    .index("by_status", ["status"])
    .index("by_isDeleted", ["isDeleted"]),

  // Receipt items table
  receiptItems: defineTable({
    receiptId: v.id("receipts"),
    productId: v.union(v.id("products"), v.string()), // strict but supports offline UUIDs
    productName: v.string(),
    quantity: v.number(),
    unitPrice: v.number(),
    subtotal: v.number(),
    discount: v.optional(v.number()),
  })
    .index("by_receiptId", ["receiptId"])
    .index("by_productId", ["productId"]),

  // Returns table
  returns: defineTable({
    receiptId: v.id("receipts"),
    userId: v.optional(v.id("users")),
    reason: v.string(),
    status: v.union(v.literal("pending"), v.literal("approved"), v.literal("rejected")),
    totalRefund: v.number(),
    approvedBy: v.optional(v.id("users")),
    notes: v.optional(v.string()),
    isDeleted: v.optional(v.boolean()),
    deletedAt: v.optional(v.number()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_receiptId", ["receiptId"])
    .index("by_userId", ["userId"])
    .index("by_createdAt", ["createdAt"])
    .index("by_status", ["status"])
    .index("by_isDeleted", ["isDeleted"]),

  // Return items table
  returnItems: defineTable({
    returnId: v.id("returns"),
    productId: v.union(v.id("products"), v.string()),
    quantity: v.number(),
    refundAmount: v.number(),
  })
    .index("by_returnId", ["returnId"])
    .index("by_productId", ["productId"]),

  // Shopkeepers/Customers table
  shopkeepers: defineTable({
    name: v.string(),
    contact: v.optional(v.string()),
    address: v.optional(v.string()),
    creditLimit: v.optional(v.number()),
    currentBalance: v.optional(v.number()),
    totalPurchases: v.optional(v.number()),
    isActive: v.optional(v.boolean()),
    isDeleted: v.optional(v.boolean()),
    deletedAt: v.optional(v.number()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_name", ["name"])
    .index("by_createdAt", ["createdAt"])
    .index("by_isDeleted", ["isDeleted"]),

  // Cart items table
  cartItems: defineTable({
    userId: v.id("users"),
    productId: v.union(v.id("products"), v.string()),
    quantity: v.number(),
    addedAt: v.number(),
  })
    .index("by_userId", ["userId"])
    .index("by_productId", ["productId"]),

  // Sync logs for offline functionality
  syncLogs: defineTable({
    userId: v.id("users"),
    action: v.string(),
    tableName: v.string(),
    recordId: v.string(),
    status: v.union(v.literal("pending"), v.literal("completed"), v.literal("failed")),
    createdAt: v.number(),
  })
    .index("by_userId", ["userId"])
    .index("by_status", ["status"])
    .index("by_createdAt", ["createdAt"]),

  // Sessions table for authentication
  sessions: defineTable({
    userId: v.id("users"),
    token: v.string(),
    expiresAt: v.number(),
    createdAt: v.number(),
  })
    .index("by_userId", ["userId"])
    .index("by_token", ["token"])
    .index("by_expiresAt", ["expiresAt"]),

  // Stock movements log
  stockMovements: defineTable({
    productId: v.union(v.id("products"), v.string()),
    type: v.union(v.literal("in"), v.literal("out")),
    quantity: v.number(),
    reason: v.string(),
    createdAt: v.number(),
  })
    .index("by_productId", ["productId"])
    .index("by_createdAt", ["createdAt"]),

  // Payment history for shopkeepers
  paymentHistory: defineTable({
    shopkeeperId: v.union(v.id("shopkeepers"), v.string()),
    amount: v.number(),
    type: v.union(v.literal("payment_received"), v.literal("credit_given")),
    receiptNumber: v.optional(v.string()),
    notes: v.optional(v.string()),
    createdAt: v.number(),
  })
    .index("by_shopkeeperId", ["shopkeeperId"])
    .index("by_createdAt", ["createdAt"]),

  // Settings
  settings: defineTable({
    key: v.string(),
    value: v.union(v.string(), v.number(), v.boolean(), v.record(v.string(), v.string())),
    updatedAt: v.number(),
  }).index("by_key", ["key"]),

  // Short checkout links that map to base64 payloads
  checkouts: defineTable({
    shortId: v.string(),
    payload: v.string(),
    userId: v.optional(v.string()),          // viewer's Convex user ID
    customerName: v.optional(v.string()),
    customerPhone: v.optional(v.string()),
    createdAt: v.number(),
  })
    .index("by_shortId", ["shortId"])
    .index("by_userId", ["userId"])
    .index("by_customerPhone", ["customerPhone"]),

  // Product edit history for audit trail
  productEditHistory: defineTable({
    productId: v.string(),
    field: v.string(),
    oldValue: v.string(),
    newValue: v.string(),
    editedAt: v.number(),
  })
    .index("by_productId", ["productId"])
    .index("by_editedAt", ["editedAt"]),

  // Deals table
  deals: defineTable({
    name: v.string(),
    description: v.optional(v.string()),
    discountPercent: v.number(),
    productIds: v.array(v.string()),
    isActive: v.boolean(),
    color: v.string(),
    createdAt: v.number(),
  }),

  // Activity Logs buffer (flushed to GitHub every 5 minutes)
  activityLogs: defineTable({
    action: v.string(),       // e.g. "PRODUCT_CREATED", "ERROR"
    details: v.string(),      // Human-readable log line
    userId: v.optional(v.string()),
    timestamp: v.number(),
  })
    .index("by_timestamp", ["timestamp"]),
});
