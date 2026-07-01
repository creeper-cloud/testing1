import { redirect } from "next/navigation"
import { cookies } from "next/headers"
import { ConvexHttpClient } from "convex/browser"
import { api } from "@convex/_generated/api"

const convex = new ConvexHttpClient(process.env.NEXT_PUBLIC_CONVEX_URL || "")

export async function getCurrentUser() {
  const cookieStore = cookies()
  const token = cookieStore.get("auth_token")?.value
  
  if (!token) return null;
  
  try {
    const session = await convex.query(api.mutations.auth.verifySession, { token });
    if (!session || !session.user) return null;
    return session.user;
  } catch (e) {
    return null;
  }
}

export async function getCurrentUserProfile() {
  return await getCurrentUser();
}

export async function requireAuth() {
  const user = await getCurrentUser()
  if (!user) redirect("/auth/login")
  return user
}

export async function requireRole(allowedRoles: string[]) {
  const profile = await getCurrentUserProfile()
  if (!profile) redirect("/auth/login")
  if (!allowedRoles.includes(profile.role)) redirect("/unauthorized")
  return profile
}

export async function requireAdmin() {
  return await requireRole(["admin"])
}

export async function requireAdminOrSeller() {
  return await requireRole(["admin", "seller"])
}
