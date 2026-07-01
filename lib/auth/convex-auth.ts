/**
 * Convex Authentication Module
 * 
 * Replaces Supabase Auth with Convex-based authentication.
 * Handles login, signup, logout, and session management.
 */

import { api } from "@convex/_generated/api";
import { Id } from "@convex/_generated/dataModel";

export interface User {
  id: Id<"users">;
  email: string;
  name: string;
  phone?: string;
  location?: string;
  avatar?: string;
  role: "admin" | "seller" | "viewer";
  permissions?: Record<string, boolean>;
  createdAt: number;
  updatedAt: number;
}

export interface AuthSession {
  userId: Id<"users">;
  token: string;
  expiresAt: number;
  user: User;
}

// Token management
const TOKEN_KEY = "convex_auth_token";
const USER_KEY = "convex_auth_user";
const EXPIRES_KEY = "convex_auth_expires";

/**
 * Get stored auth token from localStorage
 */
export function getStoredToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(TOKEN_KEY);
}

/**
 * Get stored user from localStorage
 */
export function getStoredUser(): User | null {
  if (typeof window === "undefined") return null;
  const user = localStorage.getItem(USER_KEY);
  return user ? JSON.parse(user) : null;
}

/**
 * Check if token is expired
 */
export function isTokenExpired(): boolean {
  if (typeof window === "undefined") return true;
  const expires = localStorage.getItem(EXPIRES_KEY);
  if (!expires) return true;
  return Date.now() > parseInt(expires);
}

/**
 * Store auth session
 */
export function storeSession(session: AuthSession) {
  if (typeof window === "undefined") return;
  localStorage.setItem(TOKEN_KEY, session.token);
  localStorage.setItem(USER_KEY, JSON.stringify(session.user));
  localStorage.setItem(EXPIRES_KEY, session.expiresAt.toString());
  
  // Also set cookie for Next.js middleware (24 hours)
  document.cookie = `auth_token=${session.token}; path=/; max-age=86400; SameSite=Strict; Secure`;
  
  // Trigger storage event so AuthProvider in the same tab updates immediately
  window.dispatchEvent(new Event("storage"));
}

/**
 * Clear auth session
 */
export function clearSession() {
  if (typeof window === "undefined") return;
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
  localStorage.removeItem(EXPIRES_KEY);
  
  // Clear the cookie for Next.js middleware
  document.cookie = `auth_token=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT`;
  
  // Trigger storage event so AuthProvider in the same tab updates immediately
  window.dispatchEvent(new Event("storage"));
}

/**
 * Get current user info
 */
export function getCurrentUserLocal(): User | null {
  if (isTokenExpired()) {
    clearSession();
    return null;
  }
  return getStoredUser();
}

/**
 * Check if user is authenticated
 */
export function isAuthenticated(): boolean {
  return !isTokenExpired() && getStoredToken() !== null;
}

/**
 * Get user role
 */
export function getUserRole(): "admin" | "seller" | "viewer" | null {
  const user = getCurrentUserLocal();
  return user?.role || null;
}

/**
 * Check if user has specific role
 */
export function hasRole(role: "admin" | "seller" | "viewer"): boolean {
  const userRole = getUserRole();
  const roleHierarchy: Record<string, number> = {
    admin: 3,
    seller: 2,
    viewer: 1,
  };

  return (roleHierarchy[userRole || ""] || 0) >= (roleHierarchy[role] || 0);
}

/**
 * Check if user has permission
 */
export function canPerformAction(action: string): boolean {
  const role = getUserRole();

  const permissions: Record<string, string[]> = {
    admin: ["view", "create", "edit", "delete", "manage_users"],
    seller: ["view", "create", "edit"],
    viewer: ["view"],
  };

  return (permissions[role || ""] || []).includes(action);
}

/**
 * Update stored user in localStorage without affecting the token
 */
export function updateStoredUser(user: User) {
  if (typeof window === "undefined") return;
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

import { useQuery, useMutation } from "convex/react";

export function useSecureQuery(query: any, args?: any) {
  const token = getStoredToken() || undefined;
  return useQuery(query, args === "skip" ? "skip" : { ...args, token });
}

export function useSecureMutation(mutationInfo: any) {
  const mutate = useMutation(mutationInfo);
  return async (args?: any) => {
    const token = getStoredToken() || undefined;
    return mutate({ ...args, token });
  };
}
