import { NextRequest, NextResponse } from "next/server";

// Node.js runtime kullan
export const runtime = "nodejs";

// Vercel'de 60s; AWS/kendi sunucuda daha uzun süre için next.config'de route segment config kullanılabilir
export const maxDuration = process.env.VERCEL ? 60 : 180; // Vercel Pro=60, AWS/self-host=180s

// OpenAI Assistants API ile PDF'den metin çıkar (Code Interpreter kullanarak - ChatGPT gibi)
async function extractTextFromPdfWithAssistant(pdfBuffer: Buffer, apiKey: string): Promise<string> {
  console.log("📄 Reading PDF with OpenAI Assistants API (Code Interpreter)...");
  
  // 1. Upload PDF file to OpenAI
  const formData = new FormData();
  // Convert Buffer to ArrayBuffer and create Blob
  const arrayBuffer = pdfBuffer.buffer.slice(pdfBuffer.byteOffset, pdfBuffer.byteOffset + pdfBuffer.byteLength) as ArrayBuffer;
  const blob = new Blob([arrayBuffer], { type: "application/pdf" });
  formData.append("file", blob, "document.pdf");
  formData.append("purpose", "assistants");
  
  console.log("📤 Uploading PDF file...");
  
  const uploadResponse = await fetch("https://api.openai.com/v1/files", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
    },
    body: formData,
  });
  
  if (!uploadResponse.ok) {
    const error = await uploadResponse.json().catch(() => ({}));
    console.error("File upload error:", error);
    throw new Error(`Failed to upload file: ${JSON.stringify(error)}`);
  }
  
  const fileData = await uploadResponse.json();
  const fileId = fileData.id;
  console.log("✅ File uploaded:", fileId);
  
  try {
    // 2. Create Assistant - Use CODE INTERPRETER (can read PDFs like ChatGPT)
    console.log("🤖 Creating Assistant (with Code Interpreter)...");
    
    const assistantResponse = await fetch("https://api.openai.com/v1/assistants", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "OpenAI-Beta": "assistants=v2",
      },
      body: JSON.stringify({
        name: "PDF OCR Reader",
        instructions: `Du bist ein OCR-Experte für deutsche Dokumente. Lese die angehängte PDF und gib NUR den extrahierten Dokumenttext zurück.

WICHTIG – Ausgaberegeln:
- Gib NUR den rohen, aus dem Dokument extrahierten Text aus. Keine eigenen Sätze, Fragen, Kommentare oder Erklärungen.
- Wenn du Tesseract OCR verwendest: Die Dokumente sind auf DEUTSCH. Verwende die deutsche Sprache: lang='deu'. Wenn 'deu' fehlt, installiere sie zuerst (z.B. apt-get install -y tesseract-ocr-deu oder pip/System-Pakete je nach Umgebung). Erst danach OCR ausführen.
- Wenn deutsche Sprache nicht verfügbar ist, verwende lang='deu+eng' oder nach Installation von tesseract-ocr-deu nur lang='deu'.
- Antworte niemals mit "Soll ich mit Englisch fortfahren?" oder ähnlichem – führe OCR aus und gib nur den extrahierten Text zurück.

Typische Dokumente: Gewerbeanmeldung. Relevante Felder: Firma, Geschäftsbezeichnung, Straße, PLZ, Ort, Inhaber/Geschäftsführer, Telefon, E-Mail, Steuernummer, USt-IdNr, HRB.`,
        model: "gpt-4o",
        tools: [{ type: "code_interpreter" }], // Code Interpreter - PDF okuyabilir!
      }),
    });
    
    if (!assistantResponse.ok) {
      const error = await assistantResponse.json().catch(() => ({}));
      console.error("Assistant creation error:", error);
      throw new Error(`Failed to create assistant: ${JSON.stringify(error)}`);
    }
    
    const assistant = await assistantResponse.json();
    const assistantId = assistant.id;
    console.log("✅ Assistant created:", assistantId);
    
    try {
      // 3. Create thread and send message
      console.log("💬 Creating thread...");
      
      const threadResponse = await fetch("https://api.openai.com/v1/threads", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
          "OpenAI-Beta": "assistants=v2",
        },
        body: JSON.stringify({
          messages: [
            {
              role: "user",
              content: `Lese diese PDF (deutsches Dokument) und gib NUR den extrahierten Text zurück – keine Fragen, keine Kommentare.

Wenn du OCR nutzt: Tesseract mit DEUTSCHER Sprache verwenden (lang='deu'). Falls 'deu' fehlt, zuerst installieren (z.B. apt-get install -y tesseract-ocr-deu), dann OCR mit lang='deu' ausführen. Deine Antwort darf nur den Dokumentinhalt enthalten.`,
              attachments: [
                {
                  file_id: fileId,
                  tools: [{ type: "code_interpreter" }],
                },
              ],
            },
          ],
        }),
      });
      
      if (!threadResponse.ok) {
        const error = await threadResponse.json().catch(() => ({}));
        console.error("Thread creation error:", error);
        throw new Error(`Failed to create thread: ${JSON.stringify(error)}`);
      }
      
      const thread = await threadResponse.json();
      const threadId = thread.id;
      console.log("✅ Thread created:", threadId);
      
      // 4. Start run
      console.log("🚀 Starting run...");
      
      const runResponse = await fetch(`https://api.openai.com/v1/threads/${threadId}/runs`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
          "OpenAI-Beta": "assistants=v2",
        },
        body: JSON.stringify({
          assistant_id: assistantId,
        }),
      });
      
      if (!runResponse.ok) {
        const error = await runResponse.json().catch(() => ({}));
        console.error("Run start error:", error);
        throw new Error(`Failed to start run: ${JSON.stringify(error)}`);
      }
      
      const run = await runResponse.json();
      const runId = run.id;
      console.log("✅ Run started:", runId);
      
      // 5. Wait for run completion (Code Interpreter may take longer)
      const pdfTimeoutMs = process.env.PDF_READ_TIMEOUT_MS
        ? parseInt(process.env.PDF_READ_TIMEOUT_MS, 10)
        : process.env.VERCEL
          ? 50000
          : 120000;
      console.log("⏳ Reading PDF (timeout:", pdfTimeoutMs / 1000, "s, VERCEL:", !!process.env.VERCEL, ")...");
      let runStatus = run.status;
      let attempts = 0;
      const startTime = Date.now();
      
      while (runStatus !== "completed" && runStatus !== "failed" && runStatus !== "expired") {
        const elapsed = Date.now() - startTime;
        if (elapsed > pdfTimeoutMs) {
          console.warn("⏰ PDF okuma timeout:", pdfTimeoutMs / 1000, "saniye");
          throw new Error(
            process.env.VERCEL
              ? "PDF reading timeout - Vercel function limit. Try a smaller PDF or run on your own server (e.g. AWS)."
              : "PDF reading timeout. Try a smaller PDF or increase PDF_READ_TIMEOUT_MS (current: " + (pdfTimeoutMs / 1000) + "s)."
          );
        }
        
        await new Promise(resolve => setTimeout(resolve, 1000));
        
        const statusResponse = await fetch(`https://api.openai.com/v1/threads/${threadId}/runs/${runId}`, {
          headers: {
            Authorization: `Bearer ${apiKey}`,
            "OpenAI-Beta": "assistants=v2",
          },
        });
        
        if (!statusResponse.ok) {
          const errorData = await statusResponse.json().catch(() => ({}));
          throw new Error(`Failed to check run status: ${JSON.stringify(errorData)}`);
        }
        
        const statusData = await statusResponse.json();
        runStatus = statusData.status;
        attempts++;
        
        if (attempts % 10 === 0) {
          console.log(`⏳ Durum: ${runStatus} (${attempts}s)`);
        }
        
        // Eğer run failed veya expired olduysa hata fırlat
        if (runStatus === "failed" || runStatus === "expired") {
          const errorMsg = statusData.last_error?.message || `Run ${runStatus}`;
          throw new Error(`PDF reading failed: ${errorMsg}`);
        }
      }
      
      if (runStatus !== "completed") {
        throw new Error(`Run failed to complete: ${runStatus}. Timeout after ${attempts} seconds.`);
      }
      
      console.log("✅ PDF reading completed");
      
      // 6. Mesajları al
      const messagesResponse = await fetch(`https://api.openai.com/v1/threads/${threadId}/messages`, {
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "OpenAI-Beta": "assistants=v2",
        },
      });
      
      const messagesData = await messagesResponse.json();
      const assistantMessage = messagesData.data?.find((m: any) => m.role === "assistant");
      
      if (!assistantMessage) {
        throw new Error("Assistant response not found");
      }
      
      // Extract text content
      let extractedText = "";
      for (const content of assistantMessage.content) {
        if (content.type === "text") {
          extractedText += content.text.value + "\n";
        }
      }
      
      console.log(`✅ ${extractedText.length} characters extracted`);
      console.log("📄 Extracted text preview:", extractedText.substring(0, 500));

      // Asistan bazen OCR'da Almanca yokken "devam edeyim mi?" diye soruyor; bu yanıt belge metni değil.
      // Sadece net soru cümlesi varsa ve metin kısaysa reddet (gerçek belge metninde bu soru olmaz).
      const hasAssistantQuestion = /devam edeyim mi\?|Shall I continue\?/i.test(extractedText);
      const isShortAndQuestion = extractedText.length < 500 && hasAssistantQuestion;
      if (isShortAndQuestion) {
        throw new Error(
          "PDF metni çıkarılamadı: OCR ortamında Almanca dil desteği yok. Lütfen bilgileri elle girin veya metin tabanlı (taranmamış) bir PDF kullanın."
        );
      }
      
      // Thread'i temizle
      await fetch(`https://api.openai.com/v1/threads/${threadId}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "OpenAI-Beta": "assistants=v2",
        },
      }).catch(() => {});
      
      return extractedText.trim();
      
    } finally {
      // Assistant'ı sil
      await fetch(`https://api.openai.com/v1/assistants/${assistantId}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "OpenAI-Beta": "assistants=v2",
        },
      }).catch(() => {});
      console.log("🗑️ Assistant silindi");
    }
    
  } finally {
    // Dosyayı sil
    await fetch(`https://api.openai.com/v1/files/${fileId}`, {
      method: "DELETE",
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
    }).catch(() => {});
    console.log("🗑️ Dosya silindi");
  }
}

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get("file") as File;
    const companyTypeId = formData.get("companyTypeId") as string;

    if (!file) {
      return NextResponse.json(
        { error: "PDF file is required" },
        { status: 400 }
      );
    }

    if (!companyTypeId) {
      return NextResponse.json(
        { error: "Company type ID is required" },
        { status: 400 }
      );
    }

    const openaiApiKey = process.env.OPENAI_API_KEY;
    const hasKey = !!openaiApiKey?.trim();
    const keyPreview = openaiApiKey ? `${openaiApiKey.substring(0, 7)}...${openaiApiKey.slice(-4)}` : "MISSING";
    console.log("📄 PDF parse env check:", { OPENAI_API_KEY_set: hasKey, keyPreview: hasKey ? keyPreview : "—", VERCEL: !!process.env.VERCEL, timeout_used: process.env.VERCEL ? "50s" : "120s (or PDF_READ_TIMEOUT_MS)" });

    if (!hasKey || !openaiApiKey) {
      return NextResponse.json(
        {
          error: "OpenAI API key is not configured",
          suggestion: "Set OPENAI_API_KEY in your server environment (e.g. AWS env vars, .env.production, or process env). Restart the app after adding.",
          code: "OPENAI_KEY_MISSING",
        },
        { status: 500 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const pdfBuffer = Buffer.from(arrayBuffer);

    console.log("📄 Processing PDF...");
    let pdfText: string;
    
    try {
      pdfText = await extractTextFromPdfWithAssistant(pdfBuffer, openaiApiKey);
      
      if (!pdfText || pdfText.trim().length === 0) {
        return NextResponse.json(
          { 
            error: "Could not extract text from PDF.",
            suggestion: "You can enter the information manually."
          },
          { status: 400 }
        );
      }
    } catch (extractError: any) {
      const msg = extractError?.message ?? String(extractError);
      console.error("PDF reading error:", msg);
      if (extractError?.response) console.error("OpenAI response:", extractError.response);
      if (extractError?.cause) console.error("Cause:", extractError.cause);

      if (msg.includes("Almanca dil desteği") || msg.includes("OCR ortamında")) {
        return NextResponse.json(
          {
            error: "Almanca PDF metni otomatik okunamadı (OCR dil desteği sınırlı).",
            suggestion: "Bilgileri elle girin veya metin tabanlı (taranmamış) bir PDF yükleyin.",
            details: msg,
          },
          { status: 400 }
        );
      }

      if (msg.includes("timeout") || msg.includes("Vercel")) {
        return NextResponse.json(
          {
            error: "PDF reading timeout - The PDF is too large or complex.",
            suggestion: "Try a smaller PDF or increase PDF_READ_TIMEOUT_MS (e.g. 180000) in your server env. On AWS you have 120s by default.",
            details: msg,
          },
          { status: 408 }
        );
      }

      // OpenAI API key / auth
      if (msg.includes("401") || msg.includes("Incorrect API key") || msg.includes("invalid_api_key") || msg.includes("Authentication")) {
        return NextResponse.json(
          {
            error: "OpenAI API key is invalid or expired.",
            suggestion: "Check OPENAI_API_KEY in your server environment. Restart the app after changing.",
            code: "OPENAI_AUTH",
            details: msg,
          },
          { status: 401 }
        );
      }
      // Rate limit
      if (msg.includes("429") || msg.includes("rate limit")) {
        return NextResponse.json(
          {
            error: "OpenAI rate limit reached. Try again in a moment.",
            suggestion: "Wait a minute or enter the information manually.",
            details: msg,
          },
          { status: 429 }
        );
      }
      // OpenAI server / network
      if (msg.includes("500") || msg.includes("ECONNREFUSED") || msg.includes("fetch failed") || msg.includes("network")) {
        return NextResponse.json(
          {
            error: "OpenAI service or network error.",
            suggestion: "Check server can reach api.openai.com. Try again later or enter information manually.",
            code: "OPENAI_NETWORK",
            details: msg,
          },
          { status: 502 }
        );
      }

      return NextResponse.json(
        {
          error: "Could not read PDF.",
          suggestion: "You can enter the information manually.",
          code: "PDF_READ_FAILED",
          details: msg,
        },
        { status: 400 }
      );
    }
    
    // İlk 8000 karakteri al
    const textToSend = pdfText.substring(0, 8000);
    console.log(`📄 ${textToSend.length} karakter analiz edilecek`);

    // OpenAI ile şirket bilgilerini çıkar
    try {
      const response = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${openaiApiKey}`,
        },
        body: JSON.stringify({
          model: "gpt-4o",
          messages: [
            {
              role: "system",
              content: `You are an expert in German Gewerbeanmeldung (business registration documents). Extract company information from the given text.

Return ONLY in this JSON format:
{
  "companyName": "Company name - e.g.: GENE Europe GmbH",
  "vatIdentificationNumber": "USt-IdNr if available",
  "taxIdNumber": "Steuernummer if available",
  "restaurantCount": "Number of businesses if available",
  "street": "Street and house number - e.g.: Frankfurter Str. 123",
  "city": "City - e.g.: Köln",
  "postalCode": "Postal code - e.g.: 51147",
  "country": "Germany",
  "federalState": "Federal state if available",
  "businessName": "Geschäftsbezeichnung - Trade name, e.g.: Komagene, Restaurant etc.",
  "ownerDirector": "Owner/Director full name - e.g.: Sivrikaya Kaya",
  "ownerEmail": "Email address if available",
  "ownerTelephone": "Phone number if available"
}

IMPORTANT:
- companyName: Official company name registered with HRB (e.g.: "GENE Europe GmbH")
- businessName: Trade name from Geschäftsbezeichnung field (e.g.: "Komagene")
- street: Only street and house number from address
- ownerDirector: Name from Gesetzlicher Vertreter or Inhaber section
- Use empty string "" for fields not found
- Return ONLY JSON, no explanations`,
            },
            {
              role: "user",
              content: `Extract company information from this Gewerbeanmeldung document:\n\n${textToSend}`,
            },
          ],
          temperature: 0.3,
          response_format: { type: "json_object" },
          max_tokens: 2000,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        return NextResponse.json(
          { error: "Analysis failed", details: errorData },
          { status: response.status }
        );
      }

      const data = await response.json();
      
      let parsedInfo;
      try {
        const content = data.choices[0].message.content;
        parsedInfo = typeof content === 'string' ? JSON.parse(content) : content;
      } catch {
        return NextResponse.json(
          { success: false, error: "JSON parse error" },
          { status: 500 }
        );
      }

      const companyInfo = {
        companyName: parsedInfo.companyName || "",
        vatIdentificationNumber: parsedInfo.vatIdentificationNumber || "",
        taxIdNumber: parsedInfo.taxIdNumber || "",
        restaurantCount: parsedInfo.restaurantCount || "",
        street: parsedInfo.street || "",
        city: parsedInfo.city || "",
        zipCode: parsedInfo.postalCode || "",
        country: parsedInfo.country || "",
        federalState: parsedInfo.federalState || "",
        businessName: parsedInfo.businessName || "",
        ownerDirector: parsedInfo.ownerDirector || "",
        ownerEmail: parsedInfo.ownerEmail || "",
        ownerTelephone: parsedInfo.ownerTelephone || "",
      };

      console.log("✅ Company information extracted");

      return NextResponse.json({
        success: true,
        companyInfo: companyInfo,
      });
    } catch (apiError: any) {
      return NextResponse.json(
        { error: "Analysis error", details: apiError.message },
        { status: 500 }
      );
    }
  } catch (error: any) {
    console.error("General error:", error);
    return NextResponse.json(
      { error: "Operation failed", details: error.message },
      { status: 500 }
    );
  }
}
