"use client"

import React, { useState, useRef, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Sparkles, X, Send, Bot, User, Loader2, Download, Table2, TrendingUp, Users } from "lucide-react"

interface Message {
  role: "user" | "assistant"
  content: string
}

interface AiReportsChatProps {
  dataContext: any
}

export function AiReportsChat({ dataContext }: AiReportsChatProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [messages, setMessages] = useState<Message[]>([
    { role: "assistant", content: "Hi! I'm your AI analytics assistant. Ask me anything about your reports, or choose a quick action below." }
  ])
  const [input, setInput] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [messages, isLoading])

  const handleSend = async (text: string = input) => {
    if (!text.trim() || isLoading) return
    
    const userMessage = { role: "user" as const, content: text.trim() }
    const newMessages = [...messages, userMessage]
    
    setMessages(newMessages)
    setInput("")
    setIsLoading(true)

    try {
      const response = await fetch("/api/ai-chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: newMessages,
          dataContext
        })
      })

      if (!response.ok) {
        throw new Error("Failed to get response")
      }

      const data = await response.json()
      
      setMessages([...newMessages, { role: "assistant", content: data.text }])
    } catch (error) {
      console.error("Chat error:", error)
      setMessages([...newMessages, { role: "assistant", content: "Sorry, I encountered an error while processing your request. Please try again." }])
    } finally {
      setIsLoading(false)
    }
  }

  // Helper to extract CSV from markdown code blocks
  const handleExport = (content: string) => {
    // Look for CSV data in markdown code blocks or take raw content if it looks like CSV
    let csvData = content;
    const codeBlockMatch = content.match(/\`\`\`(?:csv)?\n([\s\S]*?)\`\`\`/);
    if (codeBlockMatch) {
      csvData = codeBlockMatch[1];
    }
    
    if (!csvData.includes(",")) {
      alert("No structured CSV data found in the response to export.");
      return;
    }

    const blob = new Blob([csvData], { type: "text/csv;charset=utf-8;" })
    const url = URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.href = url
    link.setAttribute("download", `ai_report_export_${new Date().toISOString().slice(0,10)}.csv`)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  const quickActions = [
    { label: "Top Products", prompt: "What are my top selling products and how much revenue did they generate?", icon: Table2 },
    { label: "Revenue Trend", prompt: "Analyze my daily sales trend. Are we growing?", icon: TrendingUp },
    { label: "Customer Insights", prompt: "Who are my top customers and what should I focus on?", icon: Users },
    { label: "Export Sales", prompt: "Export my daily sales data as a CSV.", icon: Download },
  ]

  const renderMessageContent = (content: string) => {
    // Split by **text** to render bold parts safely
    const parts = content.split(/(\*\*.*?\*\*)/g);
    return parts.map((part, i) => {
      if (part.startsWith('**') && part.endsWith('**')) {
        return <strong key={i}>{part.slice(2, -2)}</strong>;
      }
      return <span key={i}>{part}</span>;
    });
  }

  return (
    <>
      {/* Floating Action Button */}
      {!isOpen && (
        <Button
          onClick={() => setIsOpen(true)}
          className="fixed bottom-20 right-4 sm:bottom-6 sm:right-6 h-14 w-14 rounded-full shadow-2xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-700 hover:to-indigo-700 p-0 z-50 flex items-center justify-center transition-transform hover:scale-105"
        >
          <Sparkles className="h-6 w-6 text-white" />
        </Button>
      )}

      {/* Chat Window */}
      {isOpen && (
        <Card className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 w-[calc(100vw-32px)] sm:w-[400px] h-[600px] max-h-[calc(100vh-100px)] flex flex-col shadow-2xl border-indigo-100 dark:border-indigo-900/50 z-50 overflow-hidden bg-white dark:bg-slate-950">
          <CardHeader className="bg-gradient-to-r from-violet-600 to-indigo-600 text-white flex flex-row items-center justify-between p-4 py-3 shrink-0">
            <div className="flex items-center gap-2">
              <Sparkles className="h-5 w-5" />
              <CardTitle className="text-base font-semibold">AI Reports Assistant</CardTitle>
            </div>
            <Button variant="ghost" size="icon" className="text-white hover:bg-white/20 h-8 w-8 -mr-2" onClick={() => setIsOpen(false)}>
              <X className="h-5 w-5" />
            </Button>
          </CardHeader>
          
          <CardContent className="flex-1 p-0 overflow-hidden flex flex-col relative">
            <div className="flex-1 p-4 overflow-y-auto" ref={scrollRef}>
              <div className="space-y-4 pb-4">
                {messages.map((msg, i) => (
                  <div key={i} className={`flex gap-3 ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
                    {msg.role === "assistant" && (
                      <div className="h-8 w-8 rounded-full bg-indigo-100 dark:bg-indigo-900/50 flex items-center justify-center shrink-0">
                        <Bot className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                      </div>
                    )}
                    
                    <div className={`text-sm px-4 py-2 rounded-2xl max-w-[85%] ${
                      msg.role === "user" 
                        ? "bg-blue-600 text-white rounded-br-none" 
                        : "bg-gray-100 dark:bg-slate-800 rounded-bl-none text-gray-800 dark:text-gray-200"
                    }`}>
                      <div className="whitespace-pre-wrap break-words text-sm overflow-x-auto no-scrollbar">
                        {renderMessageContent(msg.content)}
                      </div>
                      
                      {msg.role === "assistant" && msg.content.includes("```") && (
                         <Button 
                           variant="outline" 
                           size="sm" 
                           className="mt-3 w-full bg-white dark:bg-slate-900 text-xs gap-1 border-indigo-200"
                           onClick={() => handleExport(msg.content)}
                         >
                           <Download className="h-3 w-3" />
                           Download as CSV
                         </Button>
                      )}
                    </div>
                  </div>
                ))}
                
                {isLoading && (
                  <div className="flex gap-3 justify-start">
                    <div className="h-8 w-8 rounded-full bg-indigo-100 dark:bg-indigo-900/50 flex items-center justify-center shrink-0">
                      <Bot className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                    </div>
                    <div className="bg-gray-100 dark:bg-slate-800 rounded-2xl rounded-bl-none px-4 py-3 flex items-center gap-1">
                      <span className="w-1.5 h-1.5 bg-indigo-400 rounded-full animate-bounce" />
                      <span className="w-1.5 h-1.5 bg-indigo-400 rounded-full animate-bounce [animation-delay:0.2s]" />
                      <span className="w-1.5 h-1.5 bg-indigo-400 rounded-full animate-bounce [animation-delay:0.4s]" />
                    </div>
                  </div>
                )}
              </div>
            </div>
            
            {messages.length === 1 && !isLoading && (
              <div className="px-4 pb-2 w-full overflow-x-auto no-scrollbar">
                <div className="flex gap-2 w-max">
                  {quickActions.map((action, i) => (
                    <Button 
                      key={i} 
                      variant="outline" 
                      size="sm" 
                      className="rounded-full text-xs bg-white dark:bg-slate-900 border-indigo-100 hover:bg-indigo-50 dark:hover:bg-indigo-900/30 whitespace-nowrap"
                      onClick={() => handleSend(action.prompt)}
                    >
                      <action.icon className="h-3 w-3 mr-1 text-indigo-500" />
                      {action.label}
                    </Button>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
          
          <CardFooter className="p-3 bg-gray-50 dark:bg-slate-900/50 border-t shrink-0">
            <form 
              className="flex w-full gap-2 items-center"
              onSubmit={(e) => { e.preventDefault(); handleSend(); }}
            >
              <Input
                placeholder="Ask about your reports..."
                value={input}
                onChange={(e) => setInput(e.target.value)}
                className="flex-1 rounded-full bg-white dark:bg-slate-950 border-gray-200 dark:border-slate-800"
                disabled={isLoading}
              />
              <Button 
                type="submit" 
                size="icon" 
                disabled={!input.trim() || isLoading}
                className="rounded-full shrink-0 bg-blue-600 hover:bg-blue-700"
              >
                <Send className="h-4 w-4" />
              </Button>
            </form>
          </CardFooter>
        </Card>
      )}
    </>
  )
}
