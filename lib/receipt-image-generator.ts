import { syncManager } from "./sync-manager"

interface ReceiptItem {
  productName: string
  quantity: number
  price: number
  total: number
}

interface ReturnItem {
  productId: string
  productName: string
  quantity: number
  amount: number
  originalPrice: number
}

interface Receipt {
  id: string
  receiptNumber?: string
  customerName: string
  customerPhone: string
  amount: number
  receivedAmount?: number
  changeAmount?: number
  items: ReceiptItem[]
  returnItems?: ReturnItem[]
  subtotal: number
  discount: number
  returnTotal?: number
  tax: number
  total: number
  paymentMethod: string
  date: string
  status: string
  notes: string
  shopkeeperBalance?: number
  extraPayment?: number
  pendingAmount?: number
}

export class ReceiptImageGenerator {
  static async generateReceiptImageBlob(receipt: Receipt): Promise<Blob> {
    return new Promise((resolve, reject) => {
      this.generateReceiptCanvas(receipt)
        .then((canvas) => {
          canvas.toBlob((blob) => {
            if (blob) {
              resolve(blob)
            } else {
              reject(new Error("Failed to generate image blob"))
            }
          }, "image/png")
        })
        .catch(reject)
    })
  }

  static async generateReceiptImage(receipt: Receipt): Promise<void> {
    try {
      const canvas = await this.generateReceiptCanvas(receipt)

      // Convert to blob and download
      canvas.toBlob((blob) => {
        if (blob) {
          const url = URL.createObjectURL(blob)
          const link = document.createElement("a")
          link.href = url
          const displayId = receipt.receiptNumber || receipt.id
          link.download = `HZ-Shop-Receipt-${displayId}.png`
          document.body.appendChild(link)
          link.click()
          document.body.removeChild(link)
          URL.revokeObjectURL(url)
        }
      }, "image/png")
    } catch (error) {
      console.error("Failed to generate receipt image:", error)
      throw error
    }
  }

  private static async generateReceiptCanvas(receipt: Receipt): Promise<HTMLCanvasElement> {
    // Fetch shopkeeper's cumulative balance data if missing
    let shopkeeperBalance = receipt.shopkeeperBalance || 0
    if (!shopkeeperBalance) {
      try {
        const shopkeepers = await syncManager.getShopkeepers()
        const shopkeeper = shopkeepers.find(
          (s) => s.name === receipt.customerName && s.contact === receipt.customerPhone,
        )
        shopkeeperBalance = shopkeeper?.current_balance || 0
      } catch (error) {
        console.error("Failed to fetch shopkeeper balance:", error)
      }
    }

    const canvas = document.createElement("canvas")
    const ctx = canvas.getContext("2d")
    if (!ctx) throw new Error("Unable to get canvas context")

    // Define visual dimensions
    const scale = 2 // For high-res retina output
    const rawWidth = 600
    const rawHeight = 1800 // We will shrink this if content fits in less
    canvas.width = rawWidth * scale
    canvas.height = rawHeight * scale
    ctx.scale(scale, scale)

    // Configuration
    const PADDING = 40
    let y = PADDING
    const contentWidth = rawWidth - PADDING * 2
    const centerX = rawWidth / 2
    const displayId = receipt.receiptNumber || receipt.id

    // Determine receipt type
    const isPartialOrUdhaar = receipt.status === "partial" || receipt.paymentMethod === "udhaar" || receipt.paymentMethod === "partial"
    const isCompleted = !isPartialOrUdhaar
    const pendingAmt = receipt.pendingAmount || Math.max((receipt.total || 0) - (receipt.receivedAmount || 0), 0)

    // HELPER: Fonts
    const FONT_REGULAR = "400 14px 'Segoe UI', Roboto, Helvetica, Arial, sans-serif"
    const FONT_MEDIUM = "500 14px 'Segoe UI', Roboto, Helvetica, Arial, sans-serif"
    const FONT_BOLD = "700 14px 'Segoe UI', Roboto, Helvetica, Arial, sans-serif"
    const FONT_H1 = "900 32px 'Segoe UI', Roboto, Helvetica, Arial, sans-serif"
    const FONT_H2 = "700 20px 'Segoe UI', Roboto, Helvetica, Arial, sans-serif"
    const FONT_SMALL = "400 12px 'Segoe UI', Roboto, Helvetica, Arial, sans-serif"
    const FONT_STATUS = "700 13px 'Segoe UI', Roboto, Helvetica, Arial, sans-serif"

    // Fill entire background with white so it does not save as transparent (which turns black on some devices)
    ctx.fillStyle = "#ffffff"
    ctx.fillRect(0, 0, rawWidth, rawHeight)

    // Draw solid dark blue header
    ctx.fillStyle = "#1e40af" // blue-800
    ctx.fillRect(0, 0, rawWidth, 140)

    // Header Text
    ctx.fillStyle = "#ffffff"
    ctx.textAlign = "center"
    ctx.font = FONT_H1
    ctx.fillText("HZ SHOP", centerX, 60)
    ctx.font = "600 13px 'Segoe UI', sans-serif"
    ctx.fillStyle = "#93c5fd" // blue-300
    ctx.fillText("SALES RECEIPT", centerX, 85)

    // Reset baseline for body
    y = 160

    // HELPER: Draw Text
    const drawText = (text: string, x: number, yPos: number, font: string, color = "#1e293b", align: CanvasTextAlign = "left") => {
      ctx.font = font
      ctx.fillStyle = color
      ctx.textAlign = align
      ctx.fillText(text, x, yPos)
      ctx.textAlign = "left" // reset
    }

    // HELPER: Draw Dashed Divider
    const drawDivider = (yPos: number, color = "#cbd5e1") => {
      ctx.beginPath()
      ctx.setLineDash([4, 4])
      ctx.moveTo(PADDING, yPos)
      ctx.lineTo(rawWidth - PADDING, yPos)
      ctx.strokeStyle = color
      ctx.lineWidth = 1
      ctx.stroke()
      ctx.setLineDash([])
    }

    // CUSTOMER INFO SECTION
    drawText("BILLED TO:", PADDING, y, FONT_SMALL, "#64748b")
    drawText("DATE & TIME:", rawWidth - PADDING, y, FONT_SMALL, "#64748b", "right")
    y += 20
    drawText(receipt.customerName || "Walk-in Customer", PADDING, y, FONT_BOLD, "#0f172a")
    drawText(new Date(receipt.date).toLocaleString(), rawWidth - PADDING, y, FONT_MEDIUM, "#0f172a", "right")
    y += 20
    drawText(receipt.customerPhone || "N/A", PADDING, y, FONT_REGULAR, "#475569")
    drawText(`Receipt #: ${displayId}`, rawWidth - PADDING, y, FONT_REGULAR, "#475569", "right")

    y += 25

    // STATUS BADGE
    const statusText = isCompleted ? "COMPLETED" : "PARTIAL"
    const statusBgColor = isCompleted ? "#dcfce7" : "#fef3c7"
    const statusTextColor = isCompleted ? "#166534" : "#92400e"
    const statusBorderColor = isCompleted ? "#86efac" : "#fcd34d"

    ctx.font = FONT_STATUS
    const statusWidth = ctx.measureText(statusText).width + 24
    const statusX = PADDING

    // Draw status pill
    const pillHeight = 24
    const pillRadius = 12
    ctx.beginPath()
    ctx.roundRect(statusX, y - 14, statusWidth, pillHeight, pillRadius)
    ctx.fillStyle = statusBgColor
    ctx.fill()
    ctx.strokeStyle = statusBorderColor
    ctx.lineWidth = 1
    ctx.stroke()
    drawText(statusText, statusX + statusWidth / 2, y + 2, FONT_STATUS, statusTextColor, "center")

    y += 30
    drawDivider(y)
    y += 30

    // TABLE HEADER  
    drawText("ITEM", PADDING, y, FONT_BOLD, "#64748b")
    drawText("QTY", PADDING + 260, y, FONT_BOLD, "#64748b", "center")
    drawText("PRICE", rawWidth - PADDING, y, FONT_BOLD, "#64748b", "right")

    y += 15
    drawDivider(y, "#f1f5f9")
    y += 25

    // HELPER: Wrap text within a max pixel width and return the lines
    const wrapText = (text: string, maxWidth: number, font: string): string[] => {
      ctx.font = font
      const words = text.split(" ")
      const lines: string[] = []
      let currentLine = ""

      for (const word of words) {
        const testLine = currentLine ? currentLine + " " + word : word
        if (ctx.measureText(testLine).width > maxWidth && currentLine) {
          lines.push(currentLine)
          currentLine = word
        } else {
          currentLine = testLine
        }
      }
      if (currentLine) lines.push(currentLine)
      return lines.length > 0 ? lines : [text]
    }

    // Max width available for the item name column (leave room for qty + price)
    const itemNameMaxWidth = 230

    // ITEMS LIST
    receipt.items.forEach((item) => {
      const nameLines = wrapText(item.productName, itemNameMaxWidth, FONT_MEDIUM)
      // Draw first line with qty and price on same row
      drawText(nameLines[0], PADDING, y, FONT_MEDIUM)
      drawText(item.quantity.toString(), PADDING + 260, y, FONT_REGULAR, "#475569", "center")
      drawText(`Rs ${item.total.toLocaleString()}`, rawWidth - PADDING, y, FONT_BOLD, "#0f172a", "right")
      // Draw remaining wrapped lines (name only)
      for (let i = 1; i < nameLines.length; i++) {
        y += 18
        drawText(nameLines[i], PADDING, y, FONT_MEDIUM)
      }
      y += 25
    })

    // RETURNS LIST
    if (receipt.returnItems && receipt.returnItems.length > 0) {
      y += 10
      drawText("RETURNED ITEMS", PADDING, y, FONT_BOLD, "#ea580c")
      y += 15
      drawDivider(y, "#ffedd5")
      y += 25

      receipt.returnItems.forEach((item) => {
        const nameLines = wrapText(item.productName, itemNameMaxWidth, FONT_MEDIUM)
        drawText(nameLines[0], PADDING, y, FONT_MEDIUM, "#9a3412")
        drawText(item.quantity.toString(), PADDING + 260, y, FONT_REGULAR, "#c2410c", "center")
        drawText(`-Rs ${item.amount.toLocaleString()}`, rawWidth - PADDING, y, FONT_BOLD, "#9a3412", "right")
        for (let i = 1; i < nameLines.length; i++) {
          y += 18
          drawText(nameLines[i], PADDING, y, FONT_MEDIUM, "#9a3412")
        }
        y += 25
      })
    }

    y += 15
    drawDivider(y)
    y += 30

    // ========== SUMMARY & MATH BREAKDOWN ==========
    const drawRow = (label: string, value: string, fontL: string, fontV: string, color: string = "#0f172a") => {
      drawText(label, PADDING, y, fontL, color)
      drawText(value, rawWidth - PADDING, y, fontV, color, "right")
      y += 26
    }

    // --- Calculate all values for clear explanation ---
    const subtotal = receipt.subtotal || 0
    const discount = receipt.discount || 0
    const returnDeduction = receipt.returnTotal || 0
    const grandTotal = receipt.total || 0
    const cashReceived = receipt.receivedAmount || 0
    const extraPayment = receipt.extraPayment || 0
    // Previous balance: shopkeeperBalance is CURRENT total balance.
    // For this receipt, pendingAmt was added to it. So previous = current - thisReceiptPending
    const previousBalance = Math.max(0, shopkeeperBalance - pendingAmt)

    // Subtotal
    drawRow("Subtotal", `Rs ${subtotal.toLocaleString()}`, FONT_MEDIUM, FONT_MEDIUM, "#475569")

    // Discount
    if (discount > 0) {
      drawRow("Discount", `-Rs ${discount.toLocaleString()}`, FONT_MEDIUM, FONT_MEDIUM, "#16a34a")
    }

    // Returns
    if (returnDeduction > 0) {
      drawRow("Returns Deduction", `-Rs ${returnDeduction.toLocaleString()}`, FONT_MEDIUM, FONT_MEDIUM, "#ea580c")
    }

    // Previous udhaar / advance info (always show for context)
    if (previousBalance > 0) {
      drawRow("Previous Udhaar (owed)", `Rs ${previousBalance.toLocaleString()}`, FONT_MEDIUM, FONT_MEDIUM, "#dc2626")
    } else if (previousBalance < 0) {
      drawRow("Previous Advance (credit)", `Rs ${Math.abs(previousBalance).toLocaleString()}`, FONT_MEDIUM, FONT_MEDIUM, "#2563eb")
    } else {
      drawRow("Previous Udhaar or Advance", "0", FONT_MEDIUM, FONT_MEDIUM, "#94a3b8")
    }

    // Separator
    y += 4
    ctx.beginPath()
    ctx.moveTo(PADDING, y)
    ctx.lineTo(rawWidth - PADDING, y)
    ctx.strokeStyle = "#e2e8f0"
    ctx.lineWidth = 1.5
    ctx.stroke()
    y += 22

    // Grand Total
    drawRow("Grand Total", `Rs ${grandTotal.toLocaleString()}`, FONT_H2, FONT_H2, "#1e40af")

    y += 4
    drawDivider(y)
    y += 26

    // 💵 Cash Received
    drawRow("💵 Cash Received", `Rs ${cashReceived.toLocaleString()}`, FONT_MEDIUM, FONT_BOLD, "#0f172a")

    // Payment Method
    const paymentMethodLabel = isPartialOrUdhaar
      ? "Udhaar (Khata)"
      : (receipt.paymentMethod === "advance" ? "Advance (Khata)" : "Cash")
    drawRow("Payment Method", paymentMethodLabel, FONT_MEDIUM, FONT_BOLD, "#475569")

    // === UDHAAR BOX (for partial/udhaar) ===
    if (isPartialOrUdhaar && pendingAmt > 0) {
      y += 8
      const boxH = 50
      ctx.fillStyle = "#fff1f2"
      ctx.beginPath()
      ctx.roundRect(PADDING, y, rawWidth - PADDING * 2, boxH, 8)
      ctx.fill()
      ctx.strokeStyle = "#fda4af"
      ctx.lineWidth = 1.5
      ctx.beginPath()
      ctx.roundRect(PADDING, y, rawWidth - PADDING * 2, boxH, 8)
      ctx.stroke()
      drawText("📋 Udhaar (Khata)", PADDING + 16, y + 30, FONT_BOLD, "#be123c")
      drawText(`Rs ${pendingAmt.toLocaleString()}`, rawWidth - PADDING - 16, y + 30, FONT_H2, "#9f1239", "right")
      y += boxH + 12
    }

    // Change due (for completed with extra cash)
    if (isCompleted && (receipt.changeAmount || 0) > 0) {
      drawRow("Change Due", `Rs ${(receipt.changeAmount || 0).toLocaleString()}`, FONT_MEDIUM, FONT_MEDIUM, "#475569")
    }

    // NOTES
    if (receipt.notes) {
      y += 10
      drawText("Transaction Notes:", PADDING, y, FONT_BOLD, "#475569")
      y += 20

      const words = receipt.notes.split(" ")
      let line = ""
      const maxWidth = rawWidth - PADDING * 2

      ctx.font = FONT_REGULAR
      ctx.fillStyle = "#64748b"

      words.forEach((word) => {
        const testLine = line + word + " "
        const testWidth = ctx.measureText(testLine).width
        if (testWidth > maxWidth && line !== "") {
          ctx.fillText(line, PADDING, y)
          line = word + " "
          y += 20
        } else {
          line = testLine
        }
      })
      if (line !== "") {
        ctx.fillText(line, PADDING, y)
        y += 20
      }
    }

    // FOOTER
    y += 30
    drawDivider(y - 10, "#e2e8f0")
    y += 10
    drawText("Generated by HZ Shop System • Valid Receipt", centerX, y, FONT_SMALL, "#94a3b8", "center")

    // Crop the canvas down to the actual height used!
    const finalHeight = y + PADDING
    const croppedCanvas = document.createElement("canvas")
    const cropperCtx = croppedCanvas.getContext("2d")
    if (cropperCtx) {
      croppedCanvas.width = canvas.width
      croppedCanvas.height = finalHeight * scale

      // Fill cropped area with white to be safe
      cropperCtx.fillStyle = "#ffffff"
      cropperCtx.fillRect(0, 0, croppedCanvas.width, croppedCanvas.height)

      // Draw everything
      cropperCtx.drawImage(
        canvas,
        0, 0, canvas.width, finalHeight * scale,
        0, 0, canvas.width, finalHeight * scale
      )
      return croppedCanvas
    }

    return canvas
  }
}
