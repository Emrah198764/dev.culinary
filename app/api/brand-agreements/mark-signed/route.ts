import { NextRequest, NextResponse } from "next/server";
import { erpPost } from "@/lib/erp";
import { getPortalOnboardingRecordByLead, getPortalOnboardingRecordByToken, updatePortalBrandAgreementStatusesByRecordName } from "@/lib/portal-onboarding-record";

export const dynamic = "force-dynamic";

const ERP_BRAND_AGREEMENT_SIGNED_METHOD =
  process.env.ERP_BRAND_AGREEMENT_SIGNED_METHOD ||
  "portal_onboarding.api.sales_personel_portal_esignature.mark_brand_agreement_signed";

export async function POST(req: NextRequest) {
  try {
    const { token: signatureToken, leadName } = await req.json();

    if (!signatureToken && !leadName) {
      return NextResponse.json(
        { error: "Token or leadName required" },
        { status: 400 }
      );
    }

    const token = process.env.ERP_API_TOKEN;
    if (!token) {
      return NextResponse.json({ error: "Token missing" }, { status: 500 });
    }

    // ========================= START: Brand agreement Signed log güncellemesi =========================
    const erpResp = await erpPost(
      `/api/method/${ERP_BRAND_AGREEMENT_SIGNED_METHOD}`,
      {
        signature_token: signatureToken || undefined,
        lead_name: leadName || undefined,
      },
      token
    );
    // ========================= END: Brand agreement Signed log güncellemesi =========================

    if (erpResp?.exc_type || erpResp?.exception || erpResp?.error) {
      return NextResponse.json(
        {
          error:
            erpResp?.exception ||
            erpResp?.error ||
            "Failed to mark brand agreement as signed",
          details: erpResp,
        },
        { status: 500 }
      );
    }

    const payload = erpResp?.message ?? erpResp;
    try {
      const onboardingRecord =
        (signatureToken ? await getPortalOnboardingRecordByToken(signatureToken, token) : null) ||
        (leadName ? await getPortalOnboardingRecordByLead(leadName, token) : null);
      if (onboardingRecord?.name) {
        await updatePortalBrandAgreementStatusesByRecordName(onboardingRecord.name, token, "Signed");
      }
    } catch (statusSyncError) {
      console.warn("⚠️ Failed to sync brand agreement statuses to Signed:", statusSyncError);
    }
    return NextResponse.json({ success: true, ...payload });
  } catch (e: any) {
    return NextResponse.json(
      { error: e.message || "Server Error" },
      { status: 500 }
    );
  }
}
