"use client"

import type React from "react"
import { createContext, useContext, useEffect, useState, useRef } from "react"
import type { User } from "@/lib/auth/convex-auth"
import {
  getCurrentUserLocal,
  clearSession,
  getStoredToken,
  updateStoredUser,
  useSecureQuery,
} from "@/lib/auth/convex-auth"
import type { UserProfile } from "@/lib/auth/roles"
import { useQuery } from "convex/react"
import { api } from "@convex/_generated/api"

interface AuthContextType {
  user: User | null
  profile: UserProfile | null
  loading: boolean
  signOut: () => void
  isAuthenticated: boolean
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [profile, setProfile] = useState<UserProfile | null>(null)
  const [loading, setLoading] = useState(true)
  const [isAuthenticated, setIsAuthenticated] = useState(false)
  const isSigningOut = useRef(false)

  // Fetch latest user data from Convex to keep roles/permissions in sync
  const latestUser = useSecureQuery(api.queries.users.getUserById, user?.id ? { id: user.id } : "skip");

  useEffect(() => {
    if (latestUser && user) {
      // Check if role or permissions changed
      const roleChanged = latestUser.role !== user.role;
      const permsChanged = JSON.stringify(latestUser.permissions || {}) !== JSON.stringify(user.permissions || {});

      if (roleChanged || permsChanged) {
        console.log("[v0] AuthProvider: Real-time update detected from Convex");
        const updatedUser: User = {
          ...user,
          role: latestUser.role as "admin" | "seller" | "viewer",
          permissions: latestUser.permissions as any,
        };
        
        setUser(updatedUser);
        updateStoredUser(updatedUser);
        
        setProfile((prev) => prev ? {
          ...prev,
          role: updatedUser.role,
          name: updatedUser.name,
          phone: updatedUser.phone,
          location: updatedUser.location,
          permissions: updatedUser.permissions || {},
        } : null);
      }
    }
  // Remove `user` from dependency array to avoid infinite loop when setting user
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [latestUser]);

  useEffect(() => {
    // Check if user is already logged in
    const checkAuth = () => {
      // Don't re-check during signOut to prevent infinite loop
      if (isSigningOut.current) return;

      try {
        const storedUser = getCurrentUserLocal()
        const token = getStoredToken()

        if (token && storedUser) {
          setUser(storedUser)
          setIsAuthenticated(true)
          // Create profile from user
          setProfile({
            id: storedUser.id as unknown as string,
            email: storedUser.email,
            name: storedUser.name,
            phone: storedUser.phone,
            location: storedUser.location,
            role: storedUser.role,
            permissions: storedUser.permissions || {},
            created_at: new Date(storedUser.createdAt).toISOString(),
            updated_at: new Date(storedUser.updatedAt).toISOString(),
            created_by: "system",
          })
        } else {
          setUser(null)
          setProfile(null)
          setIsAuthenticated(false)
          // DO NOT call clearSession() here — it dispatches a storage event
          // which triggers this listener again, causing an infinite loop
        }
      } catch (error) {
        console.error("[v0] Auth check error:", error)
        setUser(null)
        setProfile(null)
        setIsAuthenticated(false)
      } finally {
        setLoading(false)
      }
    }

    checkAuth()

    // Listen for storage changes (logout from another tab)
    const handleStorageChange = () => {
      checkAuth()
    }

    if (typeof window !== "undefined") {
      window.addEventListener("storage", handleStorageChange)
      return () => window.removeEventListener("storage", handleStorageChange)
    }
  }, [])

  const signOut = () => {
    isSigningOut.current = true
    clearSession()
    setUser(null)
    setProfile(null)
    setIsAuthenticated(false)
    // Reset flag after the event loop settles
    setTimeout(() => { isSigningOut.current = false }, 100)
  }

  const value = {
    user,
    profile,
    loading,
    signOut,
    isAuthenticated,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider")
  }
  return context
}
