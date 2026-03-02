import { NextRequest, NextResponse } from "next/server";
import { erpGet, erpPost } from "@/lib/erp";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { getPortalOnboardingRecordByLead, upsertPortalOnboardingRecord, updatePortalBrandAgreementStatusesByRecordName } from "@/lib/portal-onboarding-record";

export const dynamic = "force-dynamic";

const ERP_BRAND_AGREEMENT_HANDLER_METHOD =
  process.env.ERP_BRAND_AGREEMENT_HANDLER_METHOD ||
  "portal_onboarding.api.sales_personel_portal_esignature.handle_brand_agreement_submit";

export async function POST(req: NextRequest) {
  try {
    // ========================= START: Sales agreements mail flow input desteği =========================
    const { email, actorEmail, customerEmail } = await req.json();
    const session = await getServerSession(authOptions);
    const sessionActorEmail = (session?.user?.email || "").trim();
    // ========================= START: Server session actor önceliği (stale localStorage actorEmail sales akışını tetiklemesin) =========================
    const submitActorEmail = (sessionActorEmail || actorEmail || email || "").trim();
    // ========================= END: Server session actor önceliği (stale localStorage actorEmail sales akışını tetiklemesin) =========================
    const targetCustomerEmail = (customerEmail || email || "").trim();
    // ========================= END: Sales agreements mail flow input desteği =========================

    if (!targetCustomerEmail) {
      return NextResponse.json({ error: "Customer email required" }, { status: 400 });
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

    const leadFilters = encodeURIComponent(JSON.stringify([["email_id", "=", targetCustomerEmail]]));
    const leadResult = await erpGet(`/api/resource/Lead?filters=${leadFilters}&limit_page_length=1`, token);
    const leads = leadResult?.data || (Array.isArray(leadResult) ? leadResult : []);

    if (leads.length === 0) {
      return NextResponse.json({ error: "Lead not found" }, { status: 404 });
    }

    const leadName = leads[0].name;

    const erpResp = await erpPost(
      `/api/method/${ERP_BRAND_AGREEMENT_HANDLER_METHOD}`,
      {
        lead_name: leadName,
        customer_email: targetCustomerEmail,
        actor_email: submitActorEmail,
        portal_base_url: baseUrl,
      },
      token
    );

    if (erpResp?.exc_type || erpResp?.exception || erpResp?.error) {
      try {
        const onboardingRecord = await getPortalOnboardingRecordByLead(leadName, token);
        if (onboardingRecord?.name) {
          await updatePortalBrandAgreementStatusesByRecordName(onboardingRecord.name, token, "Failed");
        }
      } catch (statusSyncError) {
        console.warn("⚠️ Failed to sync brand agreement statuses to Failed:", statusSyncError);
      }
      return NextResponse.json(
        {
          error: erpResp?.exception || erpResp?.error || "Failed to handle brand agreement flow",
          details: erpResp,
        },
        { status: 500 }
      );
    }

    const payload = erpResp?.message ?? erpResp;
    if (!payload?.success) {
      try {
        const onboardingRecord = await getPortalOnboardingRecordByLead(leadName, token);
        if (onboardingRecord?.name) {
          await updatePortalBrandAgreementStatusesByRecordName(onboardingRecord.name, token, "Failed");
        }
      } catch (statusSyncError) {
        console.warn("⚠️ Failed to sync brand agreement statuses to Failed:", statusSyncError);
      }
      return NextResponse.json(
        {
          error: payload?.error || "Brand agreement flow failed",
          details: payload,
        },
        { status: 500 }
      );
    }

    // ========================= START: Brand agreement token bilgisini Portal Onboarding Record'a da yaz =========================
    try {
      const fullLeadRes = await erpGet(`/api/resource/Lead/${encodeURIComponent(payload.lead || leadName)}`, token);
      const fullLead = fullLeadRes?.data || fullLeadRes || {};
      await upsertPortalOnboardingRecord(payload.lead || leadName, token, {
        esignature_token: payload.signature_token || undefined,
        esignature_token_expiry: fullLead.custom_esignature_token_expiry || undefined,
        registration_status: fullLead.custom_registration_status || undefined,
        company_type: fullLead.custom_company_type || undefined,
      });
      const onboardingRecord = await getPortalOnboardingRecordByLead(payload.lead || leadName, token);
      if (payload.mode === "mailed" && onboardingRecord?.name) {
        await updatePortalBrandAgreementStatusesByRecordName(onboardingRecord.name, token, "Sent");
      }
    } catch (onboardingSyncError) {
      console.warn("⚠️ Portal Onboarding Record brand agreement token sync failed:", onboardingSyncError);
    }
    // ========================= END: Brand agreement token bilgisini Portal Onboarding Record'a da yaz =========================

    return NextResponse.json({
      success: true,
      mode: payload.mode || "mailed",
      signatureToken: payload.signature_token || "",
      signatureUrl: payload.signature_url || "",
      leadName: payload.lead || leadName,
      mailSentTo: payload.mail_sent_to || null,
      isSalesPerson: !!payload.is_sales_person,
    });
  } catch (e: any) {
    console.error("❌ Create brand agreement token failed:", e);
    return NextResponse.json(
      {
        error: e.message || "Server Error",
        details: e?.response?.data,
      },
      { status: 500 }
    );
  }
}
