"use client"

import { useState, useEffect } from "react"
import { useSecureQuery, useSecureMutation } from "@/lib/auth/convex-auth"
import { api } from "@/convex/_generated/api"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { useToast } from "@/components/ui/use-toast"
import { Trash2, RotateCcw, AlertCircle } from "lucide-react"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"

export function Trashbin() {
  const trashItems = useSecureQuery(api.queries.trash.getTrashItems)
  const restoreItem = useSecureMutation(api.mutations.trash.restoreItem)
  const permanentlyDeleteItem = useSecureMutation(api.mutations.trash.permanentlyDeleteItem)
  const emptyTrash = useSecureMutation(api.mutations.trash.emptyTrash)
  
  const { toast } = useToast()
  
  const [isOnline, setIsOnline] = useState(true)
  const [isDeleting, setIsDeleting] = useState<string | null>(null)
  const [isRestoring, setIsRestoring] = useState<string | null>(null)
  const [showEmptyAlert, setShowEmptyAlert] = useState(false)
  const [isEmpting, setIsEmpting] = useState(false)

  useEffect(() => {
    setIsOnline(navigator.onLine)
    const handleOnline = () => setIsOnline(true)
    const handleOffline = () => setIsOnline(false)
    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)
    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
    }
  }, [])

  const handleRestore = async (id: string, tableName: string) => {
    try {
      setIsRestoring(id)
      await restoreItem({ id, tableName })
      toast({
        title: "Item restored",
        description: "The item has been successfully restored.",
      })
    } catch (error: any) {
      toast({
        title: "Error restoring item",
        description: error.message || "An unexpected error occurred.",
        variant: "destructive",
      })
    } finally {
      setIsRestoring(null)
    }
  }

  const handleDelete = async (id: string, tableName: string) => {
    if (!isOnline) {
      toast({
        title: "Offline",
        description: "Permanent deletion requires an active internet connection.",
        variant: "destructive",
      })
      return
    }

    if (confirm("Are you sure you want to permanently delete this item? This action cannot be undone.")) {
      try {
        setIsDeleting(id)
        await permanentlyDeleteItem({ id, tableName })
        toast({
          title: "Item permanently deleted",
          description: "The item has been permanently removed.",
        })
      } catch (error: any) {
        toast({
          title: "Error deleting item",
          description: error.message || "An unexpected error occurred.",
          variant: "destructive",
        })
      } finally {
        setIsDeleting(null)
      }
    }
  }

  const handleEmptyTrash = async () => {
    if (!isOnline) {
      toast({
        title: "Offline",
        description: "Emptying trash requires an active internet connection.",
        variant: "destructive",
      })
      return
    }

    try {
      setIsEmpting(true)
      const count = await emptyTrash()
      toast({
        title: "Trash emptied",
        description: `${count} items were permanently deleted.`,
      })
      setShowEmptyAlert(false)
    } catch (error: any) {
      toast({
        title: "Error emptying trash",
        description: error.message || "An unexpected error occurred.",
        variant: "destructive",
      })
    } finally {
      setIsEmpting(false)
    }
  }

  const formatDate = (timestamp: number) => {
    return new Date(timestamp).toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    })
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 sm:gap-4">
        <div className="min-w-0 w-full sm:w-auto">
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white truncate">Trashbin</h2>
          <p className="text-xs sm:text-sm text-muted-foreground mt-1 truncate">
            Manage deleted items. Items here can be restored or permanently removed.
          </p>
        </div>
        
        <Button 
          variant="destructive" 
          disabled={!isOnline || !trashItems || trashItems.length === 0 || isEmpting}
          onClick={() => setShowEmptyAlert(true)}
          className="w-full sm:w-auto gap-2 shrink-0"
        >
          <Trash2 className="w-4 h-4" />
          Empty Trash
        </Button>
      </div>

      {!isOnline && (
        <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg p-4 flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-amber-600 dark:text-amber-500 flex-shrink-0 mt-0.5" />
          <div>
            <h4 className="text-sm font-semibold text-amber-800 dark:text-amber-400">You are offline</h4>
            <p className="text-sm text-amber-700 dark:text-amber-500 mt-1">
              Permanent deletion requires an active internet connection. You can still view items in the trashbin.
            </p>
          </div>
        </div>
      )}

      <Card className="overflow-hidden">
        <CardHeader className="p-4 sm:p-6 pb-0 sm:pb-6">
          <CardTitle className="text-lg sm:text-xl">Deleted Items</CardTitle>
          <CardDescription className="text-xs sm:text-sm">
            {trashItems === undefined ? "Loading..." : `${trashItems.length} items in trash`}
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0 sm:p-6 sm:pt-0">
          {trashItems === undefined ? (
            <div className="flex justify-center p-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
            </div>
          ) : trashItems.length === 0 ? (
            <div className="text-center p-8 sm:p-12 text-muted-foreground">
              <Trash2 className="w-10 h-10 sm:w-12 sm:h-12 mx-auto mb-4 opacity-20" />
              <p className="text-sm sm:text-base">The trashbin is empty.</p>
            </div>
          ) : (
            <div className="border-y sm:border sm:rounded-md overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="whitespace-nowrap">Type</TableHead>
                    <TableHead className="whitespace-nowrap">Item Name</TableHead>
                    <TableHead className="whitespace-nowrap">Details</TableHead>
                    <TableHead className="whitespace-nowrap">Deleted At</TableHead>
                    <TableHead className="text-right whitespace-nowrap">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {trashItems.map((item: any) => (
                    <TableRow key={item.id}>
                      <TableCell>
                        <Badge variant="outline" className="capitalize whitespace-nowrap">
                          {item.tableName}
                        </Badge>
                      </TableCell>
                      <TableCell className="font-medium whitespace-nowrap">{item.name}</TableCell>
                      <TableCell className="text-muted-foreground text-xs sm:text-sm max-w-[200px] truncate" title={item.metadata}>{item.metadata}</TableCell>
                      <TableCell className="text-xs sm:text-sm whitespace-nowrap">{formatDate(item.deletedAt)}</TableCell>
                      <TableCell className="text-right space-x-1 sm:space-x-2 whitespace-nowrap">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleRestore(item.id, item.tableName)}
                          disabled={isRestoring === item.id}
                          className="h-8 px-2 sm:px-3 text-xs sm:text-sm"
                        >
                          <RotateCcw className="w-3 h-3 sm:w-4 sm:h-4 sm:mr-1" />
                          <span className="hidden sm:inline">Restore</span>
                        </Button>
                        <Button
                          variant="destructive"
                          size="sm"
                          onClick={() => handleDelete(item.id, item.tableName)}
                          disabled={!isOnline || isDeleting === item.id}
                          className="h-8 w-8 p-0"
                        >
                          <Trash2 className="w-3 h-3 sm:w-4 sm:h-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <AlertDialog open={showEmptyAlert} onOpenChange={setShowEmptyAlert}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete all items in the trash. This action cannot be undone and the data will be lost forever.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isEmpting}>Cancel</AlertDialogCancel>
            <AlertDialogAction 
              onClick={(e) => { e.preventDefault(); handleEmptyTrash(); }}
              disabled={isEmpting}
              className="bg-red-600 hover:bg-red-700"
            >
              {isEmpting ? "Emptying..." : "Yes, empty trash"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
