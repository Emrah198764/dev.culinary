import { NextRequest, NextResponse } from "next/server";
import { erpGet, erpPost, erpPut, erpUploadFile } from "@/lib/erp";
import { upsertPortalOnboardingRecord } from "@/lib/portal-onboarding-record";
import { getPortalOnboardingRecordByLead, getPortalOnboardingRecordByToken } from "@/lib/portal-onboarding-record";

export const dynamic = "force-dynamic";

const ERP_ESIGNATURE_SIGNED_METHOD =
  process.env.ERP_ESIGNATURE_SIGNED_METHOD ||
  "portal_onboarding.api.sales_personel_portal_esignature.mark_esignature_signed";

/** HTML'i PDF buffer'a çevir (puppeteer). Başarısızsa null döner. */
async function htmlToPdfBuffer(html: string): Promise<Buffer | null> {
  try {
    const puppeteer = await import("puppeteer");
    const browser = await puppeteer.default.launch({
      headless: true,
      args: ["--no-sandbox", "--disable-setuid-sandbox"],
    });
    try {
      const page = await browser.newPage();
      const fullHtml = `<!DOCTYPE html><html><head><meta charset="UTF-8"><style>body{font-family:Segoe UI,Arial,sans-serif;margin:0;padding:20px;} @media print{body{padding:0;}}</style></head><body>${html}</body></html>`;
      await page.setContent(fullHtml, { waitUntil: "networkidle0", timeout: 15000 });
      const pdfBuffer = await page.pdf({
        format: "A4",
        printBackground: true,
        margin: { top: "15mm", right: "15mm", bottom: "15mm", left: "15mm" },
      });
      return Buffer.from(pdfBuffer);
    } finally {
      await browser.close();
    }
  } catch (e) {
    console.warn("⚠️ HTML to PDF failed, will upload as HTML:", e);
    return null;
  }
}

/** İmzalı belgeyi oluştur ve Lead'e PDF (veya yedek HTML) olarak yükle */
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
  const fileNameBase = `Mitgliedsvertrag_signed_${leadName}_${Date.now()}`;

  const pdfBuffer = await htmlToPdfBuffer(signedHtml);
  if (pdfBuffer && pdfBuffer.length > 0) {
    const file = new File([new Uint8Array(pdfBuffer)], `${fileNameBase}.pdf`, { type: "application/pdf" });
    await erpUploadFile(file, token, { doctype: "Lead", docname: leadName, is_private: 1 });
    return;
  }
  const htmlBuffer = Buffer.from(signedHtml, "utf-8");
  const file = new File([new Uint8Array(htmlBuffer)], `${fileNameBase}.html`, { type: "text/html" });
  await erpUploadFile(file, token, { doctype: "Lead", docname: leadName, is_private: 1 });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { token: signatureToken, signatureData, signerName, signerIp, email: bodyEmail, documentHtml: bodyDocumentHtml } = body;
    // ========================= START: E-signature signer fallback bilgileri =========================
    const requestSignerIp =
      signerIp ||
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      req.headers.get("x-real-ip") ||
      "";
    // ========================= END: E-signature signer fallback bilgileri =========================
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
      // ========================= START: İlk e-signature için hedef Portal Onboarding Record kaydını netleştir =========================
      const targetOnboardingRecord =
        (await getPortalOnboardingRecordByToken(signatureToken, token)) ||
        (await getPortalOnboardingRecordByLead(leadName, token));
      // ========================= END: İlk e-signature için hedef Portal Onboarding Record kaydını netleştir =========================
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
        custom_esignature_signer_ip: requestSignerIp,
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
      // ========================= START: Test branch e-signature verisini Portal Onboarding Record'a da yaz =========================
      try {
        await upsertPortalOnboardingRecord(leadName, token, {
          customer: lead.customer || undefined,
          registration_status: "Completed",
          esignature_signed_at: signedAt,
          esignature_signer_name: signerName || lead.lead_name || "",
          esignature_signer_ip: requestSignerIp,
          esignature_token: signatureToken || lead.custom_esignature_token || undefined,
          esignature_token_expiry: lead.custom_esignature_token_expiry || undefined,
          esignature_data: signatureData.substring(0, 65000),
          ...(signatureFileUrl ? { esignature_file: signatureFileUrl } : {}),
        }, targetOnboardingRecord?.name);
      } catch (onboardingSyncError) {
        console.warn("⚠️ Portal Onboarding Record e-signature sync failed (test token branch):", onboardingSyncError);
      }
      // ========================= END: Test branch e-signature verisini Portal Onboarding Record'a da yaz =========================
      // ========================= START: E-signature signed tracking (ERP log status -> Signed) =========================
      // Amaç: İmza başarıyla kaydedildiğinde Portal E-signature Mail Log kaydını Signed olarak güncellemek.
      try {
        await erpPost(
          `/api/method/${ERP_ESIGNATURE_SIGNED_METHOD}`,
          {
            signature_token: signatureToken,
            lead_name: leadName,
          },
          token
        );
      } catch (signedTrackError) {
        // Akışı bloklama: takip hatası olursa imza işlemi yine başarılı kalsın
        console.warn("⚠️ Signed tracking failed (test token branch):", signedTrackError);
      }
      // ========================= END: E-signature signed tracking (ERP log status -> Signed) =========================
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

    // ========================= START: Portal Onboarding Record token fallback =========================
    let leadName = leads[0]?.name || "";
    let onboardingRecord: any = null;
    if (!leadName) {
      onboardingRecord = await getPortalOnboardingRecordByToken(signatureToken, token);
      leadName = onboardingRecord?.lead || "";
    }
    if (!leadName) {
      return NextResponse.json({ error: "Invalid or expired token" }, { status: 404 });
    }
    // ========================= END: Portal Onboarding Record token fallback =========================

    // Lead'in tam verisini çek
    const fullLeadRes = await erpGet(`/api/resource/Lead/${encodeURIComponent(leadName)}`, token);
    const lead = fullLeadRes?.data || fullLeadRes;
    const targetOnboardingRecord =
      onboardingRecord ||
      (await getPortalOnboardingRecordByToken(signatureToken, token)) ||
      (await getPortalOnboardingRecordByLead(leadName, token));

    if (!lead) {
      return NextResponse.json({ error: "Lead not found" }, { status: 404 });
    }

    // Token süresini kontrol et
    const tokenExpiry = lead.custom_esignature_token_expiry || onboardingRecord?.esignature_token_expiry;
    if (tokenExpiry) {
      const expiryDate = new Date(tokenExpiry);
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
      custom_esignature_signer_ip: requestSignerIp,
      custom_registration_status: "Completed",
      custom_esignature_token: "",
      custom_esignature_token_expiry: ""
    };
    if (signatureFileUrl) updatePayload.custom_esignature_file = signatureFileUrl;
    else updatePayload.custom_esignature_data = signatureData.substring(0, 65000);

    await erpPut(`/api/resource/Lead/${encodeURIComponent(leadName)}`, updatePayload, token);
    // ========================= START: E-signature verisini Portal Onboarding Record'a da yaz =========================
    try {
      await upsertPortalOnboardingRecord(leadName, token, {
        customer: lead.customer || undefined,
        registration_status: "Completed",
        esignature_signed_at: signedAt,
        esignature_signer_name: signerName || lead.lead_name || "",
        esignature_signer_ip: requestSignerIp,
        esignature_token: signatureToken || lead.custom_esignature_token || onboardingRecord?.esignature_token || undefined,
        esignature_token_expiry: lead.custom_esignature_token_expiry || onboardingRecord?.esignature_token_expiry || undefined,
        esignature_data: signatureData.substring(0, 65000),
        ...(signatureFileUrl ? { esignature_file: signatureFileUrl } : {}),
      }, targetOnboardingRecord?.name);
    } catch (onboardingSyncError) {
      console.warn("⚠️ Portal Onboarding Record e-signature sync failed:", onboardingSyncError);
    }
    // ========================= END: E-signature verisini Portal Onboarding Record'a da yaz =========================
    // ========================= START: E-signature signed tracking (ERP log status -> Signed) =========================
    // Amaç: İmza başarıyla kaydedildiğinde Portal E-signature Mail Log kaydını Signed olarak güncellemek.
    try {
      await erpPost(
        `/api/method/${ERP_ESIGNATURE_SIGNED_METHOD}`,
        {
          signature_token: signatureToken,
          lead_name: leadName,
        },
        token
      );
    } catch (signedTrackError) {
      // Akışı bloklama: takip hatası olursa imza işlemi yine başarılı kalsın
      console.warn("⚠️ Signed tracking failed:", signedTrackError);
    }
    // ========================= END: E-signature signed tracking (ERP log status -> Signed) =========================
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
