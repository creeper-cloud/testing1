import type React from "react"
import type { Metadata } from "next"
import { GeistSans } from "geist/font/sans"
import { GeistMono } from "geist/font/mono"
import { Analytics } from "@vercel/analytics/next"
import "./globals.css"
import { ThemeProvider } from "@/components/theme-provider"
import { Suspense } from "react"
import { AuthProvider } from "@/components/auth/auth-provider"
import AuthGuard from "@/components/auth/auth-guard"
import { SettingsProvider } from "@/components/settings-provider"
import { ServiceWorkerRegister } from "@/components/service-worker-register"
import { ConvexClientProvider } from "@/components/convex-client-provider"
export const metadata: Metadata = {
  title: "HZ Shop Management",
  description: "Professional retail management solution with offline capabilities",
  generator: "v0.app",
  manifest: "/manifest.json",
  themeColor: "#0891b2",
  viewport: "width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "HZ Shop",
  },
  icons: {
    icon: "/icon-192.svg",
    apple: "/apple-icon.png",
  },
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en">
      <head>
        <link rel="manifest" href="/manifest.json" />
        <meta name="theme-color" content="#0891b2" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />
        <meta name="apple-mobile-web-app-title" content="HZ Shop" />
        <link rel="apple-touch-icon" href="/apple-icon.png" />
      </head>
      <body className={`font-sans ${GeistSans.variable} ${GeistMono.variable} bg-gray-100 dark:bg-gray-900`}>
        <div className="mx-auto w-full max-w-[480px] min-h-screen bg-background shadow-2xl relative flex flex-col border-x border-border/50">
          <Suspense fallback={null}>
            <ConvexClientProvider>
              <ThemeProvider attribute="class" defaultTheme="light" enableSystem disableTransitionOnChange>
                <SettingsProvider>
                  <AuthGuard>
                    <AuthProvider>{children}</AuthProvider>
                  </AuthGuard>
                </SettingsProvider>
              </ThemeProvider>
              <ServiceWorkerRegister />
            </ConvexClientProvider>
          </Suspense>
          <Analytics />
        </div>
      </body>
    </html>
  )
}
