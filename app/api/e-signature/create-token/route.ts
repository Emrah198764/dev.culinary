import { NextRequest, NextResponse } from "next/server";
import { erpGet, erpPost } from "@/lib/erp";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

export const dynamic = "force-dynamic";

const ERP_ESIGNATURE_HANDLER_METHOD =
  process.env.ERP_ESIGNATURE_HANDLER_METHOD ||
  "portal_onboarding.api.sales_personel_portal_esignature.handle_esignature_submit";

export async function POST(req: NextRequest) {
  try {
    // ========================= START: actorEmail forward desteği (frontend submit eden kullanıcıyı ERP'ye geçir) =========================
    // Önceki davranış: Sadece customer email alınıyordu.
    // const { email } = await req.json();
    const { email, actorEmail, customerEmail } = await req.json();
    // ========================= START: actorEmail server-side session fallback =========================
    // Frontend actorEmail set edilmemiş olsa bile oturumdaki kullanıcı email'ini actor olarak kullan.
    const session = await getServerSession(authOptions);
    const sessionActorEmail = (session?.user?.email || "").trim();
    const submitActorEmail = (actorEmail || sessionActorEmail || email || "").trim();
    const targetCustomerEmail = (customerEmail || email || "").trim();
    // ========================= END: actorEmail server-side session fallback =========================
    // ========================= END: actorEmail forward desteği (frontend submit eden kullanıcıyı ERP'ye geçir) =========================

    if (!email) {
      return NextResponse.json({ error: "Email required" }, { status: 400 });
    }

    const origin =
      req.headers.get("origin") ||
      req.headers.get("referer")?.split("/").slice(0, 3).join("/") ||
      "";

    const token = process.env.ERP_API_TOKEN;
    if (!token) {
      return NextResponse.json({ error: "Token missing" }, { status: 500 });
    }

    const baseUrlRaw =
      process.env.NEXT_PUBLIC_APP_URL ||
      process.env.NEXT_PUBLIC_FRONTEND_URL ||
      origin ||
      "http://localhost:3000";
    const baseUrl = baseUrlRaw.replace(/\/+$/, "");

    // Lead'i email ile bul (ERP methoduna lead_name de gönderelim)
    const leadFilters = encodeURIComponent(JSON.stringify([["email_id", "=", email]]));
    const leadResult = await erpGet(`/api/resource/Lead?filters=${leadFilters}&limit_page_length=1`, token);
    const leads = leadResult?.data || (Array.isArray(leadResult) ? leadResult : []);

    if (leads.length === 0) {
      return NextResponse.json({ error: "Lead not found" }, { status: 404 });
    }

    const leadName = leads[0].name;

    // ERP'deki role-aware handler methodunu çağır
    const erpResp = await erpPost(
      `/api/method/${ERP_ESIGNATURE_HANDLER_METHOD}`,
      {
        lead_name: leadName,
        customer_email: targetCustomerEmail,
        // ========================= START: actorEmail'i ERP role kontrol methoduna gönder =========================
        actor_email: submitActorEmail,
        // ========================= END: actorEmail'i ERP role kontrol methoduna gönder =========================
        portal_base_url: baseUrl,
      },
      token
    );

    if (erpResp?.exc_type || erpResp?.exception || erpResp?.error) {
      return NextResponse.json(
        {
          error: erpResp?.exception || erpResp?.error || "Failed to handle e-signature flow",
          details: erpResp,
        },
        { status: 500 }
      );
    }

    const payload = erpResp?.message ?? erpResp;

    if (!payload?.success) {
      return NextResponse.json(
        {
          error: payload?.error || "E-signature flow failed",
          details: payload,
        },
        { status: 500 }
      );
    }

    const signatureToken = payload.signature_token || payload.signatureToken || "";
    const signatureUrl = payload.signature_url || payload.signatureUrl || "";
    const mode = payload.mode || "redirect";

    return NextResponse.json({
      success: true,
      mode,
      signatureToken,
      signatureUrl,
      leadName: payload.lead || leadName,
      mailSentTo: payload.mail_sent_to || null,
      isSalesPerson: !!payload.is_sales_person,
    });
  } catch (e: any) {
    console.error("❌ Create e-signature token failed:", e);
    return NextResponse.json(
      {
        error: e.message || "Server Error",
        details: e?.response?.data,
      },
      { status: 500 }
    );
  }
}
