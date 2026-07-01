import { NextResponse, type NextRequest } from "next/server"

/**
 * LAYER 2: Next.js Edge Middleware
 * 
 * This is the second layer of our 3-tier security architecture:
 *   Layer 1: Cloudflare (edge network — CORS, DDoS, caching)
 *   Layer 2: This middleware (fast token-existence check + redirect)
 *   Layer 3: app/layout.tsx (deep server-side token verification against Convex)
 * 
 * This layer performs LIGHTWEIGHT checks only:
 *   - Does the auth_token cookie exist?
 *   - Is the user on a public route?
 *   - Redirect if needed.
 * 
 * It does NOT verify the token against the database (that's Layer 3's job).
 * This keeps middleware blazing fast on the edge.
 */

// Routes that are always accessible without authentication
const PUBLIC_ROUTES = new Set([
  "/auth/login",
  "/auth/signup",
  "/auth/error",
])

// Route prefixes that are public (e.g., /checkout/abc123)
const PUBLIC_PREFIXES = ["/checkout"]

function isPublicRoute(pathname: string): boolean {
  if (PUBLIC_ROUTES.has(pathname)) return true
  return PUBLIC_PREFIXES.some((prefix) => pathname.startsWith(prefix))
}

function isAuthRoute(pathname: string): boolean {
  return pathname === "/auth/login" || pathname === "/auth/signup" || pathname === "/auth/error"
}

export async function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname

  // ─── CORS HEADERS (Layer 2 fallback if Cloudflare not configured) ───
  const origin = request.headers.get("origin")
  const isDevelopment = process.env.NODE_ENV !== "production"

  const allowedOrigins = isDevelopment
    ? [/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/, /^https?:\/\/.*\.replit\.(dev|app)$/]
    : [/^https?:\/\/.*\.replit\.app$/, /^https?:\/\/.*\.vercel\.app$/]

  let response = NextResponse.next()

  // Inject CORS headers
  if (origin) {
    const isAllowed = allowedOrigins.some((pattern) => pattern.test(origin))
    if (isAllowed) {
      response.headers.set("Access-Control-Allow-Origin", origin)
      response.headers.set("Access-Control-Allow-Credentials", "true")
      response.headers.set("Vary", "Origin")
    }
  }

  // Handle preflight (OPTIONS) requests
  if (request.method === "OPTIONS") {
    const isAllowed = origin && allowedOrigins.some((pattern) => pattern.test(origin))
    if (isAllowed) {
      return new Response(null, {
        status: 200,
        headers: {
          "Access-Control-Allow-Origin": origin,
          "Access-Control-Allow-Credentials": "true",
          "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Requested-With",
          "Access-Control-Max-Age": "86400",
          Vary: "Origin",
        },
      })
    }
    return new Response(null, { status: 403 })
  }

  // ─── AUTHENTICATION GUARD (Layer 2 — fast cookie check) ───
  const authToken = request.cookies.get("auth_token")?.value

  // If logged in and trying to access login/signup → redirect to home
  if (authToken && isAuthRoute(pathname)) {
    const url = request.nextUrl.clone()
    url.pathname = "/"
    return NextResponse.redirect(url)
  }

  // If NOT logged in and NOT on a public route → redirect to login
  if (!authToken && !isPublicRoute(pathname)) {
    const url = request.nextUrl.clone()
    url.pathname = "/auth/login"
    // Preserve the intended destination so we can redirect after login
    url.searchParams.set("redirect", pathname)
    return NextResponse.redirect(url)
  }

  // ─── SECURITY HEADERS ───
  response.headers.set("X-Content-Type-Options", "nosniff")
  response.headers.set("X-Frame-Options", "DENY")
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin")

  return response
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - Static asset files (svg, png, jpg, etc.)
     * - manifest.json (PWA manifest)
     * - API routes handled by Next.js (these use their own auth)
     */
    "/((?!_next/static|_next/image|favicon.ico|manifest\\.json|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
}
