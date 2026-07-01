"use client"

import { useState, useRef, useCallback } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { 
  Upload, Link2, Trash2, Plus, Loader2, Image as ImageIcon, 
  CheckCircle2, AlertCircle, X
} from "lucide-react"

type UploadMode = "upload" | "url"

interface ImageUploaderProps {
  /** Current list of image URLs */
  images: string[]
  /** Called when images list changes */
  onImagesChange: (images: string[]) => void
  /** Maximum images allowed (default: 10) */
  maxImages?: number
  /** Label displayed above the uploader */
  label?: string
  /** Show main badge on first image */
  showMainBadge?: boolean
  /** Whether this is a single image mode (for categories) */
  singleImage?: boolean
}

export function ImageUploader({
  images,
  onImagesChange,
  maxImages = 10,
  label = "Images",
  showMainBadge = true,
  singleImage = false,
}: ImageUploaderProps) {
  const [mode, setMode] = useState<UploadMode>("upload")
  const [urlInput, setUrlInput] = useState("")
  const [isUploading, setIsUploading] = useState(false)
  const [uploadProgress, setUploadProgress] = useState<string>("")
  const [dragActive, setDragActive] = useState(false)
  const [error, setError] = useState<string>("")
  const fileInputRef = useRef<HTMLInputElement>(null)

  const canAddMore = singleImage ? images.length < 1 : images.length < maxImages

  const handleFileUpload = useCallback(async (files: FileList | File[]) => {
    const fileArray = Array.from(files)
    if (fileArray.length === 0) return

    // In single-image mode, only take the first file
    const filesToUpload = singleImage ? [fileArray[0]] : fileArray

    const maxAllowed = singleImage ? 1 - images.length : maxImages - images.length
    if (maxAllowed <= 0) {
      setError(`Maximum ${singleImage ? 1 : maxImages} image(s) allowed`)
      return
    }

    const batch = filesToUpload.slice(0, maxAllowed)
    setIsUploading(true)
    setError("")

    const newUrls: string[] = []

    for (let i = 0; i < batch.length; i++) {
      const file = batch[i]
      setUploadProgress(`Uploading ${i + 1} of ${batch.length}: ${file.name}`)

      try {
        const formData = new FormData()
        formData.append("file", file)

        const res = await fetch("/api/upload", {
          method: "POST",
          body: formData,
        })

        if (!res.ok) {
          const data = await res.json()
          throw new Error(data.error || "Upload failed")
        }

        const data = await res.json()
        newUrls.push(data.url)
      } catch (err: any) {
        setError(err.message || `Failed to upload ${file.name}`)
        break
      }
    }

    if (newUrls.length > 0) {
      if (singleImage) {
        onImagesChange(newUrls.slice(0, 1))
      } else {
        onImagesChange([...images, ...newUrls])
      }
    }

    setIsUploading(false)
    setUploadProgress("")
    // Reset file input
    if (fileInputRef.current) fileInputRef.current.value = ""
  }, [images, maxImages, singleImage, onImagesChange])

  const addUrl = () => {
    const trimmed = urlInput.trim()
    if (!trimmed) return

    // Basic URL validation
    try {
      new URL(trimmed)
    } catch {
      setError("Please enter a valid URL")
      return
    }

    setError("")
    if (singleImage) {
      onImagesChange([trimmed])
    } else {
      onImagesChange([...images, trimmed])
    }
    setUrlInput("")
  }

  const removeImage = (index: number) => {
    onImagesChange(images.filter((_, i) => i !== index))
  }

  // Drag and drop handlers
  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true)
    } else if (e.type === "dragleave") {
      setDragActive(false)
    }
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setDragActive(false)

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFileUpload(e.dataTransfer.files)
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <Label className="font-semibold">{label}</Label>
        {!singleImage && (
          <span className="text-xs text-muted-foreground">
            {images.length}/{maxImages}
          </span>
        )}
      </div>

      {/* Mode Toggle */}
      {canAddMore && (
        <>
          <div className="flex gap-1 p-1 bg-muted/50 rounded-lg w-fit">
            <button
              type="button"
              onClick={() => { setMode("upload"); setError("") }}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-all duration-200 ${
                mode === "upload"
                  ? "bg-blue-600 text-white shadow-sm"
                  : "text-muted-foreground hover:text-foreground hover:bg-muted"
              }`}
            >
              <Upload className="h-3 w-3" />
              Upload
            </button>
            <button
              type="button"
              onClick={() => { setMode("url"); setError("") }}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-all duration-200 ${
                mode === "url"
                  ? "bg-blue-600 text-white shadow-sm"
                  : "text-muted-foreground hover:text-foreground hover:bg-muted"
              }`}
            >
              <Link2 className="h-3 w-3" />
              URL
            </button>
          </div>

          {/* Upload Zone */}
          {mode === "upload" && (
            <div
              onDragEnter={handleDrag}
              onDragLeave={handleDrag}
              onDragOver={handleDrag}
              onDrop={handleDrop}
              onClick={() => !isUploading && fileInputRef.current?.click()}
              className={`relative border-2 border-dashed rounded-xl p-6 flex flex-col items-center justify-center text-center cursor-pointer transition-all duration-300
                ${dragActive 
                  ? "border-blue-500 bg-blue-50/80 dark:bg-blue-950/30 scale-[1.01]" 
                  : "border-muted-foreground/25 hover:border-blue-400 hover:bg-blue-50/30 dark:hover:bg-blue-950/10"
                }
                ${isUploading ? "pointer-events-none opacity-70" : ""}
              `}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple={!singleImage}
                className="hidden"
                onChange={(e) => e.target.files && handleFileUpload(e.target.files)}
              />

              {isUploading ? (
                <div className="flex flex-col items-center gap-2">
                  <Loader2 className="h-8 w-8 text-blue-500 animate-spin" />
                  <p className="text-sm font-medium text-blue-600 dark:text-blue-400">{uploadProgress}</p>
                </div>
              ) : (
                <>
                  <div className={`p-3 rounded-full mb-3 transition-colors ${
                    dragActive 
                      ? "bg-blue-100 dark:bg-blue-900/40" 
                      : "bg-muted"
                  }`}>
                    <Upload className={`h-6 w-6 ${
                      dragActive 
                        ? "text-blue-600 dark:text-blue-400" 
                        : "text-muted-foreground"
                    }`} />
                  </div>
                  <p className="text-sm font-medium">
                    {dragActive ? "Drop to upload" : "Click or drag & drop"}
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    JPEG, PNG, GIF, WebP, SVG • Max 10MB
                  </p>
                </>
              )}
            </div>
          )}

          {/* URL Input */}
          {mode === "url" && (
            <div className="flex gap-2">
              <Input
                placeholder="https://example.com/image.jpg"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && addUrl()}
                className="flex-1 transition-all focus-visible:ring-blue-500"
              />
              <Button
                type="button"
                onClick={addUrl}
                disabled={!urlInput.trim()}
                variant="secondary"
              >
                <Plus className="h-4 w-4 mr-1" />
                Add
              </Button>
            </div>
          )}
        </>
      )}

      {/* Error */}
      {error && (
        <div className="flex items-center gap-2 text-sm text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/20 px-3 py-2 rounded-lg border border-red-200 dark:border-red-900/30">
          <AlertCircle className="h-4 w-4 flex-shrink-0" />
          <span>{error}</span>
          <button 
            type="button"
            onClick={() => setError("")}
            className="ml-auto"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Image Grid */}
      {images.length > 0 ? (
        <div className={singleImage ? "mt-3" : "grid grid-cols-3 sm:grid-cols-4 gap-4 mt-4"}>
          {images.map((url, index) => (
            <div
              key={index}
              className={`relative group rounded-xl overflow-hidden border shadow-sm ${
                singleImage ? "aspect-video w-full" : "aspect-square"
              }`}
            >
              <img
                src={url || "/placeholder.svg"}
                alt={`Image ${index + 1}`}
                className="w-full h-full object-cover bg-muted group-hover:scale-105 transition-transform duration-300"
                onError={(e) => {
                  const target = e.target as HTMLImageElement
                  target.src = "/broken-image.png"
                }}
              />
              <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                <Button
                  type="button"
                  variant="destructive"
                  size="icon"
                  className="h-8 w-8 rounded-full shadow-lg"
                  onClick={() => removeImage(index)}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
              {showMainBadge && index === 0 && !singleImage && (
                <div className="absolute top-2 left-2 bg-blue-600 text-white text-[10px] uppercase font-bold px-2 py-0.5 rounded shadow-sm">
                  Main
                </div>
              )}
            </div>
          ))}
        </div>
      ) : (
        canAddMore && mode === "url" && (
          <div className="border border-dashed rounded-xl p-6 flex flex-col items-center justify-center text-center bg-muted/20">
            <div className="bg-muted p-3 rounded-full mb-3">
              <ImageIcon className="h-6 w-6 text-muted-foreground" />
            </div>
            <p className="text-sm font-medium">No images added</p>
            <p className="text-xs text-muted-foreground mt-1 max-w-[250px]">
              {singleImage
                ? "Upload an image or paste a URL above."
                : "Add at least one image to show as the main thumbnail."}
            </p>
          </div>
        )
      )}
    </div>
  )
}
