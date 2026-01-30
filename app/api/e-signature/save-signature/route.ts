import { NextRequest, NextResponse } from "next/server";
import { erpGet, erpPut, erpUploadFile } from "@/lib/erp";

export const dynamic = 'force-dynamic';

/** Build signed document HTML and upload as attachment to Lead */
async function uploadSignedDocument(
  documentHtml: string,
  signatureData: string,
  signerName: string,
  signedAt: string,
  leadName: string,
  token: string
): Promise<void> {
  if (!documentHtml || !documentHtml.includes("customer-signature")) return;
  const signedDate = new Date(signedAt).toLocaleString("de-DE", { dateStyle: "medium", timeStyle: "short" });
  const signatureBlock = `<div id="customer-signature" style="min-height: 80px; border-bottom: 1px solid #ccc; margin-top: 10px;"><p style="margin:0;font-size:11px;">Signed by ${signerName} on ${signedDate} / Unterschrieben von ${signerName} am ${signedDate}</p><img src="${signatureData}" alt="Signature" style="max-height:80px;" /></div>`;
  const signedHtml = documentHtml.replace(/<div id="customer-signature"[^>]*>[\s\S]*?<\/div>/, signatureBlock);
  const buffer = Buffer.from(signedHtml, "utf-8");
  const file = new File([buffer], `Mitgliedsvertrag_signed_${leadName}_${Date.now()}.html`, { type: "text/html" });
  await erpUploadFile(file, token, { doctype: "Lead", docname: leadName, is_private: 1 });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { token: signatureToken, signatureData, signerName, signerIp, email: bodyEmail, documentHtml: bodyDocumentHtml } = body;
    const requestEmail = (bodyEmail || "").trim() || process.env.TEST_LEAD_EMAIL?.trim();
    const documentHtml = typeof bodyDocumentHtml === "string" ? bodyDocumentHtml : "";

    if (!signatureToken) {
      return NextResponse.json({ error: "Token required" }, { status: 400 });
    }

    if (!signatureData) {
      return NextResponse.json({ error: "Signature data required" }, { status: 400 });
    }

    // Test token: istekte email varsa o lead'e kaydet (diğer sayfalardaki gibi), yoksa mock success
    const allowTestToken = process.env.NODE_ENV !== "production" || process.env.ALLOW_TEST_ESIGNATURE_TOKEN === "true";
    const isTestToken = allowTestToken && (signatureToken === "test" || signatureToken === "dev");

    if (isTestToken && !requestEmail) {
      const signedAt = new Date().toISOString();
      console.log("✅ [TEST] E-Signature saved (mock, no ERP):", { signerName, signedAt });
      return NextResponse.json({
        success: true,
        message: "Document signed successfully (test mode)",
        signedAt,
        leadName: "TEST-LEAD-001",
        companyName: "Test Restaurant GmbH",
      });
    }

    if (isTestToken && requestEmail) {
      const token = process.env.ERP_API_TOKEN;
      if (!token) {
        return NextResponse.json({ error: "API token missing" }, { status: 500 });
      }
      const emailFilters = encodeURIComponent(JSON.stringify([["email_id", "=", requestEmail]]));
      const leadResult = await erpGet(`/api/resource/Lead?filters=${emailFilters}&limit_page_length=1`, token);
      const leads = leadResult?.data || (Array.isArray(leadResult) ? leadResult : []);
      if (leads.length === 0) {
        return NextResponse.json({ error: "Bu e-posta ile eşleşen Lead bulunamadı" }, { status: 404 });
      }
      const leadName = leads[0].name;
      const fullLeadRes = await erpGet(`/api/resource/Lead/${encodeURIComponent(leadName)}`, token);
      const lead = fullLeadRes?.data || fullLeadRes;
      if (!lead) {
        return NextResponse.json({ error: "Lead not found" }, { status: 404 });
      }
      const signedAt = new Date().toISOString();
      let signatureFileUrl = "";
      try {
        const base64Data = signatureData.replace(/^data:image\/\w+;base64,/, "");
        const buffer = Buffer.from(base64Data, "base64");
        const signatureBlob = new Blob([buffer], { type: "image/png" });
        const signatureFile = new File([signatureBlob], `signature_${leadName}_${Date.now()}.png`, { type: "image/png" });
        const uploadResult = await erpUploadFile(signatureFile, token, {
          doctype: "Lead",
          docname: leadName,
          is_private: 1,
        });
        if (uploadResult?.message?.file_url) {
          const BASE_URL = process.env.NEXT_PUBLIC_ERP_BASE_URL;
          const relativePath = uploadResult.message.file_url.startsWith("/") ? uploadResult.message.file_url : `/${uploadResult.message.file_url}`;
          signatureFileUrl = BASE_URL ? `${BASE_URL}${relativePath}` : relativePath;
        }
      } catch (uploadError) {
        console.error("⚠️ Signature file upload failed:", uploadError);
      }
      const updatePayload: any = {
        custom_esignature_signed_at: signedAt,
        custom_esignature_signer_name: signerName || lead.lead_name || "",
        custom_esignature_signer_ip: signerIp || "",
        custom_registration_status: "Completed",
        custom_esignature_token: "",
        custom_esignature_token_expiry: "",
      };
      if (signatureFileUrl) updatePayload.custom_esignature_file = signatureFileUrl;
      else updatePayload.custom_esignature_data = signatureData.substring(0, 65000);
      if (documentHtml) {
        try {
          await uploadSignedDocument(documentHtml, signatureData, signerName || lead.lead_name || "", signedAt, leadName, token);
        } catch (e) {
          console.error("⚠️ Signed document upload failed:", e);
        }
      }
      await erpPut(`/api/resource/Lead/${encodeURIComponent(leadName)}`, updatePayload, token);
      console.log("✅ [TEST] E-Signature saved to Lead (email):", leadName);
      return NextResponse.json({
        success: true,
        message: "Document signed successfully",
        signedAt,
        leadName,
        companyName: lead.company_name || lead.lead_name,
      });
    }

    const token = process.env.ERP_API_TOKEN;
    if (!token) {
      return NextResponse.json({ error: "API token missing" }, { status: 500 });
    }

    // Token ile Lead'i bul
    const leadFilters = encodeURIComponent(JSON.stringify([["custom_esignature_token", "=", signatureToken]]));
    const leadResult = await erpGet(`/api/resource/Lead?filters=${leadFilters}&limit_page_length=1`, token);
    const leads = leadResult?.data || (Array.isArray(leadResult) ? leadResult : []);

    if (leads.length === 0) {
      return NextResponse.json({ error: "Invalid or expired token" }, { status: 404 });
    }

    const leadName = leads[0].name;

    // Lead'in tam verisini çek
    const fullLeadRes = await erpGet(`/api/resource/Lead/${encodeURIComponent(leadName)}`, token);
    const lead = fullLeadRes?.data || fullLeadRes;

    if (!lead) {
      return NextResponse.json({ error: "Lead not found" }, { status: 404 });
    }

    // Token süresini kontrol et
    if (lead.custom_esignature_token_expiry) {
      const expiryDate = new Date(lead.custom_esignature_token_expiry);
      if (expiryDate < new Date()) {
        return NextResponse.json({ error: "Token expired" }, { status: 410 });
      }
    }

    // Zaten imzalanmış mı kontrol et
    if (lead.custom_esignature_signed_at) {
      return NextResponse.json({ 
        error: "Document already signed",
        signedAt: lead.custom_esignature_signed_at 
      }, { status: 409 });
    }

    // İmza zamanı
    const signedAt = new Date().toISOString();

    // İmza verisini base64'ten binary'ye çevir ve dosya olarak kaydet
    let signatureFileUrl = "";
    try {
      // Base64 data URL'den sadece base64 kısmını al
      const base64Data = signatureData.replace(/^data:image\/\w+;base64,/, "");
      const buffer = Buffer.from(base64Data, "base64");
      
      // File objesi oluştur
      const signatureBlob = new Blob([buffer], { type: "image/png" });
      const signatureFile = new File([signatureBlob], `signature_${leadName}_${Date.now()}.png`, { type: "image/png" });
      
      // ERPNext'e yükle
      const uploadResult = await erpUploadFile(signatureFile, token, {
        doctype: "Lead",
        docname: leadName,
        is_private: 1  // Private dosya olarak kaydet
      });

      if (uploadResult?.message?.file_url) {
        const BASE_URL = process.env.NEXT_PUBLIC_ERP_BASE_URL;
        const relativePath = uploadResult.message.file_url.startsWith("/") 
          ? uploadResult.message.file_url 
          : `/${uploadResult.message.file_url}`;
        signatureFileUrl = BASE_URL ? `${BASE_URL}${relativePath}` : relativePath;
      }
    } catch (uploadError) {
      console.error("⚠️ Signature file upload failed:", uploadError);
    }

    if (documentHtml) {
      try {
        await uploadSignedDocument(documentHtml, signatureData, signerName || lead.lead_name || "", signedAt, leadName, token);
      } catch (e) {
        console.error("⚠️ Signed document upload failed:", e);
      }
    }

    const updatePayload: any = {
      custom_esignature_signed_at: signedAt,
      custom_esignature_signer_name: signerName || lead.lead_name || "",
      custom_esignature_signer_ip: signerIp || "",
      custom_registration_status: "Completed",
      custom_esignature_token: "",
      custom_esignature_token_expiry: ""
    };
    if (signatureFileUrl) updatePayload.custom_esignature_file = signatureFileUrl;
    else updatePayload.custom_esignature_data = signatureData.substring(0, 65000);

    await erpPut(`/api/resource/Lead/${encodeURIComponent(leadName)}`, updatePayload, token);

    console.log("✅ E-Signature saved successfully for Lead:", leadName);

    return NextResponse.json({
      success: true,
      message: "Document signed successfully",
      signedAt,
      leadName,
      companyName: lead.company_name || lead.lead_name
    });

  } catch (e: any) {
    console.error("❌ Save e-signature failed:", e);
    return NextResponse.json({ 
      error: e.message || "Server Error",
      details: e?.response?.data 
    }, { status: 500 });
  }
}
