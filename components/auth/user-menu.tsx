"use client"
import { useAuth } from "./auth-provider"
import { useState, useRef, useEffect } from "react"
import { LogOut } from "lucide-react"
import { useRouter } from "next/navigation"

export function UserMenu() {
  const { profile, user, signOut } = useAuth()
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener("mousedown", handleClickOutside)
    return () => document.removeEventListener("mousedown", handleClickOutside)
  }, [])

  if (!profile) return null

  const handleSignOut = () => {
    signOut()
    // Small delay to let cookie/state cleanup finish before middleware checks
    setTimeout(() => router.push("/auth/login"), 50)
  }

  const roleColor: Record<string, string> = {
    admin: "bg-red-500",
    seller: "bg-blue-500",
    viewer: "bg-green-500",
  }

  const name = (user as any)?.name || profile.email.split("@")[0]
  const initials = name
    .split(" ")
    .map((n: string) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2)

  return (
    <div className="relative" ref={menuRef}>
      <button
        onClick={() => setOpen(prev => !prev)}
        className="h-9 w-9 rounded-full flex items-center justify-center text-white font-bold text-sm shadow-md cursor-pointer focus:outline-none focus:ring-2 focus:ring-white/40"
        style={{ backgroundColor: profile.role === "admin" ? "#ef4444" : profile.role === "seller" ? "#3b82f6" : "#22c55e" }}
      >
        {initials}
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-2 w-60 bg-white dark:bg-slate-900 rounded-xl shadow-2xl border border-slate-200 dark:border-slate-700 overflow-hidden z-[100] animate-in fade-in-0 zoom-in-95 duration-150">
          <div className="flex items-center gap-3 px-4 py-3 border-b border-slate-100 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50">
            <div
              className="h-10 w-10 rounded-full flex items-center justify-center text-white font-bold text-sm shrink-0"
              style={{ backgroundColor: profile.role === "admin" ? "#ef4444" : profile.role === "seller" ? "#3b82f6" : "#22c55e" }}
            >
              {initials}
            </div>
            <div className="flex flex-col overflow-hidden">
              <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">{name}</p>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{profile.email}</p>
              <span className="text-[10px] mt-0.5 font-bold uppercase tracking-wider" style={{ color: profile.role === "admin" ? "#ef4444" : profile.role === "seller" ? "#3b82f6" : "#22c55e" }}>
                {profile.role}
              </span>
            </div>
          </div>
          <button
            onClick={handleSignOut}
            className="w-full flex items-center gap-3 px-4 py-3 text-sm text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
            Sign Out
          </button>
        </div>
      )}
    </div>
  )
}
