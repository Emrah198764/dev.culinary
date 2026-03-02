import { NextRequest, NextResponse } from "next/server";
import { erpGet, erpPost } from "@/lib/erp";
import { getPortalOnboardingRecordByLead, updatePortalBrandAgreementStatusesByRecordName } from "@/lib/portal-onboarding-record";

export const dynamic = "force-dynamic";
const BRAND_AGREEMENT_TABLE_FIELD_CANDIDATES = [
  "agreement_signature_details",
  "brand_agreement_signature_details",
];

const ERP_BRAND_AGREEMENT_OPENED_METHOD =
  process.env.ERP_BRAND_AGREEMENT_OPENED_METHOD ||
  "portal_onboarding.api.sales_personel_portal_esignature.mark_brand_agreement_opened";

export async function GET(req: NextRequest) {
  try {
    const tokenParam = (req.nextUrl.searchParams.get("token") || "").trim();
    if (!tokenParam) {
      return NextResponse.json({ error: "Token required" }, { status: 400 });
    }

    const token = process.env.ERP_API_TOKEN;
    if (!token) {
      return NextResponse.json({ error: "Token missing" }, { status: 500 });
    }

    // ========================= START: Brand agreement token ile Lead bulma ve context hazırlama =========================
    const leadFilters = encodeURIComponent(
      JSON.stringify([["custom_esignature_token", "=", tokenParam]])
    );
    const leadResult = await erpGet(
      `/api/resource/Lead?filters=${leadFilters}&limit_page_length=1`,
      token
    );
    const leads = leadResult?.data || (Array.isArray(leadResult) ? leadResult : []);

    if (leads.length === 0) {
      return NextResponse.json({ error: "Invalid or expired token" }, { status: 404 });
    }

    const leadName = leads[0].name;
    const fullLeadRes = await erpGet(`/api/resource/Lead/${encodeURIComponent(leadName)}`, token);
    const lead = fullLeadRes?.data || fullLeadRes;
    // ========================= START: Brand agreement context için Portal Onboarding Record'u yükle =========================
    const onboardingRecord = await getPortalOnboardingRecordByLead(leadName, token);
    const onboardingSource: any = onboardingRecord || lead;
    // ========================= END: Brand agreement context için Portal Onboarding Record'u yükle =========================

    if (!lead) {
      return NextResponse.json({ error: "Lead not found" }, { status: 404 });
    }

    if (lead.custom_esignature_token_expiry) {
      const expiryDate = new Date(lead.custom_esignature_token_expiry);
      if (expiryDate < new Date()) {
        return NextResponse.json({ error: "Token expired" }, { status: 410 });
      }
    }
    // ========================= END: Brand agreement token ile Lead bulma ve context hazırlama =========================

    // ========================= START: Brand agreement link opened log güncellemesi =========================
    try {
      await erpPost(
        `/api/method/${ERP_BRAND_AGREEMENT_OPENED_METHOD}`,
        { signature_token: tokenParam, lead_name: leadName },
        token
      );
      if (onboardingRecord?.name) {
        await updatePortalBrandAgreementStatusesByRecordName(onboardingRecord.name, token, "Opened");
      }
    } catch (openedError) {
      console.warn("⚠️ Brand agreement opened tracking failed:", openedError);
    }
    // ========================= END: Brand agreement link opened log güncellemesi =========================

    let selectedBrands: any[] = [];
    try {
      // ========================= START: Brand agreement context child table restore mapping =========================
      if (onboardingSource.brands_and_online_platforms && Array.isArray(onboardingSource.brands_and_online_platforms)) {
        const bySupplier = new Map<string, { brandId: string; platforms: string[] }>();
        for (const row of onboardingSource.brands_and_online_platforms) {
          const supplier = (row.supplier || "").trim();
          if (!supplier) continue;
          if (!bySupplier.has(supplier)) {
            bySupplier.set(supplier, { brandId: supplier, platforms: [] });
          }
          const current = bySupplier.get(supplier)!;
          if (row.online_platform1 && !current.platforms.includes(row.online_platform1)) {
            current.platforms.push(row.online_platform1);
          }
        }
        selectedBrands = Array.from(bySupplier.values());
      }
      // ========================= END: Brand agreement context child table restore mapping =========================
    } catch (e) {
      console.error("Error parsing brands_and_online_platforms:", e);
    }

    // ========================= START: Brand agreement context delivery postcode restore mapping =========================
    let deliveryPostcodes: Record<string, any[]> = {};
    try {
      if (onboardingSource.delivery_postcodes && Array.isArray(onboardingSource.delivery_postcodes)) {
        onboardingSource.delivery_postcodes.forEach((row: any) => {
          const key = row.buniness_name || "Business 1";
          if (!deliveryPostcodes[key]) {
            deliveryPostcodes[key] = [];
          }
          deliveryPostcodes[key].push({
            postcode: row.postcode || "",
            km: row.km || "",
            deliveryPrice: row.delivery_price || "",
            minimumOrder: row.minimum_order || "",
          });
        });
      }
    } catch (e) {
      console.error("Error parsing delivery_postcodes:", e);
    }
    // ========================= END: Brand agreement context delivery postcode restore mapping =========================

    // ========================= START: Brand agreement signature child table restore mapping =========================
    let agreementSignatureDetails: any[] = [];
    try {
      const agreementRows =
        BRAND_AGREEMENT_TABLE_FIELD_CANDIDATES
          .map((fieldname) => onboardingSource[fieldname])
          .find((value) => Array.isArray(value)) || [];
      if (Array.isArray(agreementRows)) {
        agreementSignatureDetails = agreementRows.map((row: any) => ({
          supplier: row.supplier || "",
          status: row.status || "Pending",
          signatureDate: row.signature_date || null,
          signerName: row.signer_name || "",
          signerEmail: row.signer_email || "",
          signatureFile: row.signature_file || "",
          signatureData: row.signature_data || "",
        }));
      }
    } catch (e) {
      console.error("Error parsing agreement_signature_details:", e);
    }
    // ========================= END: Brand agreement signature child table restore mapping =========================

    return NextResponse.json({
      success: true,
      lead: {
        name: lead.name,
        email: lead.email_id || "",
        companyName: lead.company_name || lead.lead_name || "",
        selectedBrands,
        deliveryMethod: onboardingSource.delivery_method || "",
        deliveryPostcodes,
        businessRegions: {},
        weeklySchedule: {},
        holidayExceptions: [],
        paymentInfo: {
          // ========================= START: Agreements payment alanları yeni Lead field'larından okunuyor =========================
          accountHolder: onboardingSource.account_holder || "",
          iban: onboardingSource.iban || "",
          bic: onboardingSource.bic || "",
          isVerified: onboardingSource.payment_verified === 1 || onboardingSource.payment_verified === true,
          // ========================= END: Agreements payment alanları yeni Lead field'larından okunuyor =========================
          cardFiles: [],
        },
        brandAgreementSigned: agreementSignatureDetails.some((row: any) => row.status === "Signed"),
        brandSignatureDate: agreementSignatureDetails[0]?.signatureDate || onboardingSource.signature_date || null,
        brandSignature: agreementSignatureDetails[0]?.signatureData || null,
        agreementSignatureDetails,
        onboardingRecordName: onboardingRecord?.name || null,
      },
    });
  } catch (e: any) {
    return NextResponse.json(
      { error: e.message || "Server Error" },
      { status: 500 }
    );
  }
}
