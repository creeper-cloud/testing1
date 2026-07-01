"use client"

import { useEffect, useState } from "react"
import { useQuery } from "convex/react"
import { api } from "@convex/_generated/api"
import { useRouter } from "next/navigation"

export default function CheckoutRedirectPage({ params }: { params: { id: string } }) {
  const router = useRouter()
  const [retryCount, setRetryCount] = useState(0)
  const payload = useQuery(api.queries.checkout.getCheckout, { shortId: params.id })

  useEffect(() => {
    if (payload !== undefined) { // Finished loading
      if (payload === null) {
        // The Convex mutation might not have propagated yet (race condition).
        // Retry up to 5 times with increasing delays before giving up.
        if (retryCount < 5) {
          const delay = Math.min(1000 * (retryCount + 1), 3000)
          console.log(`[checkout] Payload not found yet, retrying in ${delay}ms (attempt ${retryCount + 1}/5)`)
          const timer = setTimeout(() => setRetryCount(prev => prev + 1), delay)
          return () => clearTimeout(timer)
        }
        // After all retries, redirect to home
        console.error("[checkout] Invalid or expired checkout link after retries")
        router.replace("/")
      } else {
        // Redirect to main interface containing the base64 checkout payload
        router.replace(`/?checkout=${payload}`)
      }
    }
  }, [payload, router, retryCount])

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-50 dark:from-slate-900 dark:to-indigo-950 p-4">
      <div className="w-16 h-16 bg-white/20 backdrop-blur-sm rounded-2xl flex items-center justify-center mb-6 shadow-lg shadow-black/5 animate-pulse">
        <span className="text-blue-600 dark:text-blue-400 font-bold text-2xl">HZ</span>
      </div>
      <div className="flex items-center gap-3">
        <div className="w-5 h-5 border-3 border-blue-200 border-t-blue-600 rounded-full animate-spin"></div>
        <h2 className="text-xl font-semibold text-gray-800 dark:text-gray-100">Fetching order...</h2>
      </div>
      <p className="text-muted-foreground mt-2 text-sm">Please wait while we redirect you.</p>
    </div>
  )
}
