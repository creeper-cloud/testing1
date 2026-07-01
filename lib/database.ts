import { ConvexHttpClient } from "convex/browser";
import { api } from "@convex/_generated/api";
import { getStoredToken } from "./auth/convex-auth";

const convexUrl = process.env.NEXT_PUBLIC_CONVEX_URL || "";
const unauthConvex = new ConvexHttpClient(convexUrl);

export const convex = {
  query: async (endpoint: any, args: any = {}) => {
    const token = typeof window !== "undefined" ? getStoredToken() || "" : "";
    return unauthConvex.query(endpoint, { ...args, token });
  },
  mutation: async (endpoint: any, args: any = {}) => {
    const token = typeof window !== "undefined" ? getStoredToken() || "" : "";
    return unauthConvex.mutation(endpoint, { ...args, token });
  }
};

export interface Product {
  id: string
  name: string
  sku: string
  description?: string
  cost_price: number
  selling_price: number
  current_stock: number
  min_stock_level: number
  is_active: boolean
  youtube_link?: string
  specifications?: Record<string, string>
  category_id: string
  image_url?: string
  images?: string[]
  created_at: string
  updated_at: string
  category?: Category
}

export interface Category {
  id: string
  name: string
  description?: string
  image_url?: string
  created_at: string
  updated_at: string
  product_count?: number
}

export interface Receipt {
  id: string
  receipt_number: string
  shopkeeper_id: string
  subtotal: number
  return_total: number
  final_total: number
  amount_received: number
  pending_amount: number
  created_at: string
  updated_at: string
  shopkeeper?: Shopkeeper
  receipt_items?: ReceiptItem[]
}

export interface Shopkeeper {
  id: string
  name: string
  contact?: string
  address?: string
  credit_limit: number
  current_balance: number
  total_purchases: number
  created_at: string
  updated_at: string
}

export interface ReceiptItem {
  id: string
  receipt_id: string
  product_id: string
  product_name: string
  quantity: number
  unit_price: number
  total_price: number
  created_at: string
}

export interface Return {
  id: string
  return_number: string
  original_receipt_id: string
  customer_name: string
  customer_phone: string
  reason: string
  description?: string
  refund_method: string
  status: string
  shopkeeper_id: string
  total_amount: number
  created_at: string
  updated_at: string
  items?: Array<{
    product_id: string
    product_name: string
    quantity: number
    unit_price: number
    total_price: number
  }>
}

function formatTimeAgo(dateString: string): string {
  const now = new Date()
  const date = new Date(dateString)
  const diffInMinutes = Math.floor((now.getTime() - date.getTime()) / (1000 * 60))
  if (diffInMinutes < 1) return "Just now"
  if (diffInMinutes < 60) return `${diffInMinutes} minutes ago`
  const diffInHours = Math.floor(diffInMinutes / 60)
  if (diffInHours < 24) return `${diffInHours} hours ago`
  const diffInDays = Math.floor(diffInHours / 24)
  return `${diffInDays} days ago`
}

export async function getDashboardMetrics() {
  const data = await convex.query(api.queries.metrics.getDashboardMetrics);
  return {
    ...data,
    lowStockProducts: data.lowStockProducts.map((p: any) => ({
      id: p._id,
      name: p.name,
      current_stock: p.stock || 0,
      min_stock_level: p.lowStockAlert || 0
    }))
  };
}

export async function getRecentActivity(limit = 5) {
  const activityData = await convex.query(api.mutations.stockMovements.getRecentActivity, { limit });
  const activities = [
    ...(activityData.receipts || []).map((r: any) => ({
      id: `receipt-${r._id}`,
      type: "sale" as const,
      description: `Receipt - PKR ${(r.total || 0).toLocaleString()}`,
      time: formatTimeAgo(new Date(r.createdAt).toISOString()),
      status: "completed" as const,
    })),
    ...(activityData.returns || []).map((r: any) => ({
      id: `return-${r._id}`,
      type: "return" as const,
      description: `Return - PKR ${(r.totalRefund || 0).toLocaleString()}`,
      time: formatTimeAgo(new Date(r.createdAt).toISOString()),
      status: r.status as "pending" | "completed" | "cancelled",
    })),
    ...(activityData.lowStockAlerts || []).map((p: any) => ({
      id: `stock-${p._id}`,
      type: "stock" as const,
      description: `Low stock alert: ${p.name}`,
      time: formatTimeAgo(new Date(p.updatedAt).toISOString()),
      status: "warning" as const,
    })),
  ];
  return activities.sort((a, b) => new Date(b.time).getTime() - new Date(a.time).getTime()).slice(0, limit);
}

export async function getCategories() {
  const categories = await convex.query(api.queries.categories.getCategories, {});
  const products = await convex.query(api.queries.products.getProducts, {});
  return categories.map((c: any) => ({
    id: c._id,
    name: c.name,
    description: c.description,
    image_url: c.icon,
    created_at: new Date(c.createdAt).toISOString(),
    updated_at: new Date(c.updatedAt).toISOString(),
    product_count: products.filter((p: any) => p.categoryId === c._id).length
  }));
}

export async function addCategory(categoryData: { name: string; description?: string; image_url?: string }) {
  const id = await convex.mutation(api.mutations.categories.createCategory, {
    name: categoryData.name,
    description: categoryData.description,
    icon: categoryData.image_url,
  });
  return { id, ...categoryData };
}

export async function deleteCategory(categoryId: string) {
  await convex.mutation(api.mutations.categories.deleteCategory, { id: categoryId as any });
  return true;
}

export async function getProducts(categoryId?: string) {
  const products = await convex.query(api.queries.products.getProducts, {});
  const filtered = categoryId ? products.filter((p: any) => p.categoryId === categoryId) : products;
  
  return filtered.map((p: any) => ({
    id: p._id,
    name: p.name,
    sku: p.sku || "",
    description: p.description,
    cost_price: p.costPrice || 0,
    selling_price: p.price,
    current_stock: p.stock,
    min_stock_level: p.lowStockAlert || 5,
    is_active: p.isActive,
    category_id: p.categoryId,
    image_url: p.image,
    images: p.images,
    youtube_link: p.youtubeLink,
    specifications: p.specifications,
    created_at: p._creationTime.toString(),
    updated_at: new Date(p.updatedAt).toISOString(),
  }));
}

export async function addProduct(productData: any) {
  const id = await convex.mutation(api.mutations.products.createProduct, {
    name: productData.name,
    price: productData.selling_price,
    costPrice: productData.cost_price,
    categoryId: productData.category_id,
    stock: productData.current_stock,
    lowStockAlert: productData.min_stock_level,
    sku: productData.sku || undefined,
    image: productData.image_url || undefined,
    images: productData.images || undefined,
    description: productData.description || undefined,
    youtubeLink: productData.youtube_link || undefined,
    specifications: productData.specifications,
  });
  return { id, ...productData };
}

export async function updateProduct(productId: string, productData: Partial<Product>) {
  const patch: any = { id: productId };
  if (productData.name !== undefined) patch.name = productData.name;
  if (productData.selling_price !== undefined) patch.price = productData.selling_price;
  if (productData.cost_price !== undefined) patch.costPrice = productData.cost_price;
  if (productData.current_stock !== undefined) patch.stock = productData.current_stock;
  if (productData.min_stock_level !== undefined) patch.lowStockAlert = productData.min_stock_level;
  if (productData.is_active !== undefined) patch.isActive = productData.is_active;
  if (productData.image_url !== undefined) patch.image = productData.image_url;
  if (productData.images !== undefined) patch.images = productData.images;
  if (productData.description !== undefined) patch.description = productData.description;
  if (productData.youtube_link !== undefined) patch.youtubeLink = productData.youtube_link;
  if (productData.specifications !== undefined) patch.specifications = productData.specifications;

  await convex.mutation(api.mutations.products.updateProduct, patch);
  return { id: productId };
}

export async function deleteProduct(productId: string) {
  await convex.mutation(api.mutations.products.deleteProduct, { id: productId as any });
  return true;
}

export async function getShopkeepers() {
  const shopkeepers = await convex.query(api.queries.shopkeepers.getShopkeepers);
  return shopkeepers.map((s: any) => ({
    id: s._id,
    name: s.name,
    contact: s.contact,
    address: s.address,
    credit_limit: s.creditLimit || 0,
    current_balance: s.currentBalance || 0,
    total_purchases: s.totalPurchases || 0,
    created_at: new Date(s.createdAt).toISOString(),
    updated_at: new Date(s.updatedAt).toISOString(),
  }));
}

export async function getShopkeeperDetails(shopkeeperId: string) {
  const s: any = await convex.query(api.queries.shopkeepers.getShopkeeperById, { id: shopkeeperId as any });
  if (!s) throw new Error("Not found");
  return {
    id: s._id,
    name: s.name,
    contact: s.contact,
    address: s.address,
    credit_limit: s.creditLimit || 0,
    current_balance: s.currentBalance || 0,
    total_purchases: s.totalPurchases || 0,
    created_at: new Date(s.createdAt).toISOString(),
    updated_at: new Date(s.updatedAt).toISOString(),
    receipts: [], // Minimal compatibility stub
    totalOrders: 0,
    totalReceived: 0,
    totalPending: 0
  };
}

export async function createOrGetShopkeeper(name: string, contact?: string, address?: string) {
  const id = await convex.mutation(api.mutations.shopkeepers.upsertShopkeeper, {
    name,
    contact,
    address
  });
  return getShopkeeperDetails(id as string);
}

export async function updateProductStock(productId: string, quantitySold: number) {
  const products = await getProducts();
  const p = products.find((px: any) => String(px.id) === String(productId));
  if(p) {
    const newStock = Math.max(0, p.current_stock - quantitySold);
    await updateProduct(productId, { current_stock: newStock });
    return { newStock, productName: p.name };
  }
  return { newStock: 0, productName: "" };
}

export async function createReceipt(receiptData: any) {
  const generatedId = "RCP-" + Date.now().toString().slice(-4) + Math.floor(Math.random() * 1000).toString().padStart(3, '0');

  const payload = {
    receiptNumber: generatedId,
    shopkeeperId: receiptData.shopkeeper_id as any,
    customerName: receiptData.customer_name || undefined,
    customerPhone: receiptData.customer_phone || undefined,
    customerLocation: receiptData.customer_location || undefined,
    subtotal: receiptData.subtotal,
    returnTotal: receiptData.return_total || 0,
    discount: receiptData.discount || 0,
    total: receiptData.final_total,
    amountReceived: receiptData.amount_received || 0,
    pendingAmount: receiptData.pending_amount || 0,
    paymentMethod: (receiptData.pending_amount || 0) >= (receiptData.final_total || 1) ? "udhaar" :
                   (receiptData.pending_amount || 0) > 0 ? "partial" : "cash",
    inlineReturnItems: receiptData.return_items?.map((i: any) => ({
      productId: i.product_id,
      productName: i.product_name,
      quantity: i.quantity,
      amount: i.amount,
    })) || undefined,
    notes: receiptData.notes || "",
    items: receiptData.items.map((i: any) => ({
      productId: i.product_id,
      productName: i.product_name,
      quantity: i.quantity,
      unitPrice: i.unit_price,
    }))
  };

  try {
    const receiptId = await convex.mutation(api.mutations.receipts.createReceipt, payload);
    
    // Save locally for immediate UI display so pending receipts updates without reload
    const { offlineStorage } = await import("./offline-storage");
    await offlineStorage.save("receipts", {
      id: receiptId,
      _id: receiptId,
      ...payload,
      createdAt: Date.now(),
      synced: true
    });
    
    return { id: receiptId, receipt_number: generatedId, created_at: new Date().toISOString() };
  } catch (error) {
    console.log("[v0] Offline fallback for receipt creation", error);
    const offlineId = "offline-" + Date.now();
    
    // Dynamically import to prevent circular loading loops
    const { offlineStorage } = await import("./offline-storage");
    
    // Save locally for immediate UI display (this automatically adds to sync_queue via IndexedDB wrapper)
    await offlineStorage.save("receipts", {
      id: offlineId,
      _id: offlineId,
      ...payload,
      createdAt: Date.now()
    });
    
    return { id: offlineId, receipt_number: generatedId, created_at: new Date().toISOString() };
  }
}

export async function deleteReceipt(receiptId: string) {
  await convex.mutation(api.mutations.receipts.deleteReceipt, { id: receiptId as any });
  return true;
}

export async function getReceiptsWithDetails() {
  const receipts = await convex.query(api.queries.receipts.getReceiptsWithItems, {});
  return receipts.map((r: any) => ({
    id: r._id,
    receiptNumber: r.receiptNumber || ("RCP-" + String(r._id).toUpperCase().slice(-6)),
    customerName: r.customerName || "Walk-in Customer",
    customerPhone: r.customerPhone || "",
    customer_location: r.customerLocation || "",
    total: r.total,
    receivedAmount: r.amountReceived || r.total,
    changeAmount: 0,
    pendingAmount: r.pendingAmount || 0,
    balance: 0,
    items: r.items ? r.items.map((i: any) => ({
      productId: i.productId,
      productName: i.productName || "Unknown Item",
      quantity: i.quantity,
      price: i.unitPrice,
      total: i.subtotal,
    })) : [],
    returnItems: r.inlineReturnItems ? r.inlineReturnItems.map((i: any) => ({
      productId: i.productId,
      productName: i.productName || "Unknown Item",
      quantity: i.quantity,
      amount: i.amount,
      originalPrice: i.amount / Math.max(1, i.quantity),
    })) : [],
    date: new Date(r.createdAt).toISOString(),
    status: r.status,
    final_total: r.total,
    amount_received: r.amountReceived || 0,
    pending_amount: r.pendingAmount || 0,
    discount: r.discount || 0,
    subtotal: r.subtotal || r.total,
    returnTotal: r.returnTotal || 0,
    notes: r.notes || "",
    paymentMethod: r.paymentMethod || (
      (r.pendingAmount || 0) >= (r.total || 1) ? "udhaar" :
      (r.pendingAmount || 0) > 0 ? "partial" :
      "cash"
    ),
    shopkeeper_id: r.shopkeeperId || ""
  }));
}

export async function createReturnWithItems(returnData: any) {
  const generatedReturnNumber = returnData.return_number || ("RET" + Date.now());
  
  try {
    const totalRefundAmt = returnData.items 
      ? returnData.items.reduce((sum: number, item: any) => sum + item.total_price, 0)
      : 0;

    const returnId = await convex.mutation(api.mutations.returns.createReturn, {
      receiptId: returnData.original_receipt_id as any,
      items: (returnData.items || []).map((i: any) => ({
        productId: i.product_id as any,
        quantity: i.quantity,
        refundAmount: i.total_price,
      })),
      reason: returnData.reason || "",
      totalRefund: totalRefundAmt,
      notes: returnData.description || "",
    });
    return { id: returnId, return_number: generatedReturnNumber };
  } catch (error) {
    console.error("[v0] Failed to create return in convex", error);
    throw error;
  }
}

export async function getReturnsWithDetails() {
  const returns: any[] = await convex.query(api.queries.returns.getAllReturnsWithItems, {});
  
  // Flatten for UI
  const flattened = [];
  for (const r of returns) {
    if (r.items && r.items.length > 0) {
      for (const item of r.items) {
        flattened.push({
          id: r._id,
          return_number: r._id,
          receiptId: r.receiptNumber,
          customerName: r.customerName,
          customerPhone: r.customerPhone,
          productId: item.productId,
          productName: item.productName,
          productImage: item.productImage,
          quantity: item.quantity,
          amount: item.refundAmount,
          reason: r.reason,
          status: r.status,
          description: r.notes,
          notes: r.notes,
          date: new Date(r.createdAt).toISOString(),
        });
      }
    } else {
      // Return with no items (edge case)
      flattened.push({
        id: r._id,
        return_number: r._id,
        receiptId: r.receiptNumber,
        customerName: r.customerName,
        customerPhone: r.customerPhone,
        amount: r.totalRefund,
        reason: r.reason,
        status: r.status,
        date: new Date(r.createdAt).toISOString(),
      });
    }
  }
  return flattened;
}

export async function processShopkeeperPayment(shopkeeperId: string, paymentAmount: number) {
  return { success: true, updatedReceipts: 0, newBalance: 0, paymentProcessed: paymentAmount };
}

// Cart offline stubs - cart is handled separately in syncManager anyway
export async function getCartItems(sessionId: string) { return []; }
export async function addToCart(sessionId: string, productId: string, quantity: number) { return {}; }
export async function updateCartItemQuantity(cartItemId: string, newQuantity: number) { return {}; }
export async function removeFromCart(cartItemId: string) { return true; }
export async function clearCart() { return true; }
export async function validateStockForReceipt(items: any) { return { isValid: true, invalidItems: [], stockChecks: [] }; }
