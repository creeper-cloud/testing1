/**
 * lib/sync/users.ts — Users & Staff Sync Module
 * 
 * Handles user management (Admin only operations).
 * Because user management is highly sensitive, we do not allow
 * offline creation or deletion of users. Operations require a connection.
 */

import { api } from "@convex/_generated/api"
import { convex, isOnline, fetchWithCache } from "./core"

export async function getUsers(): Promise<any[]> {
  if (!isOnline()) {
    throw new Error("User management requires an active internet connection.")
  }

  return await fetchWithCache("users", async () => {
    const users = await convex.query(api.queries.users.getUsers)
    return users.map((u: any) => ({
      id: u._id,
      name: u.name,
      email: u.email,
      role: u.role,
      status: "active",
      lastLogin: new Date(u.updatedAt).toISOString(),
    }))
  }) || []
}

export async function createUser(userData: any): Promise<any> {
  if (!isOnline()) {
    throw new Error("Cannot create users offline.")
  }

  // Assuming you have an admin user creation endpoint
  try {
    const newId = await convex.mutation((api as any).auth?.createUser || (() => null), userData)
    return { id: newId, ...userData }
  } catch (e: any) {
    throw new Error("Failed to create user: " + e.message)
  }
}

export async function updateUserRole(userId: string, role: string): Promise<void> {
  if (!isOnline()) {
    throw new Error("Cannot update user roles offline.")
  }

  try {
    await convex.mutation((api as any).auth?.updateUserRole, {
      userId: userId as any,
      role: role as any,
    })
  } catch (e: any) {
    throw new Error("Failed to update role: " + e.message)
  }
}

export async function deleteUser(userId: string): Promise<void> {
  if (!isOnline()) {
    throw new Error("Cannot delete users offline.")
  }

  try {
    await convex.mutation((api as any).auth?.deleteUser, { id: userId as any })
  } catch (e: any) {
    throw new Error("Failed to delete user: " + e.message)
  }
}
