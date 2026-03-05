import { NextRequest, NextResponse } from "next/server";
import { erpGet, erpPost, erpPut, erpUploadFile } from "@/lib/erp";
import { getPortalOnboardingRecordByLead, upsertPortalOnboardingRecord } from "@/lib/portal-onboarding-record";

export const dynamic = 'force-dynamic';
const BRAND_AGREEMENT_TABLE_FIELD_CANDIDATES = [
    "agreement_signature_details",
    "brand_agreement_signature_details",
];
const PORTAL_SERVICES_DOCTYPE = "Portal Services";

const AGREEMENT_DOCTYPE = "Agreement";
const AGREEMENT_PLATFORMS_DOCTYPE = "Agreement Platforms";
const AGREEMENT_PLATFORM_NAME_MAP: Record<string, string> = {
    "lieferando": "Lieferando",
    "wolt": "Wolt",
    "wolt+": "Wolt +",
    "uber-eats": "Uber Eats",
    "ubereats": "Uber Eats",
    "uber eats": "Uber Eats",
    "uber-eats1": "Uber Eats1",
    "ubereats1": "Uber Eats1",
    "shop-in-shop": "",
    "in-shop": "",
};

// ========================= START: Agreement helper'ları =========================
function formatAgreementDate(value: Date) {
    return value.toISOString().slice(0, 10);
}

function addYears(date: Date, years: number) {
    const next = new Date(date);
    next.setFullYear(next.getFullYear() + years);
    return next;
}

function roundAgreementRate(value: number) {
    return Math.round((value + Number.EPSILON) * 100) / 100;
}

function normalizeAgreementPlatformName(platformId: string) {
    const normalized = AGREEMENT_PLATFORM_NAME_MAP[String(platformId || "").trim().toLowerCase()];
    return typeof normalized === "string" ? normalized : String(platformId || "").trim();
}

async function createAgreements(params: {
    customer: string;
    brandSelections: Array<{ brandId?: string; brandName?: string; platforms?: string[] }>;
    token: string;
}) {
    const { customer, brandSelections, token } = params;
    if (!customer || !Array.isArray(brandSelections) || brandSelections.length === 0) return [];

    const validFrom = formatAgreementDate(new Date());
    const validTo = formatAgreementDate(addYears(new Date(), 3));
    const createdAgreements: Array<{ supplier: string; agreement: string }> = [];

    for (const selection of brandSelections) {
        const supplier = String(selection.brandId || selection.brandName || "").trim();
        if (!supplier) continue;

        let agreementItems: any[] = [];
        try {
            const supplierItemsResult = await erpGet(
                `/api/method/culinary_order_management.culinary_order_management.agreement.get_supplier_items_with_standard_prices?supplier=${encodeURIComponent(supplier)}`,
                token
            );
            const supplierItems = supplierItemsResult?.message || supplierItemsResult?.data || [];
            agreementItems = Array.isArray(supplierItems)
                ? supplierItems.map((item: any) => {
                    const standardSellingRate = Number(item.standard_selling_rate || 0);
                    const discountedAgreementRate = roundAgreementRate(standardSellingRate * 0.8);

                    return {
                        item_code: item.item_code,
                        item_name: item.item_name,
                        item_group: item.item_group,
                        kitchen_item: item.kitchen_item ? 1 : 0,
                        uom: item.uom,
                        standard_selling_rate: standardSellingRate,
                        price_list_rate: discountedAgreementRate,
                        currency: item.currency || "EUR",
                        current_agreement_discount: 20,
                    };
                })
                : [];
        } catch (supplierItemsError) {
            console.error(`⚠️ Failed to load Agreement items for supplier ${supplier}:`, supplierItemsError);
        }

        const agreementPayload: Record<string, any> = {
            customer,
            supplier,
            valid_from: validFrom,
            valid_to: validTo,
            status: "Not Started",
            discount_rate: 20,
            agreement_items: agreementItems,
        };

        const createdAgreement = await erpPost(
            `/api/resource/${encodeURIComponent(AGREEMENT_DOCTYPE)}`,
            { doctype: AGREEMENT_DOCTYPE, ...agreementPayload },
            token
        );
        const agreementName = createdAgreement?.data?.name || createdAgreement?.name || createdAgreement?.message?.name || "";

        if (!agreementName) continue;
        createdAgreements.push({ supplier, agreement: agreementName });

        const platformIds = Array.isArray(selection.platforms) ? selection.platforms : [];
        for (const platformId of platformIds) {
            const platformName = normalizeAgreementPlatformName(platformId);
            if (!platformName) continue;

            const platformPayload: Record<string, any> = {
                agreement: agreementName,
                platform_name: platformName,
                customer,
                supplier,
                onboarding_status: "In Onboarding",
            };

            await erpPost(
                `/api/resource/${encodeURIComponent(AGREEMENT_PLATFORMS_DOCTYPE)}`,
                { doctype: AGREEMENT_PLATFORMS_DOCTYPE, ...platformPayload },
                token
            );
        }
    }

    return createdAgreements;
}
// ========================= END: Agreement helper'ları =========================

// Country isimlerini ERPNext Country doc name'ine normalize et (Link field için İngilizce isim gerekli)
const normalizeCountry = (country: string | undefined | null): string | undefined => {
    if (!country) return country ?? undefined;

    const map: Record<string, string> = {
        // Türkçe
        "Türkiye": "Turkey",
        "Turkiye": "Turkey",
        "Republic of Turkey": "Turkey",
        "Almanya": "Germany",  // ÖNEMLİ: Türkçe "Almanya" -> İngilizce "Germany"
        // Almanca
        "Deutschland": "Germany",
        "Federal Republic of Germany": "Germany",
        "Bundesrepublik Deutschland": "Germany",
        // İngilizce (zaten doğru)
        "Germany": "Germany",
        // ABD
        "United States of America": "United States",
        "USA": "United States",
        "ABD": "United States",
        "Amerika": "United States",
        // İspanya
        "İspanya": "Spain",
        "Ispanya": "Spain",
        "Spain": "Spain",
        "España": "Spain",
        "Espana": "Spain",
        // Diğer yaygın ülkeler
        "Fransa": "France",
        "France": "France",
        "İtalya": "Italy",
        "Italya": "Italy",
        "Italy": "Italy",
        "Hollanda": "Netherlands",
        "Netherlands": "Netherlands",
        "Avusturya": "Austria",
        "Austria": "Austria",
        "İsviçre": "Switzerland",
        "Isvicre": "Switzerland",
        "Switzerland": "Switzerland",
        "Belçika": "Belgium",
        "Belcika": "Belgium",
        "Belgium": "Belgium",
    };

    return map[country] || country;
};

// ========================= START: Portal Services helper'ları =========================
async function getConfiguredPortalServiceDoctypes(token: string): Promise<string[]> {
    try {
        const listFields = encodeURIComponent(JSON.stringify(["name"]));
        const listResult = await erpGet(
            `/api/resource/${encodeURIComponent(PORTAL_SERVICES_DOCTYPE)}?fields=${listFields}&limit_page_length=1`,
            token
        );
        const docs = listResult?.data || (Array.isArray(listResult) ? listResult : []);
        if (!Array.isArray(docs) || docs.length === 0) return [];

        const docName = docs[0].name;
        const detailResult = await erpGet(
            `/api/resource/${encodeURIComponent(PORTAL_SERVICES_DOCTYPE)}/${encodeURIComponent(docName)}`,
            token
        );
        const detail = detailResult?.data || detailResult || {};
        const rows = Array.isArray(detail.portal_services_doctype) ? detail.portal_services_doctype : [];

        return rows
            .filter((row: any) => (row.is_active === 1 || row.is_active === true) && row.service)
            .map((row: any) => String(row.service).trim())
            .filter(Boolean);
    } catch (error) {
        console.error("⚠️ Failed to load configured Portal Services doctypes:", error);
        return [];
    }
}

async function getDoctypeFieldnames(doctypeName: string, token: string): Promise<Set<string>> {
    const meta = await erpGet(`/api/resource/DocType/${encodeURIComponent(doctypeName)}`, token);
    const doc = meta?.data || meta || {};
    const fields = Array.isArray(doc.fields) ? doc.fields : [];
    return new Set(fields.map((field: any) => field.fieldname).filter(Boolean));
}

async function upsertSelectedServiceDoctypeRecords(params: {
    selectedServices: string[];
    leadName: string;
    customer?: string;
    email: string;
    fullName: string;
    phoneNumber: string;
    token: string;
}) {
    const { selectedServices, leadName, customer, email, fullName, phoneNumber, token } = params;
    if (!selectedServices.length || !leadName) return [];

    const configuredDoctypes = await getConfiguredPortalServiceDoctypes(token);
    const allowedDoctypes = new Set(configuredDoctypes);
    const syncedServices: Array<{
        service_doctype: string;
        service_record: string;
        status: string;
    }> = [];

    for (const serviceDoctype of selectedServices) {
        if (!allowedDoctypes.has(serviceDoctype)) continue;

        try {
            const fieldnames = await getDoctypeFieldnames(serviceDoctype, token);
            const payload: Record<string, any> = {};
            if (fieldnames.has("lead")) payload.lead = leadName;
            if (fieldnames.has("customer") && customer) payload.customer = customer;
            if (fieldnames.has("full_name")) payload.full_name = fullName;
            if (fieldnames.has("email")) payload.email = email;
            if (fieldnames.has("phone_number")) payload.phone_number = phoneNumber;
            if (fieldnames.has("is_active")) payload.is_active = 1;

            if (!Object.keys(payload).length) continue;

            let existingRecordName = "";
            if (fieldnames.has("lead")) {
                const filters = encodeURIComponent(JSON.stringify([["lead", "=", leadName]]));
                const existingResult = await erpGet(
                    `/api/resource/${encodeURIComponent(serviceDoctype)}?filters=${filters}&limit_page_length=1`,
                    token
                );
                const existingDocs = existingResult?.data || (Array.isArray(existingResult) ? existingResult : []);
                existingRecordName = existingDocs[0]?.name || "";
            } else if (fieldnames.has("email")) {
                const filters = encodeURIComponent(JSON.stringify([["email", "=", email]]));
                const existingResult = await erpGet(
                    `/api/resource/${encodeURIComponent(serviceDoctype)}?filters=${filters}&limit_page_length=1`,
                    token
                );
                const existingDocs = existingResult?.data || (Array.isArray(existingResult) ? existingResult : []);
                existingRecordName = existingDocs[0]?.name || "";
            }

            if (existingRecordName) {
                await erpPut(`/api/resource/${encodeURIComponent(serviceDoctype)}/${encodeURIComponent(existingRecordName)}`, payload, token);
            } else {
                const createResult = await erpPost(`/api/resource/${encodeURIComponent(serviceDoctype)}`, { doctype: serviceDoctype, ...payload }, token);
                existingRecordName =
                    createResult?.data?.name ||
                    createResult?.name ||
                    createResult?.message?.name ||
                    existingRecordName;
            }

            syncedServices.push({
                service_doctype: serviceDoctype,
                service_record: existingRecordName,
                status: "Requested",
            });
        } catch (error) {
            console.error(`⚠️ Failed to sync selected service doctype record for ${serviceDoctype}:`, error);
        }
    }

    return syncedServices;
}
// ========================= END: Portal Services helper'ları =========================

export async function POST(req: NextRequest) {
    try {
        const contentType = req.headers.get("content-type") || "";
        let email: string = "";
        let companyInfo: any = null;
        let businesses: any = null;
        let paymentInfo: any = null;
        let documents: any = null;
        let services: any = null;
        let brandData: any = null;
        let uploadedFiles: Record<string, File[]> = {};

        // 1. VERİ AYRIŞTIRMA
        if (contentType.includes("multipart/form-data")) {
            const formData = await req.formData();
            email = formData.get("email") as string || "";
            const parse = (k: string) => { try { return JSON.parse(formData.get(k) as string); } catch { return null; } };

            companyInfo = parse("companyInfo");
            businesses = parse("businesses");
            paymentInfo = parse("paymentInfo");
            documents = parse("documents");
            services = parse("services");
            brandData = parse("brandData");

            for (const [key, value] of Array.from(formData.entries())) {
                // if (value instanceof File && key.startsWith("document_")) {
                const isFileLike = typeof value === "object" && value !== null && "name" in value && "arrayBuffer" in value;
                if (isFileLike && key.startsWith("document_")) {
                    const match = key.match(/^document_(.+)_(\d+)$/);
                    if (match) {
                        const id = match[1];
                        if (!uploadedFiles[id]) uploadedFiles[id] = [];
                        uploadedFiles[id].push(value as File);
                    }
                }
            }
        } else {
            const body = await req.json();
            email = body.email;
            companyInfo = body.companyInfo;
            businesses = body.businesses;
            paymentInfo = body.paymentInfo;
            documents = body.documents;
            services = body.services;
            brandData = body.brandData;
        }

        if (!email) return NextResponse.json({ error: "Email required" }, { status: 400 });
        const token = process.env.ERP_API_TOKEN;
        if (!token) return NextResponse.json({ error: "Token missing" }, { status: 500 });

        const PHONE_MAX_LENGTH = 20;
        const validatePhone = (value: string | undefined | null) => value && String(value).length > PHONE_MAX_LENGTH;
        if (Array.isArray(businesses)) {
            for (const b of businesses) {
                if (validatePhone(b?.ownerTelephone)) {
                    return NextResponse.json({ error: "Telefon numarası (sahip) en fazla 20 karakter olabilir." }, { status: 400 });
                }
                if (validatePhone(b?.contactTelephone)) {
                    return NextResponse.json({ error: "Telefon numarası (iletişim) en fazla 20 karakter olabilir." }, { status: 400 });
                }
            }
        }

        // 2. LEAD BULMA (Tam veri ile)
        let existingLead: any = null;
        let existingOnboardingRecord: any = null;
        try {
            const filters = encodeURIComponent(JSON.stringify([["email_id", "=", email]]));
            const res = await erpGet(`/api/resource/Lead?filters=${filters}&limit_page_length=1`, token);
            const data = res?.data || (Array.isArray(res) ? res : []);
            if (data.length > 0) {
                // Lead'in tam verisini al
                const leadName = data[0].name;
                const fullLeadRes = await erpGet(`/api/resource/Lead/${encodeURIComponent(leadName)}`, token);
                existingLead = fullLeadRes?.data || fullLeadRes || data[0];
                // ========================= START: Mevcut Portal Onboarding Record verisini yükle =========================
                existingOnboardingRecord = await getPortalOnboardingRecordByLead(leadName, token);
                // ========================= END: Mevcut Portal Onboarding Record verisini yükle =========================
            }
        } catch (e) {
            // Error finding Lead
        }

        // 3. PAYLOAD HAZIRLAMA
        const trimmedCompanyName = (companyInfo?.companyName || "").trim();
        const leadPayload: any = {
            email_id: email,
        };
        // ========================= START: Portal Onboarding Record payload hazırlığı =========================
        const onboardingPayload: any = {};
        // ========================= END: Portal Onboarding Record payload hazırlığı =========================

        // Company name koruması - HER ZAMAN mevcut değeri koru, yeni değer varsa güncelle
        if (trimmedCompanyName) {
            leadPayload.company_name = trimmedCompanyName;
            leadPayload.lead_name = trimmedCompanyName;
        } else if (existingLead?.company_name && existingLead.company_name.trim()) {
            leadPayload.company_name = existingLead.company_name;
            leadPayload.lead_name = existingLead.company_name;
        } else if (existingLead?.lead_name && existingLead.lead_name.trim() && existingLead.lead_name !== email) {
            leadPayload.company_name = existingLead.lead_name;
            leadPayload.lead_name = existingLead.lead_name;
        }

        if (!existingLead) {
            leadPayload.status = "Open";
            // leadPayload.source = "Website";
            // Local/ERP bağımlı Source link hatalarını önlemek için source alanını göndermiyoruz
            // (ERP'de gerçekten "Website" Source kaydı varsa tekrar açılabilir)
            // leadPayload.source = "Website";
        }

        // --- ALAN İSİMLERİ GÜNCELLENDİ ---
        if (companyInfo) {

            if (companyInfo.companyName) {
                const cleanedCompanyName = companyInfo.companyName.trim();
                if (cleanedCompanyName) {
                    leadPayload.company_name = cleanedCompanyName;
                    leadPayload.lead_name = cleanedCompanyName; // Lead name de company name olsun
                }
            }

            // YENİ ALAN İSİMLERİ BURADA:
            if (companyInfo.vatIdentificationNumber) {
                leadPayload.custom_vat_number = companyInfo.vatIdentificationNumber;
            }

            if (companyInfo.taxIdNumber) {
                const taxIdValue = companyInfo.taxIdNumber.trim();
                if (taxIdValue) {
                    leadPayload.custom_tax_id = taxIdValue;
                    leadPayload.tax_id = taxIdValue;
                }
            }

            if (companyInfo.restaurantCount) {
                leadPayload.custom_restaurant_count = parseInt(companyInfo.restaurantCount) || 1;
            }

            // Adres Bilgileri
            if (companyInfo.street) {
                leadPayload.address_line1 = companyInfo.street.trim();
            }

            if (companyInfo.zipCode) {
                leadPayload.pincode = companyInfo.zipCode.trim();
            }

            if (companyInfo.city) {
                leadPayload.city = companyInfo.city.trim();
            }

            if (companyInfo.federalState) {
                leadPayload.state = companyInfo.federalState.trim();
            }

            if (companyInfo.country) {
                const normalizedCountry = normalizeCountry(companyInfo.country.trim());
                leadPayload.country = normalizedCountry;
            }
        }

        if (businesses) {
            leadPayload.custom_businesses = JSON.stringify(businesses);
        }

        // PAYMENT ALANLARI (Listede olduğu gibi korundu)
        if (paymentInfo) {
            // ========================= START: Portal payment alanları yeni Lead field'larına bağlandı =========================
            // if (paymentInfo.iban) leadPayload.custom_iban = paymentInfo.iban;
            // if (paymentInfo.accountHolder) leadPayload.custom_account_holder = paymentInfo.accountHolder;
            // if (paymentInfo.bic) leadPayload.custom_bic = paymentInfo.bic;
            if (paymentInfo.iban) leadPayload.custom_portal_iban = paymentInfo.iban;
            if (paymentInfo.accountHolder) leadPayload.custom_portal_account_holder = paymentInfo.accountHolder;
            if (paymentInfo.bic) leadPayload.custom_portal_bic = paymentInfo.bic;
            if (paymentInfo.isVerified !== undefined) {
                leadPayload.custom_portal_payment_verified = paymentInfo.isVerified ? 1 : 0;
            }
            // ========================= END: Portal payment alanları yeni Lead field'larına bağlandı =========================
            // ========================= START: Portal Onboarding Record payment mapping =========================
            if (paymentInfo.iban) onboardingPayload.iban = paymentInfo.iban;
            if (paymentInfo.accountHolder) onboardingPayload.account_holder = paymentInfo.accountHolder;
            if (paymentInfo.bic) onboardingPayload.bic = paymentInfo.bic;
            if (paymentInfo.isVerified !== undefined) {
                onboardingPayload.payment_verified = paymentInfo.isVerified ? 1 : 0;
            }
            // ========================= END: Portal Onboarding Record payment mapping =========================
        }

        // BRAND ALANLARI
        if (brandData) {
            // selected_brands: Tüm brand seçimleri JSON olarak
            if (brandData.selections && Array.isArray(brandData.selections)) {
                leadPayload.selected_brands = JSON.stringify(brandData.selections);

                // brands_summary: Marka isimlerini virgülle ayır
                const brandNames = brandData.selections.map((s: any) => s.brandName || s.brandId || "").filter(Boolean);
                leadPayload.brands_summary = brandNames.join(", ");
            }

            // brand_agreement_signed: İmza atıldı mı?
            if (brandData.agreementSigned !== undefined) {
                leadPayload.brand_agreement_signed = brandData.agreementSigned ? 1 : 0;
            }

            // brand_signature_date: İmza tarihi
            if (brandData.signatureDate) {
                leadPayload.brand_signature_date = brandData.signatureDate;
            }

            // brand_signature: İmza dosyası (base64 veya URL)
            if (brandData.signatureData) {
                leadPayload.brand_signature = brandData.signatureData;
            }

            // Delivery method, weekly schedule, holiday exceptions
            if (brandData.deliveryMethod) {
                leadPayload.selected_brands = JSON.stringify({
                    selections: brandData.selections || [],
                    deliveryMethod: brandData.deliveryMethod,
                    businessRegions: brandData.businessRegions || {},
                    weeklySchedule: brandData.weeklySchedule || {},
                    holidayExceptions: brandData.holidayExceptions || []
                });
            }
        }

        // SERVİSLER
        let selectedServicesJson = "";
        let selectedServiceNamesText = "";
        if (services && Array.isArray(services) && services.length > 0) {
            // ========================= START: Portal Services child table kaynağına göre servis isimleri doğrudan kullanılıyor =========================
            const serviceNamesList: string[] = services.map((service: string) => String(service).trim()).filter(Boolean);
            // ========================= END: Portal Services child table kaynağına göre servis isimleri doğrudan kullanılıyor =========================

            // Services için belirtilen alan adları:
            // custom_selected_services: JSON array olarak servis ID'lerini tutar (Text field)
            // custom_selected_services_name: Virgülle ayrılmış servis isimleri (Small Text, Read Only, tekil!)
            selectedServicesJson = JSON.stringify(services);
            selectedServiceNamesText = serviceNamesList.join(", ");

            // Lead payload'a ekle
            leadPayload.custom_selected_services = selectedServicesJson;
            leadPayload.custom_selected_services_name = selectedServiceNamesText;

            // Child table için (optional - hata verebilir)
            leadPayload.services = services.map((id: string, idx: number) => ({
                service: id,
                service_name: serviceNamesList[idx] || id,
                terms_accepted: 1
            }));
        }

        // DOCUMENTS VE REGISTRATION STATUS
        let companyTypeNameForLead = "";
        let documentDataJson = "";
        if (documents) {
            if (documents.typeOfCompany) {
                leadPayload.custom_company_type = documents.typeOfCompany;
                // ========================= START: Portal Onboarding Record company type mapping =========================
                onboardingPayload.company_type = documents.typeOfCompany;
                // ========================= END: Portal Onboarding Record company type mapping =========================
                if (documents.typeOfCompanyName) {
                    companyTypeNameForLead = documents.typeOfCompanyName;
                    leadPayload.custom_company_type_name = documents.typeOfCompanyName;
                }
            }

            if (documents.documentData) {
                documentDataJson = JSON.stringify(documents.documentData);
                leadPayload.custom_document_data = documentDataJson;
                // ========================= START: Portal Onboarding Record document mapping =========================
                onboardingPayload.document_data = documentDataJson;
                // ========================= END: Portal Onboarding Record document mapping =========================
            }

            // ÖNEMLI: isCompleted === true ise MUTLAKA "Completed" olarak set et
            if (documents.isCompleted === true) {
                leadPayload.custom_registration_status = "Completed";
                onboardingPayload.registration_status = "Completed";
            } else if (documents.typeOfCompany || documents.documentData) {
                leadPayload.custom_registration_status = "In Progress";
                onboardingPayload.registration_status = "In Progress";
            }
        }

        // BRAND DATA - Brand seçimlerini kaydet
        if (brandData) {
            // ========================= START: Brand-selection child table + portal brand field mapping =========================
            // if (brandData.selections) {
            //     leadPayload.custom_selected_brands2 = JSON.stringify(brandData.selections);
            // }
            if (brandData.selections && Array.isArray(brandData.selections)) {
                leadPayload.custom_brands_and_online_platforms = brandData.selections.flatMap((selection: any) => {
                    const platformIds = Array.isArray(selection.platforms) ? selection.platforms : [];
                    if (platformIds.length === 0) {
                        return [{
                            supplier: selection.brandId || selection.brandName || "",
                            online_platform1: "",
                            online_platform_name1: "",
                            online_platform_active1: 0
                        }];
                    }
                    return platformIds.map((platformId: string) => ({
                        supplier: selection.brandId || selection.brandName || "",
                        online_platform1: platformId,
                        online_platform_name1: platformId,
                        online_platform_active1: 1
                    }));
                });
                // ========================= START: Portal Onboarding Record brand child table mapping =========================
                onboardingPayload.brands_and_online_platforms = leadPayload.custom_brands_and_online_platforms;
                // ========================= END: Portal Onboarding Record brand child table mapping =========================
            }

            // if (brandData.deliveryMethod) {
            //     leadPayload.custom_delivery_method = brandData.deliveryMethod;
            // }
            if (brandData.deliveryMethod) {
                leadPayload.custom_delivery_method_portal = brandData.deliveryMethod;
                onboardingPayload.delivery_method = brandData.deliveryMethod;
            }

            // ========================= START: Delivery postcode satırları Lead child table'ına bağlandı =========================
            if (brandData.postcodeSettings && typeof brandData.postcodeSettings === "object") {
                const deliveryBusinesses = Array.isArray(brandData.deliveryBusinesses)
                    ? brandData.deliveryBusinesses
                    : [];
                const postcodeRows = Object.entries(brandData.postcodeSettings).flatMap(([businessIndex, rows]: [string, any]) => {
                    const rowList = Array.isArray(rows) ? rows : [];
                    const business = deliveryBusinesses[Number(businessIndex)] || {};
                    return rowList.map((row: any) => ({
                        buniness_name: business.businessName || `Business ${Number(businessIndex) + 1}`,
                        postcode: row.postcode || "",
                        km: row.km || "",
                        delivery_price: row.deliveryPrice || "",
                        minimum_order: row.minimumOrder || "",
                    }));
                });
                leadPayload.custom_delivery_postcodes = postcodeRows;
                onboardingPayload.delivery_postcodes = postcodeRows;
            }
            // ========================= END: Delivery postcode satırları Lead child table'ına bağlandı =========================

            // İş bölgeleri / schedule / holiday JSON alanları kullanıcı tarafından silindi, artık kaydetmiyoruz.

            // if (brandData.agreementSigned) {
            //     leadPayload.custom_brand_agreement_signed = 1;
            // }
            // ========================= START: Brand agreement summary alanları devreden çıkarıldı =========================
            // if (brandData.agreementSigned !== undefined) {
            //     leadPayload.custom_portal_agreement_signed = brandData.agreementSigned ? 1 : 0;
            //     onboardingPayload.agreement_signed = brandData.agreementSigned ? 1 : 0;
            // }
            // ========================= END: Brand agreement summary alanları devreden çıkarıldı =========================
            // if (brandData.signatureDate) {
            //     leadPayload.custom_brand_signature_date = brandData.signatureDate;
            // }
            if (brandData.signatureDate) {
                leadPayload.custom_portal_signature_date = brandData.signatureDate;
                onboardingPayload.signature_date = brandData.signatureDate;
            }
            // if (brandData.signatureData) {
            //     leadPayload.custom_brand_signature = brandData.signatureData.substring(0, 65000);
            // }
            // ========================= START: Brand signature summary alanı devreden çıkarıldı =========================
            // if (brandData.signatureData) {
            //     leadPayload.custom_portal_signature_data = brandData.signatureData.substring(0, 65000);
            //     onboardingPayload.signature_data = brandData.signatureData.substring(0, 65000);
            // }
            // ========================= END: Brand signature summary alanı devreden çıkarıldı =========================
            // ========================= START: Brand agreement imzaları Portal Onboarding Record child table'ına bağlandı =========================
            if (brandData.selections && Array.isArray(brandData.selections) && brandData.selections.length > 0) {
                const agreementRows = brandData.selections.map((selection: any) => ({
                    supplier: selection.brandId || selection.brandName || "",
                    status: brandData.agreementSigned ? "Signed" : "Queued",
                    signature_date: brandData.signatureDate || undefined,
                    signer_name: (existingLead?.company_name || existingLead?.lead_name || "").trim() || undefined,
                    signer_email: email || undefined,
                    signature_file: undefined,
                    signature_data: brandData.signatureData
                        ? String(brandData.signatureData).substring(0, 65000)
                        : undefined,
                }));
                BRAND_AGREEMENT_TABLE_FIELD_CANDIDATES.forEach((fieldname) => {
                    onboardingPayload[fieldname] = agreementRows;
                });
            }
            // ========================= END: Brand agreement imzaları Portal Onboarding Record child table'ına bağlandı =========================
            // ========================= END: Brand-selection child table + portal brand field mapping =========================
        }

        // companyInfo ve businesses debug logları

        // KAYDETME İŞLEMİ
        let leadResult;
        const save = async (data: any) => {
            if (existingLead?.name) return await erpPut(`/api/resource/Lead/${encodeURIComponent(existingLead.name)}`, data, token);
            return await erpPost("/api/resource/Lead", data, token);
        };

        try {
            leadResult = await save(leadPayload);
        } catch (e: any) {
            if (leadPayload.services) {
                delete leadPayload.services;
                leadResult = await save(leadPayload);
            } else {
                throw e;
            }
        }

        // ERPNext bazı durumlarda HTTP 200 ile exception objesi döndürebiliyor; bunu başarı sayma
        const leadError = leadResult?.exception || leadResult?.exc_type || leadResult?.error;
        if (leadError) {
            let serverMessage = "";
            try {
                if (leadResult?._server_messages) {
                    const msgs = JSON.parse(leadResult._server_messages);
                    const msgObj = JSON.parse(msgs[0]);
                    serverMessage = msgObj?.message || "";
                }
            } catch (_) {
                // parse edilemezse ham hata mesajıyla devam et
            }
            throw new Error(serverMessage || leadResult?.exception || leadResult?.error || "Lead create/update failed");
        }

        // ADRES VE CONTACT OLUŞTURMA
        const leadName = existingLead?.name || leadResult?.data?.name || leadResult?.name || leadResult?.message?.name || "";
        const BASE_URL = process.env.NEXT_PUBLIC_ERP_BASE_URL;
        // ========================= START: Lead sonrası Portal Onboarding Record upsert =========================
        try {
            await upsertPortalOnboardingRecord(leadName, token, {
                customer: existingLead?.customer || leadResult?.data?.customer || undefined,
                ...onboardingPayload,
            });
        } catch (onboardingUpsertError) {
            console.error("⚠️ Portal Onboarding Record upsert failed:", onboardingUpsertError);
        }
        // ========================= END: Lead sonrası Portal Onboarding Record upsert =========================
        // ========================= START: Seçilen servislerin ilgili doctype kayıtlarını oluştur/güncelle =========================
        try {
            if (services && Array.isArray(services) && services.length > 0) {
                const fullName =
                    (existingLead?.lead_name || leadPayload.lead_name || leadPayload.company_name || "").trim() ||
                    (existingLead?.company_name || "").trim();
                const firstBusiness = Array.isArray(businesses) && businesses.length > 0 ? businesses[0] : null;
                const phoneNumber =
                    (firstBusiness?.ownerTelephone || firstBusiness?.contactTelephone || companyInfo?.phone || "").trim();

                const syncedServiceRows = await upsertSelectedServiceDoctypeRecords({
                    selectedServices: services.map((service: string) => String(service).trim()).filter(Boolean),
                    leadName,
                    customer: existingLead?.customer || leadResult?.data?.customer || undefined,
                    email,
                    fullName,
                    phoneNumber,
                    token,
                });

                // ========================= START: Portal Onboarding Record portal_services child table mapping =========================
                if (Array.isArray(syncedServiceRows) && syncedServiceRows.length > 0) {
                    await upsertPortalOnboardingRecord(
                        leadName,
                        token,
                        { portal_services: syncedServiceRows },
                        existingOnboardingRecord?.name
                    );
                }
                // ========================= END: Portal Onboarding Record portal_services child table mapping =========================
            } else if (Array.isArray(services)) {
                // ========================= START: Portal Onboarding Record portal_services child table temizleme =========================
                await upsertPortalOnboardingRecord(
                    leadName,
                    token,
                    { portal_services: [] },
                    existingOnboardingRecord?.name
                );
                // ========================= END: Portal Onboarding Record portal_services child table temizleme =========================
            }
        } catch (serviceSyncError) {
            console.error("⚠️ Selected service doctype sync failed:", serviceSyncError);
        }
        // ========================= END: Seçilen servislerin ilgili doctype kayıtlarını oluştur/güncelle =========================

        // ========================= START: Customer varsa brand seçiminden Agreement oluştur =========================
        try {
            const portalCustomer =
                (existingOnboardingRecord?.customer || leadResult?.data?.customer || existingLead?.customer || "").trim();
            if (portalCustomer && brandData?.selections && Array.isArray(brandData.selections) && brandData.selections.length > 0) {
                await createAgreements({
                    customer: portalCustomer,
                    brandSelections: brandData.selections,
                    token,
                });
            }
        } catch (portalAgreementError) {
            console.error("⚠️ Agreement sync failed:", portalAgreementError);
        }
        // ========================= END: Customer varsa brand seçiminden Agreement oluştur =========================

        // 1. Ana Company Address'i Address DocType olarak oluştur ve Lead'e bağla
        let mainCompanyAddressName = "";
        if (companyInfo) {
            try {
                const addressLine1 = (companyInfo.street && companyInfo.street.trim()) || "";
                if (addressLine1) {
                    const mainAddressPayload: any = {
                        address_title: companyInfo.companyName || "Main Company Address",
                        address_type: "Billing", // Ana şirket için Billing
                        address_line1: addressLine1,
                        city: companyInfo.city || "",
                        state: companyInfo.federalState || "",
                        pincode: companyInfo.zipCode || "",
                        country: normalizeCountry(companyInfo.country) || "Germany",
                        links: [
                            {
                                link_doctype: "Lead",
                                link_name: leadName,
                                link_title: companyInfo.companyName || leadName
                            }
                        ]
                    };

                    // Email ve telefon varsa ekle
                    if (companyInfo.email) {
                        mainAddressPayload.email_id = companyInfo.email;
                    }
                    if (companyInfo.phone) {
                        mainAddressPayload.phone = companyInfo.phone;
                    }

                    const mainAddressResult = await erpPost("/api/resource/Address", mainAddressPayload, token);

                    // ERPNext hata kontrolü
                    if (mainAddressResult?.exc_type || mainAddressResult?.exception || mainAddressResult?.error) {
                        console.error("❌ Address creation failed!");
                        console.error("  - Error type:", mainAddressResult?.exc_type);
                        console.error("  - Exception:", mainAddressResult?.exception);
                        console.error("  - Error:", mainAddressResult?.error);
                        if (mainAddressResult?._server_messages) {
                            try {
                                const msgs = JSON.parse(mainAddressResult._server_messages);
                                const msgObj = JSON.parse(msgs[0]);
                                console.error("  - Server message:", msgObj.message);
                            } catch { }
                        }
                        throw new Error(`Address creation failed: ${mainAddressResult?.exception || mainAddressResult?.error || "Unknown error"}`);
                    }

                    mainCompanyAddressName = mainAddressResult?.data?.name || mainAddressResult?.name || mainAddressResult?.message?.name || "";

                    if (!mainCompanyAddressName) {
                        console.error("❌ Address name is empty! Response structure:", Object.keys(mainAddressResult || {}));
                        console.error("  - Full response:", JSON.stringify(mainAddressResult, null, 2));
                    }
                } else {
                }
            } catch (e: any) {
                console.error("❌ Error creating main company address:", e);
                console.error("Error details:", e?.response?.data || e?.message);
                console.error("Full error:", JSON.stringify(e, null, 2));
            }
        } else {
        }

        // 2. Business Address'leri ve Contact'ları Oluştur
        if (businesses && Array.isArray(businesses) && businesses.length > 0) {

            for (let i = 0; i < businesses.length; i++) {
                const business = businesses[i];
                let businessAddressName = "";

                // Business Address oluştur
                try {
                    const addressLine1 = (business.street && business.street.trim()) || "";
                    if (!addressLine1) {
                        console.error(`❌ Business ${i + 1} address_line1 (street and house number) is empty. Address will not be created.`);
                        continue;
                    }
                    const businessAddressPayload: any = {
                        address_title: business.businessName || `Business ${i + 1}`,
                        address_type: "Shop",
                        address_line1: addressLine1,
                        city: business.city || "",
                        state: business.federalState || "",
                        pincode: business.postalCode || "",
                        country: normalizeCountry(business.country || companyInfo?.country) || "Germany", // Fallback to main company country
                        links: [
                            {
                                link_doctype: "Lead",
                                link_name: leadName,
                                link_title: companyInfo?.companyName || leadName
                            }
                        ]
                    };

                    const businessAddressResult = await erpPost("/api/resource/Address", businessAddressPayload, token);

                    // ERPNext hata kontrolü
                    if (businessAddressResult?.exc_type || businessAddressResult?.exception || businessAddressResult?.error) {
                        console.error(`❌ Business ${i + 1} address creation failed!`);
                        console.error("  - Error type:", businessAddressResult?.exc_type);
                        console.error("  - Exception:", businessAddressResult?.exception);
                        console.error("  - Error:", businessAddressResult?.error);
                        if (businessAddressResult?._server_messages) {
                            try {
                                const msgs = JSON.parse(businessAddressResult._server_messages);
                                const msgObj = JSON.parse(msgs[0]);
                                console.error("  - Server message:", msgObj.message);
                            } catch { }
                        }
                        throw new Error(`Business ${i + 1} address creation failed: ${businessAddressResult?.exception || businessAddressResult?.error || "Unknown error"}`);
                    }

                    businessAddressName = businessAddressResult?.data?.name || businessAddressResult?.name || businessAddressResult?.message?.name || "";

                    if (!businessAddressName) {
                        console.error(`❌ Business ${i + 1} address name is empty! Response structure:`, Object.keys(businessAddressResult || {}));
                        console.error("  - Full response:", JSON.stringify(businessAddressResult, null, 2));
                    }
                } catch (e: any) {
                    console.error(`❌ Error creating business ${i + 1} address:`, e);
                    console.error("Error details:", e?.response?.data || e?.message);
                    console.error("Full error:", JSON.stringify(e, null, 2));
                }

                // Owner/Director Contact Oluştur (Address'e bağlı)
                if (business.ownerDirector || business.ownerEmail) {
                    try {
                        const ownerContactPayload: any = {
                            first_name: business.ownerDirector || "Owner",
                            email_id: business.ownerEmail || "",
                            phone: business.ownerTelephone || "",
                            is_primary_contact: i === 0 ? 1 : 0,
                            links: [
                                {
                                    link_doctype: "Lead",
                                    link_name: leadName,
                                    link_title: companyInfo?.companyName || leadName
                                }
                            ]
                        };

                        // Contact'ı Address'e bağla (hem links ile hem de address field'ı ile)
                        if (businessAddressName) {
                            if (!ownerContactPayload.links) ownerContactPayload.links = [];
                            ownerContactPayload.links.push({
                                link_doctype: "Address",
                                link_name: businessAddressName
                            });
                            // Default address olarak ayarla
                            ownerContactPayload.address = businessAddressName;
                        }
                        await erpPost("/api/resource/Contact", ownerContactPayload, token);
                    } catch (e: any) {
                        console.error(`❌ Error creating business ${i + 1} owner contact:`, e);
                        console.error("Error details:", e?.response?.data || e?.message);
                    }
                } else {
                }

                // Contact Person Oluştur (Contact bilgisi varsa - Address'e bağlı)
                if (business.contactPerson || business.contactEmail || business.contactTelephone) {
                    try {
                        const contactPersonPayload: any = {
                            first_name: business.contactPerson || "Contact Person",
                            email_id: business.contactEmail || "",
                            phone: business.contactTelephone || "",
                            is_primary_contact: 0,
                            links: [
                                {
                                    link_doctype: "Lead",
                                    link_name: leadName,
                                    link_title: companyInfo?.companyName || leadName
                                }
                            ]
                        };

                        // Contact'ı Address'e bağla (hem links ile hem de address field'ı ile)
                        if (businessAddressName) {
                            if (!contactPersonPayload.links) contactPersonPayload.links = [];
                            contactPersonPayload.links.push({
                                link_doctype: "Address",
                                link_name: businessAddressName
                            });
                            // Default address olarak ayarla
                            contactPersonPayload.address = businessAddressName;
                        }
                        await erpPost("/api/resource/Contact", contactPersonPayload, token);
                    } catch (e: any) {
                        console.error(`❌ Error creating business ${i + 1} contact person:`, e);
                        console.error("Error details:", e?.response?.data || e?.message);
                    }
                } else {
                }
            }
        } else {
        }

        // DOSYA YÜKLEME VE URL'LERİNİ KAYDETME

        if (uploadedFiles && Object.keys(uploadedFiles).length > 0) {
            // Mevcut document data'yı al (varsa)
            let documentDataWithUrls: any = {};
            if (documents?.documentData) {
                try {
                    documentDataWithUrls = { ...documents.documentData };
                } catch (e) {
                    documentDataWithUrls = {};
                }
            }

            // Her belge için dosyaları yükle ve URL'lerini kaydet
            for (const [docId, files] of Object.entries(uploadedFiles)) {
                if (!documentDataWithUrls[docId]) {
                    documentDataWithUrls[docId] = {
                        files: [],
                        fileNames: [],
                        urls: [],
                        documentName: docId // Varsayılan olarak docId kullan
                    };
                }

                // Eğer documentData'da zaten metadata varsa, onu koru
                if (documents?.documentData?.[docId]) {
                    documentDataWithUrls[docId] = {
                        ...documents.documentData[docId],
                        urls: documentDataWithUrls[docId].urls || [],
                        documentName: documents.documentData[docId].documentName || docId
                    };
                }

                // Required documents listesinden document name'i bul
                if (documents?.requiredDocuments && Array.isArray(documents.requiredDocuments)) {
                    const reqDoc = documents.requiredDocuments.find((rd: any) => rd.id === docId || rd.documentType === docId);
                    if (reqDoc && reqDoc.name) {
                        documentDataWithUrls[docId].documentName = reqDoc.name;
                    }
                }

                for (const file of files) {
                    try {
                        // Dosya adını sanitize et ve yapılandır
                        const sanitizeName = (str: string) => str.replace(/[^a-zA-Z0-9_\-]/g, "_");

                        // Klasör adı: Seçilen firmanın ismi (Company Name)
                        const folderTargetName = trimmedCompanyName || (existingLead?.company_name) || leadName || email || "Unknown_Company";
                        const folderName = `Home/Attachments/${sanitizeName(folderTargetName)}`;

                        // Dosya adı: Belge Tipi İsmi (File Name according to Document Type)
                        let docNamePrefix = docId;
                        if (documents?.requiredDocuments && Array.isArray(documents.requiredDocuments)) {
                            const reqDoc = documents.requiredDocuments.find((rd: any) => rd.id === docId || rd.documentType === docId);
                            if (reqDoc) {
                                // Öncelik documentName (örn: "Gewerbeanmeldung"), yoksa name, yoksa id
                                docNamePrefix = sanitizeName(reqDoc.documentName || reqDoc.name || docId);
                            }
                        }

                        // Dosya uzantısını koru
                        const parts = file.name.split('.');
                        const ext = parts.length > 1 ? parts.pop() : '';

                        // Dosya adı oluşturma: [Belge Tipi İsmi]_[Index].[uzantı]
                        // Birden fazla dosya varsa index ekle, yoksa ekleme (veya her zaman ekle - güvenli olması için)
                        // User isteği: "busines registration belgesini o adla ıd için yükeleneni de ıd ismiyle kaydedlim"
                        // Bu yüzden orijinal dosya adını (.nameWithoutExt) çıkarıyoruz.

                        let fileIndexSuffix = "";
                        if (files.length > 1) {
                            // Dosya listesindeki sırasını bulmamız lazım ama 'for..of' kullanıyoruz.
                            // files array'indeki indexi bulmaya çalışalım
                            const fileIdx = files.indexOf(file);
                            if (fileIdx >= 0) {
                                fileIndexSuffix = `_${fileIdx + 1}`;
                            }
                        }

                        const newFileName = `${docNamePrefix}${fileIndexSuffix}.${ext}`;

                        const uploadResult = await erpUploadFile(file, token, {
                            doctype: "Lead",
                            docname: leadName,
                            is_private: 0,
                            filename: newFileName, // Yeni dosya adı
                            folder: folderName     // Yeni klasör yolu
                        });

                        let fileUrl = "";
                        let fileName = file.name;

                        if (uploadResult?.message) {
                            const msg = uploadResult.message;
                            if (typeof msg === "object" && msg.file_url) {
                                // Relative path'i absolute URL'e çevir
                                const relativePath = msg.file_url.startsWith("/") ? msg.file_url : `/${msg.file_url}`;
                                fileUrl = BASE_URL ? `${BASE_URL}${relativePath}` : relativePath;
                                fileName = msg.file_name || file.name;
                            } else if (typeof msg === "string") {
                                // Eğer message string ise (eski format)
                                const relativePath = msg.startsWith("/") ? msg : `/${msg}`;
                                fileUrl = BASE_URL ? `${BASE_URL}${relativePath}` : relativePath;
                            }
                        } else {
                            console.error("❌ No 'message' in upload result");
                        }

                        // Eğer hala URL yoksa, dosya adından URL oluştur (fallback)
                        if (!fileUrl && BASE_URL) {
                            const sanitizedFileName = encodeURIComponent(fileName);
                            // Private dosyalar için /private/files/, public için /files/
                            fileUrl = `${BASE_URL}/files/${sanitizedFileName}`;
                        }

                        // URL'leri document data'ya ekle
                        if (fileUrl) {
                            if (!documentDataWithUrls[docId].urls) {
                                documentDataWithUrls[docId].urls = [];
                            }
                            if (!documentDataWithUrls[docId].files) {
                                documentDataWithUrls[docId].files = [];
                            }
                            if (!documentDataWithUrls[docId].fileNames) {
                                documentDataWithUrls[docId].fileNames = [];
                            }

                            documentDataWithUrls[docId].urls.push(fileUrl);
                            documentDataWithUrls[docId].files.push(fileUrl); // Geriye dönük uyumluluk için
                            documentDataWithUrls[docId].fileNames.push(fileName);
                        } else {
                        }

                        // Tarih bilgisini koru (varsa)
                        if (documents?.documentData?.[docId]?.date) {
                            documentDataWithUrls[docId].date = documents.documentData[docId].date;
                        }
                    } catch (e: any) {
                        // Upload error
                    }
                }
            }

            // Document data'yı URL'lerle birlikte güncelle
            // Eğer yeni dosya yüklenmediyse ama mevcut documents varsa, onları da kullan
            let allDocumentData = { ...documentDataWithUrls };

            // Eğer hiç dosya yüklenmediyse ama mevcut documents varsa, onları kullan
            // ========================= START: Document merge için Portal Onboarding Record fallback eklendi =========================
            const existingDocumentDataSource =
                existingLead?.custom_document_data ||
                existingOnboardingRecord?.document_data ||
                null;
            if (Object.keys(allDocumentData).length === 0 && existingDocumentDataSource) {
                try {
                    const existingDocData = typeof existingDocumentDataSource === 'string'
                        ? JSON.parse(existingDocumentDataSource)
                        : existingDocumentDataSource;

                    if (existingDocData && typeof existingDocData === 'object') {
                        allDocumentData = { ...existingDocData };
                    }
                } catch (e) {
                    console.error("❌ Error parsing existing document data:", e);
                }
            }

            // Mevcut Lead'deki documents'ları da kontrol et ve birleştir
            if (existingDocumentDataSource) {
                try {
                    const existingDocData = typeof existingDocumentDataSource === 'string'
                        ? JSON.parse(existingDocumentDataSource)
                        : existingDocumentDataSource;

                    // Mevcut documents'ları birleştir (yeni olanlar öncelikli)
                    if (existingDocData && typeof existingDocData === 'object') {
                        for (const [docId, docInfo] of Object.entries(existingDocData)) {
                            if (!allDocumentData[docId]) {
                                allDocumentData[docId] = docInfo as any;
                            } else {
                                // Mevcut document'ı güncelle (yeni URL'leri ekle)
                                const existing = allDocumentData[docId] as any;
                                const existingInfo = docInfo as any;

                                // URL'leri birleştir (duplicate'leri önle) - string'e çevir
                                const existingUrlsRaw = existing.urls || existing.files || [];
                                const newUrlsRaw = existingInfo.urls || existingInfo.files || [];

                                // URL'leri string'e çevir (obje ise url property'sini al)
                                const normalizeUrl = (url: any): string => {
                                    if (typeof url === 'string') return url;
                                    if (url && typeof url === 'object') {
                                        return url.url || url.file_url || url.file || String(url);
                                    }
                                    return String(url || "");
                                };

                                const existingUrls = existingUrlsRaw.map(normalizeUrl).filter((u: string) => u);
                                const newUrls = newUrlsRaw.map(normalizeUrl).filter((u: string) => u);
                                const allUrls = Array.from(new Set([...existingUrls, ...newUrls]));

                                // File name'leri birleştir
                                const existingFileNames = existing.fileNames || [];
                                const newFileNames = existingInfo.fileNames || [];
                                const allFileNames = Array.from(new Set([...existingFileNames, ...newFileNames]));

                                allDocumentData[docId] = {
                                    ...existingInfo,
                                    ...existing,
                                    urls: allUrls,
                                    files: allUrls,
                                    fileNames: allFileNames,
                                    documentName: existing.documentName || existingInfo.documentName || docId
                                };
                            }
                        }
                    }
                } catch (e) {
                    console.error("❌ Error parsing existing document data:", e);
                }
            }
            // ========================= END: Document merge için Portal Onboarding Record fallback eklendi =========================

            // Eğer documents varsa (yeni veya mevcut), HTML oluştur
            if (Object.keys(allDocumentData).length > 0) {
                try {
                    // Mevcut lead'i al
                    const currentLeadName = existingLead?.name || (leadResult?.data || leadResult).name;
                    if (currentLeadName) {
                        // HTML formatında document listesi oluştur - TIKLANABİLİR LİNKLER
                        // ERPNext'te field tipi: HTML veya Text Editor olmalı
                        let htmlDocuments = `<div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">`;
                        htmlDocuments += `<h4 style="margin-bottom: 15px; color: #333;">📁 Uploaded Documents</h4>`;

                        for (const [docId, docInfo] of Object.entries(allDocumentData)) {
                            const docName = (docInfo as any).documentName || docId;
                            htmlDocuments += `<div style="margin-bottom: 15px; padding: 10px; background: #f8f9fa; border-radius: 5px;">`;
                            htmlDocuments += `<strong style="color: #1a73e8;">📄 ${docName}</strong><br>`;

                            const fileNames = (docInfo as any).fileNames;
                            const urls = (docInfo as any).urls || (docInfo as any).files;
                            if (fileNames && Array.isArray(fileNames) && fileNames.length > 0) {
                                htmlDocuments += `<ul style="margin: 8px 0 0 0; padding-left: 20px;">`;
                                fileNames.forEach((fileName: string, index: number) => {
                                    const fileUrl = urls?.[index] || "";
                                    if (fileUrl) {
                                        htmlDocuments += `<li style="margin: 5px 0;"><a href="${fileUrl}" target="_blank" style="color: #1a73e8; text-decoration: underline;">${fileName}</a></li>`;
                                    } else {
                                        htmlDocuments += `<li style="margin: 5px 0;">${fileName}</li>`;
                                    }
                                });
                                htmlDocuments += `</ul>`;
                            } else if (urls && Array.isArray(urls) && urls.length > 0) {
                                // Eğer fileNames yoksa ama URLs varsa, URL'lerden dosya adını çıkar
                                htmlDocuments += `<ul style="margin: 8px 0 0 0; padding-left: 20px;">`;
                                urls.forEach((fileUrl: any) => {
                                    // fileUrl obje olabilir (örneğin {name: "file.pdf"}), string'e çevir
                                    let urlString = "";
                                    let fileName = "";

                                    if (typeof fileUrl === 'string') {
                                        urlString = fileUrl;
                                        fileName = fileUrl.split('/').pop() || fileUrl;
                                    } else if (fileUrl && typeof fileUrl === 'object') {
                                        // Obje formatında ise (örneğin {name: "file.pdf", url: "..."})
                                        urlString = fileUrl.url || fileUrl.file_url || fileUrl.file || "";
                                        fileName = fileUrl.name || fileUrl.file_name || fileUrl.fileName || urlString.split('/').pop() || "Unknown";
                                    } else {
                                        urlString = String(fileUrl || "");
                                        fileName = urlString.split('/').pop() || urlString;
                                    }

                                    if (urlString) {
                                        htmlDocuments += `<li style="margin: 5px 0;"><a href="${urlString}" target="_blank" style="color: #1a73e8; text-decoration: underline;">${fileName}</a></li>`;
                                    } else {
                                        htmlDocuments += `<li style="margin: 5px 0;">${fileName || "Unknown file"}</li>`;
                                    }
                                });
                                htmlDocuments += `</ul>`;
                            }

                            if ((docInfo as any).date) {
                                htmlDocuments += `<small style="color: #666;">📅 Date: ${(docInfo as any).date}</small>`;
                            }

                            htmlDocuments += `</div>`;
                        }

                        htmlDocuments += `</div>`;


                        // Dosya yükleme sonrası registration status'u kontrol et ve güncelle
                        const finalStatusPayload: any = {
                            custom_document_data: JSON.stringify(allDocumentData),
                            custom_uploaded_documents: htmlDocuments // HTML field - tıklanabilir linkler
                        };

                        // Eğer documents.isCompleted === true ise, status'u "Completed" olarak set et
                        if (documents?.isCompleted === true) {
                            finalStatusPayload.custom_registration_status = "Completed";
                        }


                        try {
                            // custom_document_data ve custom_uploaded_documents'ı BİRLİKTE güncelle
                            // Read Only kaldırıldığı için normal PUT request yeterli
                            const documentUpdatePayload: any = {
                                custom_document_data: JSON.stringify(allDocumentData),
                                custom_uploaded_documents: htmlDocuments // HTML field - tıklanabilir linkler
                            };

                            if (documents?.isCompleted === true) {
                                documentUpdatePayload.custom_registration_status = "Completed";
                            }


                            const documentUpdateResult = await erpPut(
                                `/api/resource/Lead/${encodeURIComponent(currentLeadName)}`,
                                documentUpdatePayload,
                                token
                            );
                            // ========================= START: Upload sonrası Portal Onboarding Record document sync =========================
                            try {
                                await upsertPortalOnboardingRecord(currentLeadName, token, {
                                    document_data: JSON.stringify(allDocumentData),
                                    uploaded_documents_html: htmlDocuments,
                                    uploaded_docs_html: htmlDocuments,
                                    registration_status: documents?.isCompleted === true ? "Completed" : onboardingPayload.registration_status,
                                });
                            } catch (onboardingDocumentSyncError) {
                                console.error("⚠️ Portal Onboarding Record document sync failed:", onboardingDocumentSyncError);
                            }
                            // ========================= END: Upload sonrası Portal Onboarding Record document sync =========================

                            // Response'da field'ları kontrol et
                            const responseData = documentUpdateResult?.data || documentUpdateResult;
                            if (responseData) {
                                const uploadedDocsInResponse = responseData.custom_uploaded_documents;
                                const documentDataInResponse = responseData.custom_document_data;

                                if (uploadedDocsInResponse) {
                                } else {
                                }
                            }


                            // Güncelleme sonrası field'ı kontrol et (biraz bekle - ERPNext'in veritabanını güncellemesi için)
                            await new Promise(resolve => setTimeout(resolve, 1000)); // 1 saniye bekle (Read Only field'lar için daha uzun süre gerekebilir)

                            try {
                                // Field'ı tekrar çek ve kontrol et
                                // Read Only field'lar bazen ilk response'da görünmeyebilir ama veritabanında güncellenmiş olabilir
                                const verifyRes = await erpGet(`/api/resource/Lead/${encodeURIComponent(currentLeadName)}`, token);
                                const verifyData = verifyRes?.data || verifyRes;

                                // Alternatif field adlarını tanımla
                                const alternativeFields = [
                                    'custom_services_documents',
                                    'custom_uploaded_documents',
                                    'custom_documents',
                                    'custom_services_documents_html',
                                    'custom_uploaded_docs',
                                    'custom_documents_html'
                                ];

                                // Tüm custom field'ları listele
                                const allCustomFields = Object.keys(verifyData || {}).filter(k => k.startsWith('custom_'));

                                // Document/upload ile ilgili field'ları bul
                                const documentFields = allCustomFields.filter(k =>
                                    k.includes('document') ||
                                    k.includes('upload') ||
                                    k.includes('service') ||
                                    k.includes('file')
                                );

                                // Her bir document field'ını kontrol et
                                documentFields.forEach(fieldName => {
                                    const fieldValue = verifyData?.[fieldName];
                                });

                                // Önce custom_uploaded_documents'ı kontrol et, yoksa alternatifleri dene
                                let uploadedDocsValue = verifyData?.custom_uploaded_documents;
                                let verifiedFieldName = 'custom_uploaded_documents';

                                if (!uploadedDocsValue) {
                                    // Alternatif field adlarını dene
                                    for (const altField of alternativeFields) {
                                        if (verifyData?.[altField]) {
                                            uploadedDocsValue = verifyData[altField];
                                            verifiedFieldName = altField;
                                            break;
                                        }
                                    }
                                }

                                // Alternatif field adlarını kontrol et
                                let foundField = "";
                                alternativeFields.forEach(altField => {
                                    if (verifyData?.[altField]) {
                                        if (!foundField) foundField = altField;
                                    }
                                });

                                // Eğer hala boşsa, field adını kontrol et
                                if (!uploadedDocsValue && !foundField) {
                                    console.error("❌ Documents HTML field is still empty after update!");
                                    console.error("  - Tried field names:", alternativeFields);
                                    console.error("  - Available document fields:", documentFields);
                                    console.error("  - ⚠️ Read Only field'lar bazen API response'da görünmeyebilir");
                                    console.error("  - ERPNext UI'da field'ı manuel olarak kontrol edin");
                                    console.error("  - Field ayarlarını kontrol edin:");
                                    console.error("     - Field Name: custom_uploaded_documents");
                                    console.error("     - Field Type: HTML");
                                    console.error("     - Read Only: ✅ (API ile güncellenebilir olmalı)");
                                    console.error("     - Hidden: ❌ (görünür olmalı)");
                                } else if (foundField) {
                                } else if (uploadedDocsValue) {
                                }
                            } catch (verifyError) {
                                console.error("⚠️ Could not verify field update:", verifyError);
                            }
                        } catch (updateError: any) {
                            console.error("❌ Error updating document data:", updateError?.message || updateError);
                            console.error("  - Error response:", JSON.stringify(updateError?.response?.data || {}, null, 2));
                            console.error("  - Error status:", updateError?.response?.status);
                            throw updateError;
                        }
                    }
                } catch (e) {
                    console.error("❌ Error updating document data:", e);
                }
            }
        }

        // OPSIYONEL: Eğer services gönderilmemişse ama Lead'de varsa, name'lerini update et
        // AYRICA: Eğer services gönderildiyse ama isimler fetch edilemediyse, tekrar dene
        const existingServicesRaw = existingLead?.custom_selected_services;

        // Eğer selectedServiceNamesText boşsa veya ID gibi görünüyorsa, mevcut Lead'deki servislerden fetch et
        const needsServiceNameUpdate = !selectedServiceNamesText ||
            selectedServiceNamesText.trim() === "" ||
            selectedServiceNamesText.split(", ").some((name: string) => name.length < 3 || /^[0-9a-z]{8,}$/i.test(name));

        if (needsServiceNameUpdate && existingServicesRaw) {
            try {
                let existingServices: string[] = [];

                if (typeof existingServicesRaw === 'string') {
                    const trimmed = existingServicesRaw.trim();
                    if (trimmed.startsWith('[')) {
                        try {
                            existingServices = JSON.parse(trimmed);
                        } catch (e) {
                            existingServices = trimmed.split(',').map((s: string) => s.trim()).filter(Boolean);
                        }
                    } else {
                        existingServices = trimmed.split(',').map((s: string) => s.trim()).filter(Boolean);
                    }
                } else if (Array.isArray(existingServicesRaw)) {
                    existingServices = existingServicesRaw;
                }

                if (existingServices.length > 0) {
                    // selectedServicesJson'ı da set et (eğer set edilmemişse)
                    if (!selectedServicesJson) {
                        selectedServicesJson = JSON.stringify(existingServices);
                    }

                    // Servis isimlerini fetch et
                    const idsJson = JSON.stringify(existingServices);
                    const filters = `[["name", "in", ${idsJson}]]`;
                    const fields = `["name", "service_name", "title"]`;

                    let serviceData: any[] = [];
                    const BASE_URL = process.env.NEXT_PUBLIC_ERP_BASE_URL;

                    // get-services endpoint'indeki gibi direkt fetch kullan
                    try {

                        // Önce tüm servisleri getir (filter yerine) - get-services endpoint'indeki gibi tüm field'ları getir
                        const fields = encodeURIComponent(JSON.stringify(["*"]));
                        const apiUrl = `/api/resource/Services?fields=${fields}`;

                        if (BASE_URL) {
                            const response = await fetch(`${BASE_URL}${apiUrl}`, {
                                method: "GET",
                                headers: {
                                    "Content-Type": "application/json",
                                    "Authorization": token,
                                },
                                cache: "no-store",
                            });

                            if (response.ok) {
                                const res = await response.json();

                                // Response formatını kontrol et (get-services endpoint'indeki gibi)
                                if (res?.data && Array.isArray(res.data)) {
                                    serviceData = res.data;
                                } else if (Array.isArray(res)) {
                                    serviceData = res;
                                } else if (res?.message && Array.isArray(res.message)) {
                                    serviceData = res.message;
                                }

                                // Şimdi ID'lere göre filtrele
                                const serviceIdSet = new Set(existingServices);
                                serviceData = serviceData.filter((s: any) => {
                                    const serviceId = s.name || s.id;
                                    return serviceIdSet.has(serviceId);
                                });
                                if (serviceData.length > 0) {
                                }
                            } else {
                                const errorText = await response.text();
                                console.error("❌ Services API failed:", response.status, errorText.substring(0, 200));

                                // Service (singular) dene
                                try {
                                    const apiUrl2 = `/api/resource/Service?fields=${fields}`;
                                    const response2 = await fetch(`${BASE_URL}${apiUrl2}`, {
                                        method: "GET",
                                        headers: {
                                            "Content-Type": "application/json",
                                            "Authorization": token,
                                        },
                                        cache: "no-store",
                                    });

                                    if (response2.ok) {
                                        const res2 = await response2.json();
                                        if (res2?.data && Array.isArray(res2.data)) {
                                            serviceData = res2.data;
                                        } else if (Array.isArray(res2)) {
                                            serviceData = res2;
                                        }

                                        const serviceIdSet = new Set(existingServices);
                                        serviceData = serviceData.filter((s: any) => {
                                            const serviceId = s.name || s.id;
                                            return serviceIdSet.has(serviceId);
                                        });
                                    }
                                } catch (e2: any) {
                                    console.error("❌ Service (singular) also failed:", e2?.message || e2);
                                }
                            }
                        }
                    } catch (e: any) {
                        console.error("❌ Services fetch failed:", e?.message || e);
                        console.error("  - Error stack:", e?.stack);
                    }

                    if (serviceData.length > 0) {
                        // ID -> Name mapping oluştur
                        const idToNameMap = new Map<string, string>();
                        serviceData.forEach((s: any) => {
                            const serviceName = s.service_name || s.title || s.name;
                            idToNameMap.set(s.name, serviceName);
                        });

                        // Servis isimlerini sırayla al
                        const namesList = existingServices.map(id => {
                            const name = idToNameMap.get(id);
                            if (!name) {
                                console.warn(`⚠️ Service name not found for ID: ${id}`);
                            }
                            return name || id;
                        });
                        selectedServiceNamesText = namesList.join(", ");
                    } else {
                    }
                }
            } catch (e: any) {
                console.error("❌ Error updating existing service names:", e?.message || e);
            }
        } else if (selectedServicesJson && (!selectedServiceNamesText || selectedServiceNamesText.trim() === "" || selectedServiceNamesText.split(", ").some(name => name.startsWith("0") || name.length < 3))) {
            // Services gönderildi ama isimler fetch edilemedi veya ID'ler gelmiş - tekrar dene
            try {
                const servicesArray = JSON.parse(selectedServicesJson);
                const idsJson = JSON.stringify(servicesArray);
                const filters = `[["name", "in", ${idsJson}]]`;
                const fields = `["name", "service_name", "title"]`;

                let serviceData: any[] = [];
                try {
                    const res = await erpGet(`/api/resource/Services?filters=${encodeURIComponent(filters)}&fields=${encodeURIComponent(fields)}`, token);
                    serviceData = res?.data || (Array.isArray(res) ? res : []);
                    if (serviceData.length > 0) {
                    }
                } catch (e: any) {
                    try {
                        const res = await erpGet(`/api/resource/Service?filters=${encodeURIComponent(filters)}&fields=${encodeURIComponent(fields)}`, token);
                        serviceData = res?.data || (Array.isArray(res) ? res : []);
                    } catch (e2: any) {
                        console.error("❌ Retry - Both Service DocTypes failed:", e2?.message || e2);
                    }
                }

                if (serviceData.length > 0) {
                    const idToNameMap = new Map<string, string>();
                    serviceData.forEach((s: any) => {
                        const serviceName = s.service_name || s.title || s.name;
                        idToNameMap.set(s.name, serviceName);
                    });
                    const namesList = servicesArray.map((id: string) => {
                        const name = idToNameMap.get(id);
                        if (!name) {
                            console.warn(`⚠️ Retry - Service name not found for ID: ${id}`);
                        }
                        return name || id;
                    });
                    selectedServiceNamesText = namesList.join(", ");
                }
            } catch (e: any) {
                console.error("❌ Retry - Error updating service names:", e?.message || e);
            }
        }

        // Kritik alanlar için güvenli güncelleme (ERP'nin bazı durumlarda alanları atlamasını engellemek için)
        // ÖZELLİKLE: Services gönderildiğinde veya mevcut Lead'de varsa, servis isimlerini MUTLAKA güncelle
        try {
            const safePayload: any = {};

            // Services gönderildiyse veya mevcut Lead'de varsa, servis isimlerini güncelle
            if (selectedServicesJson) {
                safePayload.custom_selected_services = selectedServicesJson;
            }

            // Servis isimlerini MUTLAKA güncelle
            // Eğer selectedServiceNamesText varsa ve düzgün görünüyorsa (ID değilse), kullan
            if (selectedServiceNamesText && selectedServiceNamesText.trim()) {
                // Eğer isimler ID gibi görünüyorsa (kısa veya sayısal), tekrar fetch et
                const namesArray = selectedServiceNamesText.split(", ");
                const looksLikeIds = namesArray.some(name => name.length < 3 || /^[0-9a-z]{8,}$/i.test(name));

                if (looksLikeIds && selectedServicesJson) {
                    try {
                        const servicesArray = JSON.parse(selectedServicesJson);
                        const idsJson = JSON.stringify(servicesArray);
                        const filters = `[["name", "in", ${idsJson}]]`;
                        const fields = `["name", "service_name", "title"]`;

                        let serviceData: any[] = [];
                        const BASE_URL_SAFE = process.env.NEXT_PUBLIC_ERP_BASE_URL;

                        try {
                            // get-services endpoint'indeki gibi direkt fetch kullan - tüm field'ları getir
                            const fields = encodeURIComponent(JSON.stringify(["*"]));
                            const apiUrl = `/api/resource/Services?fields=${fields}`;

                            if (BASE_URL_SAFE) {
                                const response = await fetch(`${BASE_URL_SAFE}${apiUrl}`, {
                                    method: "GET",
                                    headers: {
                                        "Content-Type": "application/json",
                                        "Authorization": token,
                                    },
                                    cache: "no-store",
                                });

                                if (response.ok) {
                                    const res = await response.json();

                                    // Response formatını kontrol et
                                    if (res?.data && Array.isArray(res.data)) {
                                        serviceData = res.data;
                                    } else if (Array.isArray(res)) {
                                        serviceData = res;
                                    } else if (res?.message && Array.isArray(res.message)) {
                                        serviceData = res.message;
                                    }

                                    // ID'lere göre filtrele
                                    const serviceIdSet = new Set(servicesArray);
                                    serviceData = serviceData.filter((s: any) => {
                                        const serviceId = s.name || s.id;
                                        return serviceIdSet.has(serviceId);
                                    });
                                } else {
                                    const errorText = await response.text();
                                    console.error("    - Services API failed:", response.status, errorText.substring(0, 200));

                                    // Service (singular) dene
                                    try {
                                        const apiUrl2 = `/api/resource/Service?fields=${fields}`;
                                        const response2 = await fetch(`${BASE_URL_SAFE}${apiUrl2}`, {
                                            method: "GET",
                                            headers: {
                                                "Content-Type": "application/json",
                                                "Authorization": token,
                                            },
                                            cache: "no-store",
                                        });

                                        if (response2.ok) {
                                            const res2 = await response2.json();
                                            if (res2?.data && Array.isArray(res2.data)) {
                                                serviceData = res2.data;
                                            } else if (Array.isArray(res2)) {
                                                serviceData = res2;
                                            }

                                            const serviceIdSet = new Set(servicesArray);
                                            serviceData = serviceData.filter((s: any) => {
                                                const serviceId = s.name || s.id;
                                                return serviceIdSet.has(serviceId);
                                            });
                                        }
                                    } catch (e2: any) {
                                        console.error("    - Service (singular) also failed:", e2?.message || e2);
                                    }
                                }
                            }
                        } catch (e: any) {
                            console.error("    - Services fetch failed:", e?.message || e);
                        }

                        if (serviceData.length > 0) {
                            const idToNameMap = new Map<string, string>();
                            serviceData.forEach((s: any) => {
                                const serviceName = s.service_name || s.title || s.name;
                                idToNameMap.set(s.name, serviceName);
                            });
                            const namesList = servicesArray.map((id: string) => idToNameMap.get(id) || id);
                            const finalNamesText = namesList.join(", ");
                            if (finalNamesText && finalNamesText.trim() && !finalNamesText.split(", ").some((n: string) => /^[0-9a-z]{8,}$/i.test(n))) {
                                safePayload.custom_selected_services_name = finalNamesText.trim();
                            } else {
                                // Hala ID'ler geliyorsa, mevcut değeri kullan
                                safePayload.custom_selected_services_name = selectedServiceNamesText.trim();
                            }
                        } else {
                            // API'den veri gelmedi, mevcut değeri kullan
                            safePayload.custom_selected_services_name = selectedServiceNamesText.trim();
                        }
                    } catch (e) {
                        console.error("❌ Safe update - Retry service name lookup failed:", e);
                        // Hata durumunda da mevcut değeri kullan
                        safePayload.custom_selected_services_name = selectedServiceNamesText.trim();
                    }
                } else {
                    // İsimler düzgün görünüyor, direkt kullan
                    safePayload.custom_selected_services_name = selectedServiceNamesText.trim(); // TEKİL!
                }
            } else if (selectedServicesJson) {
                // Services gönderildi ama isimler hiç fetch edilemedi - tekrar dene
                try {
                    const servicesArray = JSON.parse(selectedServicesJson);
                    const idsJson = JSON.stringify(servicesArray);
                    const filters = `[["name", "in", ${idsJson}]]`;
                    const fields = `["name", "service_name", "title"]`;

                    let serviceData: any[] = [];
                    try {
                        const res = await erpGet(`/api/resource/Services?filters=${encodeURIComponent(filters)}&fields=${encodeURIComponent(fields)}`, token);
                        serviceData = res?.data || (Array.isArray(res) ? res : []);
                    } catch (e) {
                        try {
                            const res = await erpGet(`/api/resource/Service?filters=${encodeURIComponent(filters)}&fields=${encodeURIComponent(fields)}`, token);
                            serviceData = res?.data || (Array.isArray(res) ? res : []);
                        } catch (e2) { }
                    }

                    if (serviceData.length > 0) {
                        const idToNameMap = new Map<string, string>();
                        serviceData.forEach((s: any) => {
                            const serviceName = s.service_name || s.title || s.name;
                            idToNameMap.set(s.name, serviceName);
                        });
                        const namesList = servicesArray.map((id: string) => idToNameMap.get(id) || id);
                        const finalNamesText = namesList.join(", ");
                        if (finalNamesText && finalNamesText.trim()) {
                            safePayload.custom_selected_services_name = finalNamesText.trim();
                        }
                    }
                } catch (e) {
                    console.error("❌ Final retry service name lookup failed:", e);
                }
            }

            if (companyTypeNameForLead) safePayload.custom_company_type_name = companyTypeNameForLead;
            if (documentDataJson) safePayload.custom_document_data = documentDataJson;
            if (companyInfo?.taxIdNumber && companyInfo.taxIdNumber.trim()) {
                safePayload.custom_tax_id = companyInfo.taxIdNumber.trim();
                safePayload.tax_id = companyInfo.taxIdNumber.trim();
            }

            if (Object.keys(safePayload).length > 0) {
                await erpPut(`/api/resource/Lead/${encodeURIComponent(leadName)}`, safePayload, token);
            } else {
            }
        } catch (e: any) {
            console.error("⚠️ Safe update failed (optional fields):", e?.message || e);
            console.error("Error details:", e?.response?.data || "No additional details");
        }

        // User oluşturma artık email doğrulama akışında yapılıyor (complete-signup)

        return NextResponse.json({
            success: true,
            lead: leadResult?.data || leadResult,
            message: "Lead updated successfully. Check console for Address and Contact creation details."
        });

    } catch (e: any) {
        console.error("❌ Update Lead failed:", e);
        console.error("Error stack:", e?.stack);
        return NextResponse.json({
            error: e.message,
            details: e?.response?.data || "No additional details"
        }, { status: 500 });
    }
}
