import { erpGet, erpPost, erpPut } from "@/lib/erp";

const PORTAL_ONBOARDING_RECORD_DOCTYPE = "Portal Onboarding Record";
const BRAND_AGREEMENT_TABLE_FIELD_CANDIDATES = [
  "agreement_signature_details",
  "brand_agreement_signature_details",
];

const cleanPayload = (payload: Record<string, any>) => {
  return Object.fromEntries(
    Object.entries(payload).filter(([, value]) => value !== undefined)
  );
};

// ========================= START: Portal Onboarding Record ERP helper'ları =========================
export async function getPortalOnboardingRecordByLead(leadName: string, token: string) {
  if (!leadName) return null;

  const filters = encodeURIComponent(JSON.stringify([["lead", "=", leadName]]));
  const listResult = await erpGet(
    `/api/resource/${encodeURIComponent(PORTAL_ONBOARDING_RECORD_DOCTYPE)}?filters=${filters}&limit_page_length=1`,
    token
  );
  const records = listResult?.data || (Array.isArray(listResult) ? listResult : []);
  if (!records.length) return null;

  const recordName = records[0].name;
  const fullRecordResult = await erpGet(
    `/api/resource/${encodeURIComponent(PORTAL_ONBOARDING_RECORD_DOCTYPE)}/${encodeURIComponent(recordName)}`,
    token
  );

  return fullRecordResult?.data || fullRecordResult || null;
}

export async function getPortalOnboardingRecordByToken(signatureToken: string, token: string) {
  if (!signatureToken) return null;

  const filters = encodeURIComponent(JSON.stringify([["esignature_token", "=", signatureToken]]));
  const listResult = await erpGet(
    `/api/resource/${encodeURIComponent(PORTAL_ONBOARDING_RECORD_DOCTYPE)}?filters=${filters}&limit_page_length=1`,
    token
  );
  const records = listResult?.data || (Array.isArray(listResult) ? listResult : []);
  if (!records.length) return null;

  const recordName = records[0].name;
  const fullRecordResult = await erpGet(
    `/api/resource/${encodeURIComponent(PORTAL_ONBOARDING_RECORD_DOCTYPE)}/${encodeURIComponent(recordName)}`,
    token
  );

  return fullRecordResult?.data || fullRecordResult || null;
}

export async function upsertPortalOnboardingRecord(
  leadName: string,
  token: string,
  payload: Record<string, any>,
  existingRecordName?: string
) {
  if (!leadName) return null;

  const cleanedPayload = cleanPayload(payload);
  let existingRecord = null as any;

  if (existingRecordName) {
    const fullRecordResult = await erpGet(
      `/api/resource/${encodeURIComponent(PORTAL_ONBOARDING_RECORD_DOCTYPE)}/${encodeURIComponent(existingRecordName)}`,
      token
    );
    existingRecord = fullRecordResult?.data || fullRecordResult || null;
  } else {
    existingRecord = await getPortalOnboardingRecordByLead(leadName, token);
  }

  if (existingRecord?.name) {
    if (!Object.keys(cleanedPayload).length) {
      return existingRecord;
    }

    const updateResult = await erpPut(
      `/api/resource/${encodeURIComponent(PORTAL_ONBOARDING_RECORD_DOCTYPE)}/${encodeURIComponent(existingRecord.name)}`,
      cleanedPayload,
      token
    );
    return updateResult?.data || updateResult || existingRecord;
  }

  const createPayload = cleanPayload({
    lead: leadName,
    ...cleanedPayload,
  });

  const createResult = await erpPost(
    `/api/resource/${encodeURIComponent(PORTAL_ONBOARDING_RECORD_DOCTYPE)}`,
    createPayload,
    token
  );

  return createResult?.data || createResult || null;
}

export async function updatePortalBrandAgreementStatusesByRecordName(
  recordName: string,
  token: string,
  status: "Queued" | "Sent" | "Failed" | "Opened" | "Signed"
) {
  if (!recordName) return null;

  const fullRecordResult = await erpGet(
    `/api/resource/${encodeURIComponent(PORTAL_ONBOARDING_RECORD_DOCTYPE)}/${encodeURIComponent(recordName)}`,
    token
  );
  const existingRecord = fullRecordResult?.data || fullRecordResult || null;
  if (!existingRecord) return null;

  const updatePayload: Record<string, any> = {};

  BRAND_AGREEMENT_TABLE_FIELD_CANDIDATES.forEach((fieldname) => {
    const rows = Array.isArray(existingRecord[fieldname]) ? existingRecord[fieldname] : null;
    if (!rows) return;

    updatePayload[fieldname] = rows.map((row: any) => {
      const currentStatus = row.status || "Queued";
      if (currentStatus === "Signed" && status !== "Signed") {
        return row;
      }
      return {
        ...row,
        status,
      };
    });
  });

  if (!Object.keys(updatePayload).length) {
    return existingRecord;
  }

  const updateResult = await erpPut(
    `/api/resource/${encodeURIComponent(PORTAL_ONBOARDING_RECORD_DOCTYPE)}/${encodeURIComponent(recordName)}`,
    updatePayload,
    token
  );

  return updateResult?.data || updateResult || existingRecord;
}
// ========================= END: Portal Onboarding Record ERP helper'ları =========================
