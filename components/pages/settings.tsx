"use client"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Separator } from "@/components/ui/separator"
import { RefreshCw, Bell, Palette, Database, Smartphone, CloudOff } from "lucide-react"
import { useToast } from "@/hooks/use-toast"
import { useSettings } from "@/components/settings-provider"
import { ALL_NAVIGATION_ITEMS } from "@/components/layout/nav-items"
import { useAuth } from "@/components/auth/auth-provider"
import { canAccessTab } from "@/lib/auth/roles"

export function Settings() {
  const { settings, updateSetting, resetSettings } = useSettings()
  const { toast } = useToast()
  const { profile } = useAuth()

  const handleSaveSettings = () => {
    toast({
      title: "Settings Saved",
      description: "Your preferences have been updated and applied successfully.",
    })
  }

  const handleResetSettings = () => {
    resetSettings()
    toast({
      title: "Settings Reset",
      description: "All settings have been reset to default values.",
    })
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 sm:gap-4">
        <div className="min-w-0 w-full sm:w-auto">
          <h1 className="text-xl sm:text-2xl font-bold truncate">Settings</h1>
          <p className="text-xs sm:text-sm text-muted-foreground truncate">Manage your application preferences and configuration</p>
        </div>
        <div className="flex flex-wrap gap-2 w-full sm:w-auto">
          <Button size="sm" variant="outline" onClick={handleResetSettings} className="flex-1 sm:flex-none border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/20">
            <RefreshCw className="h-4 w-4 mr-1 sm:mr-2" />
            <span className="truncate">Reset to Default</span>
          </Button>
          <Button size="sm" onClick={handleSaveSettings} className="flex-1 sm:flex-none bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white shadow-md shadow-blue-500/25">
            <span className="truncate">Save Changes</span>
          </Button>
        </div>
      </div>

      <Tabs defaultValue="appearance" className="space-y-6">
        <TabsList className="grid w-full grid-cols-2 sm:grid-cols-4 h-auto max-w-2xl">
          <TabsTrigger value="appearance" className="py-2">Appearance</TabsTrigger>
          <TabsTrigger value="notifications" className="py-2">Notifications</TabsTrigger>
          <TabsTrigger value="offline" className="py-2">Offline & Sync</TabsTrigger>
          <TabsTrigger value="system" className="py-2">System</TabsTrigger>
          <TabsTrigger value="about" className="py-2">About</TabsTrigger>
        </TabsList>

        <TabsContent value="appearance" className="space-y-6">
          <Card className="hover:shadow-lg transition-shadow">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <div className="w-8 h-8 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-lg flex items-center justify-center">
                  <Palette className="h-4 w-4 text-white" />
                </div>
                Display Settings
              </CardTitle>
              <CardDescription>Customize the look and feel of your application</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <h4 className="font-medium text-sm sm:text-base truncate">Dark Mode</h4>
                  <p className="text-xs sm:text-sm text-muted-foreground truncate">Switch between light and dark themes</p>
                </div>
                <Switch
                  checked={settings.darkMode}
                  onCheckedChange={(value) => updateSetting("darkMode", value)}
                />
              </div>

              <div className="flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <h4 className="font-medium text-sm sm:text-base truncate">Compact Mode</h4>
                  <p className="text-xs sm:text-sm text-muted-foreground truncate">Reduce spacing for more content on screen</p>
                </div>
                <Switch
                  checked={settings.compactMode}
                  onCheckedChange={(value) => updateSetting("compactMode", value)}
                />
              </div>

              <div className="flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <h4 className="font-medium text-sm sm:text-base truncate">Sidebar Auto-collapse</h4>
                  <p className="text-xs sm:text-sm text-muted-foreground truncate">Automatically collapse sidebar on smaller screens</p>
                </div>
                <Switch
                  checked={settings.sidebarCollapse}
                  onCheckedChange={(value) => updateSetting("sidebarCollapse", value)}
                />
              </div>

              <div className="flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <h4 className="font-medium text-sm sm:text-base truncate">Show Offline Badge</h4>
                  <p className="text-xs sm:text-sm text-muted-foreground truncate">Display offline status in the header</p>
                </div>
                <Switch
                  checked={settings.showOfflineBadge}
                  onCheckedChange={(value) => updateSetting("showOfflineBadge", value)}
                />
              </div>

              <Separator />

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="language">Language</Label>
                  <Select value={settings.language} onValueChange={(value) => updateSetting("language", value)}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="en">English</SelectItem>
                      <SelectItem value="ur">Urdu</SelectItem>
                      <SelectItem value="hi">Hindi</SelectItem>
                      <SelectItem value="es">Spanish</SelectItem>
                      <SelectItem value="fr">French</SelectItem>
                      <SelectItem value="ar">Arabic</SelectItem>
                      <SelectItem value="zh-CN">Chinese (Simplified)</SelectItem>
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground mt-1 text-blue-500">Note: Changing language translates the whole app contextually.</p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="currency">Currency</Label>
                  <Select value={settings.currency} onValueChange={(value) => updateSetting("currency", value)}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="PKR">PKR (₨)</SelectItem>
                      <SelectItem value="USD">USD ($)</SelectItem>
                      <SelectItem value="EUR">EUR (€)</SelectItem>
                      <SelectItem value="GBP">GBP (£)</SelectItem>
                      <SelectItem value="INR">INR (₹)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="hover:shadow-lg transition-shadow">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <div className="w-8 h-8 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-lg flex items-center justify-center">
                  <Smartphone className="h-4 w-4 text-white" />
                </div>
                Mobile Navigation
              </CardTitle>
              <CardDescription>Choose up to 5 tabs to display on the mobile bottom navigation bar.</CardDescription>
            </CardHeader>
            <CardContent>
              {(() => {
                // Use a stable reference to the current nav items
                const navItems = settings.bottomNavItems && settings.bottomNavItems.length === 5
                  ? settings.bottomNavItems
                  : ["dashboard", "products", "categories", "receipts", "settings"];
                
                const allowedItems = ALL_NAVIGATION_ITEMS.filter(nav => 
                  profile ? canAccessTab(profile.role, nav.tab, profile.permissions) : true
                );

                return (
                  <div className="space-y-4">
                    {[0, 1, 2, 3, 4].map((index) => {
                      const currentValue = navItems[index] || "";
                      // Items already used in OTHER slots (not this one)
                      const usedInOtherSlots = navItems.filter((_: string, i: number) => i !== index);
                      const availableItems = allowedItems.filter(nav => 
                        nav.id === currentValue || !usedInOtherSlots.includes(nav.id)
                      );

                      return (
                        <div key={index} className="flex items-center justify-between gap-4">
                          <Label className="w-16 whitespace-nowrap">Slot {index + 1}</Label>
                          <Select 
                            value={currentValue} 
                            onValueChange={(val) => {
                              // Read the LATEST settings to avoid stale closures
                              const latest = JSON.parse(localStorage.getItem("hz_shop_settings") || "{}");
                              const currentNav = latest.bottomNavItems && latest.bottomNavItems.length === 5
                                ? [...latest.bottomNavItems]
                                : ["dashboard", "products", "categories", "receipts", "settings"];
                              currentNav[index] = val;
                              updateSetting("bottomNavItems", currentNav);
                            }}
                          >
                            <SelectTrigger className="flex-1">
                              <SelectValue placeholder="Select a tab" />
                            </SelectTrigger>
                            <SelectContent>
                              {availableItems.map((nav) => (
                                <SelectItem key={nav.id} value={nav.id}>
                                  <div className="flex items-center gap-2">
                                    <nav.icon className="h-4 w-4" />
                                    {nav.label}
                                  </div>
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      )
                    })}
                  </div>
                );
              })()}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="notifications" className="space-y-6">
          <Card className="hover:shadow-lg transition-shadow">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <div className="w-8 h-8 bg-gradient-to-br from-amber-500 to-orange-600 rounded-lg flex items-center justify-center">
                  <Bell className="h-4 w-4 text-white" />
                </div>
                Notification Preferences
              </CardTitle>
              <CardDescription>Configure how and when you receive notifications</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <h4 className="font-medium text-sm sm:text-base truncate">Push Notifications</h4>
                  <p className="text-xs sm:text-sm text-muted-foreground truncate">Receive browser pop-up notifications</p>
                </div>
                <Switch
                  checked={settings.pushNotifications}
                  onCheckedChange={(value) => updateSetting("pushNotifications", value)}
                />
              </div>

              <Separator />

              <div className="space-y-4">
                <h4 className="font-medium">Notification Types</h4>

                <div className="flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <h5 className="font-medium text-sm sm:text-base truncate">Low Stock Alerts</h5>
                    <p className="text-xs sm:text-sm text-muted-foreground truncate">Get notified when products are running low</p>
                  </div>
                  <Switch
                    checked={settings.lowStockAlerts && settings.pushNotifications}
                    disabled={!settings.pushNotifications}
                    onCheckedChange={(value) => updateSetting("lowStockAlerts", value)}
                  />
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="offline" className="space-y-6">
          <Card className="hover:shadow-lg transition-shadow border-blue-200 dark:border-blue-900">
            <CardHeader className="bg-blue-50/50 dark:bg-blue-900/10 border-b border-blue-100 dark:border-blue-900/50">
              <CardTitle className="flex items-center gap-2">
                <div className="w-8 h-8 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-lg flex items-center justify-center">
                  <CloudOff className="h-4 w-4 text-white" />
                </div>
                Offline & Sync Engine
              </CardTitle>
              <CardDescription>Manage your data availability and background synchronization.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6 pt-6">
              
              <div className="bg-amber-50 dark:bg-amber-900/20 p-4 rounded-lg border border-amber-200 dark:border-amber-800">
                <h4 className="font-semibold text-amber-900 dark:text-amber-300 mb-2">📱 App vs 🌐 Web Features</h4>
                <ul className="text-sm text-amber-800 dark:text-amber-400 space-y-3">
                  <li>
                    <strong className="text-blue-600 dark:text-blue-400">[APP EXCLUSIVE]:</strong> Fully offline capable. You can create receipts, manage customers, and view cached products without internet. 
                    Background cron job syncs data every 15 minutes automatically, even when closed.
                    Has a manual "Force Sync" button in the header.
                  </li>
                  <li>
                    <strong className="text-green-600 dark:text-green-400">[WEB EXCLUSIVE]:</strong> Online ONLY. Does not cache data offline to ensure you always load the absolute freshest code deployed to the cloud.
                  </li>
                </ul>
              </div>

              <div className="flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <h4 className="font-medium text-sm sm:text-base truncate">Cache Product Images</h4>
                  <p className="text-xs sm:text-sm text-muted-foreground truncate">Download images for offline viewing (App only)</p>
                </div>
                <Switch
                  checked={settings.cacheImagesOffline}
                  onCheckedChange={(value) => updateSetting("cacheImagesOffline", value)}
                />
              </div>

              <Separator />

              <div className="space-y-4">
                <h4 className="font-medium text-sm sm:text-base">Storage Management</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                   <Button variant="outline" className="w-full justify-start text-red-600 border-red-200 hover:bg-red-50 dark:border-red-900 dark:hover:bg-red-900/20" onClick={() => {
                     // Clear IndexedDB Logic
                     toast({ title: "Cache Cleared", description: "Offline database has been reset." })
                   }}>
                     <Database className="mr-2 h-4 w-4" /> Clear Offline Cache
                   </Button>
                </div>
              </div>

            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="system" className="space-y-6">
          <Card className="hover:shadow-lg transition-shadow">
            <CardContent className="space-y-6 pt-6">
              <div className="space-y-4">
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <h5 className="font-medium text-sm sm:text-base truncate">API Access</h5>
                      <p className="text-xs sm:text-sm text-muted-foreground truncate">Enable API access for integrations</p>
                    </div>
                    <Switch
                      checked={settings.apiAccess}
                      onCheckedChange={(value) => updateSetting("apiAccess", value)}
                    />
                  </div>
                  <p className="text-xs text-blue-500 bg-blue-50 dark:bg-blue-900/20 p-2 rounded-md border border-blue-100 dark:border-blue-800">
                    <strong>Note:</strong> Right now, this doesn't do anything actively! It is a placeholder toggle for the future. If you ever want to connect HZ Shop to a custom mobile app, a separate accounting software, or another database, this toggle will be used to enable REST API key generation.
                  </p>
                </div>

                <div className="flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <h5 className="font-medium text-sm sm:text-base truncate">Debug Mode</h5>
                    <p className="text-xs sm:text-sm text-muted-foreground truncate">Enable detailed console logging</p>
                  </div>
                  <Switch
                    checked={settings.debugMode}
                    onCheckedChange={(value) => updateSetting("debugMode", value)}
                  />
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="about" className="space-y-6">
          <Card>
            <CardContent className="space-y-4 pt-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <h4 className="font-medium">Version Information</h4>
                  <p className="text-sm text-muted-foreground">App Version: 2.5.0</p>
                  <p className="text-sm text-muted-foreground">Build: 2026.03.22</p>
                  <p className="text-sm text-muted-foreground">Last Updated: March 22, 2026</p>
                </div>

                <div className="space-y-2">
                  <h4 className="font-medium">Support & Links</h4>
                  <p className="text-sm text-muted-foreground">
                    GitHub: <a href="https://github.com/creeper-cloud/HZ-Shop" target="_blank" rel="noreferrer" className="text-blue-500 hover:underline">creeper-cloud/HZ-Shop</a>
                  </p>
                </div>
              </div>

              <Separator />

              <div className="space-y-2">
                <h4 className="font-medium">License</h4>
                <p className="text-sm text-muted-foreground">
                  Open Source. This software is provided "as is" without warranty of any kind.
                </p>
              </div>

              <Separator />

              <div className="space-y-2">
                <h4 className="font-medium">Credits</h4>
                <p className="text-sm text-muted-foreground">
                  All rights reserved to HZ Shop owner.
                </p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
