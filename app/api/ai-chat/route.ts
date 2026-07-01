import { NextResponse } from "next/server";

export async function POST(req: Request) {
  try {
    const { messages, dataContext } = await req.json();
    
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ error: "Gemini API key not configured" }, { status: 500 });
    }

    // Build the system instructions containing the data
    const systemPrompt = `You are a helpful business analytics assistant for HZ Shop. 
You ONLY have access to the provided business data context. Do NOT make up, hallucinate, or guess any data.
If asked a question that cannot be answered by the data, politely state that you do not have that information.
Keep your answers concise, structured, and actionable. Use bullet points or short paragraphs.
If the user asks to "export" or "download" data, output the data in a clean CSV or Markdown table format so the user can easily copy or parse it.

BUSINESS DATA CONTEXT:
${JSON.stringify(dataContext)}
`;

    // Convert OpenAI-style messages to Gemini-style format
    // Gemini uses "user" and "model" roles
    const geminiContents = messages.map((m: any) => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: m.content }]
    }));

    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        system_instruction: {
          parts: [{ text: systemPrompt }]
        },
        contents: geminiContents,
        generationConfig: {
          temperature: 0.1, // Keep it highly factual
          maxOutputTokens: 2048,
        }
      })
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("Gemini API Error:", errorText);
      return NextResponse.json({ error: "Failed to generate AI response" }, { status: response.status });
    }

    const result = await response.json();
    const text = result.candidates?.[0]?.content?.parts?.[0]?.text || "No response generated.";

    return NextResponse.json({ text });
  } catch (error: any) {
    console.error("AI Chat API Error:", error);
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 });
  }
}
