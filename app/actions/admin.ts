"use server"

import { revalidatePath } from "next/cache"
import { requireAdmin } from "@/lib/auth/server"
import { ConvexHttpClient } from "convex/browser"
import { api } from "@convex/_generated/api"

import { cookies } from "next/headers"

export async function createUser(formData: {
  email: string
  password: string
  name: string
  phone: string
  location: string
  role: "seller" | "viewer"
  permissions: any
}) {
  try {
    await requireAdmin()

    // Create user via convex API directly
    const convex = new ConvexHttpClient(process.env.NEXT_PUBLIC_CONVEX_URL || "")
    const token = cookies().get("auth_token")?.value || "";
    await convex.mutation(api.mutations.users.createUser as any, {
      email: formData.email,
      password: formData.password,
      name: formData.name || formData.email.split("@")[0],
      phone: formData.phone || undefined,
      location: formData.location || undefined,
      role: formData.role,
      permissions: formData.permissions,
      token
    })

    revalidatePath("/admin/users")
    return { success: true }
  } catch (error: any) {
    console.error("Error creating user:", error)
    return { success: false, error: error.message }
  }
}

export async function updateUserAdmin(userId: string, role: string, permissions: any) {
  try {
    await requireAdmin()
    const convex = new ConvexHttpClient(process.env.NEXT_PUBLIC_CONVEX_URL || "")
    const token = cookies().get("auth_token")?.value || "";
    await convex.mutation(api.mutations.users.updateUserRole as any, { id: userId, role, permissions, token })
    revalidatePath("/admin/users")
    return { success: true }
  } catch (error: any) {
    return { success: false, error: error.message }
  }
}

export async function deleteUserAdmin(userId: string) {
  try {
    await requireAdmin()
    const convex = new ConvexHttpClient(process.env.NEXT_PUBLIC_CONVEX_URL || "")
    const token = cookies().get("auth_token")?.value || "";
    await convex.mutation(api.mutations.users.deleteUser as any, { id: userId, token })
    revalidatePath("/admin/users")
    return { success: true }
  } catch (error: any) {
    return { success: false, error: error.message }
  }
}
