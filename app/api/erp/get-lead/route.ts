import { NextRequest, NextResponse } from "next/server";
import { erpGet, formatToken } from "@/lib/erp";
import { getPortalOnboardingRecordByLead } from "@/lib/portal-onboarding-record";

const BRAND_AGREEMENT_TABLE_FIELD_CANDIDATES = [
    "agreement_signature_details",
    "brand_agreement_signature_details",
];

export async function POST(req: NextRequest) {
    try {
        const { email } = await req.json();
        if (!email) return NextResponse.json({ error: "Email required" }, { status: 400 });

        const token = process.env.ERP_API_TOKEN;
        if (!token) return NextResponse.json({ error: "Token missing" }, { status: 500 });

        // 1. Lead'i Bul
        const leadFilters = encodeURIComponent(JSON.stringify([["email_id", "=", email]]));
        const leadResult = await erpGet(`/api/resource/Lead?filters=${leadFilters}&limit_page_length=1`, token);
        const leads = leadResult?.data || (Array.isArray(leadResult) ? leadResult : []);

        if (leads.length === 0) {
            return NextResponse.json({ success: false, message: "No lead found" });
        }

        const lead = leads[0];
        const leadName = lead.name;

        // 2. Detaylı Lead Verisini Çek (Child Table'lar için)
        let fullLead = null;
        let onboardingRecord = null;
        try {
            const res = await erpGet(`/api/resource/Lead/${encodeURIComponent(leadName)}`, token);
            fullLead = res?.data || res;
            // ========================= START: Portal Onboarding Record'u Lead'e bağlı olarak yükle =========================
            onboardingRecord = await getPortalOnboardingRecordByLead(leadName, token);
            // ========================= END: Portal Onboarding Record'u Lead'e bağlı olarak yükle =========================
        } catch (e) {
            // Error fetching full lead
        }

        // Mevcut lead objesini fullLead ile birleştir
        if (fullLead) {
            Object.assign(lead, fullLead);
        }

        // --- SERVİS VERİSİNİ PARSE ETME (DÜZELTİLDİ) ---
        let selectedServices: string[] = [];
        let portalServices: any[] = [];

        // Yöntem A: Önce String Alanına Bak (custom_selected_services)
        // Burası artık hem JSON array'i hem de "Virgüllü String"i kabul eder.
        if (lead.custom_selected_services) {
            const raw = lead.custom_selected_services;
            if (typeof raw === "string") {
                if (raw.trim().startsWith("[")) {
                    // JSON formatındaysa (örn: '["Premium", "Basic"]')
                    try { selectedServices = JSON.parse(raw); } catch (e) { }
                } else {
                    // Virgülle ayrılmışsa (örn: "Premium, Basic")
                    selectedServices = raw.split(",").map((s: string) => s.trim()).filter(Boolean);
                }
            }
        }

        // Yöntem B: Eğer String boşsa Child Table'a bak (Yedek)
        // Child table'da service ID'si veya adı olabilir
        if (selectedServices.length === 0 && lead.services && Array.isArray(lead.services)) {
            selectedServices = lead.services.map((row: any) =>
                row.service_name || row.service || row.name
            ).filter(Boolean);
        }

        // ========================= START: Portal Onboarding Record service child table restore mapping =========================
        try {
            if (onboardingRecord?.portal_services && Array.isArray(onboardingRecord.portal_services)) {
                portalServices = onboardingRecord.portal_services.map((row: any) => ({
                    serviceDoctype: row.service_doctype || "",
                    serviceRecord: row.service_record || "",
                    status: row.status || "Requested",
                }));

                if (portalServices.length > 0) {
                    selectedServices = portalServices
                        .map((row: any) => row.serviceDoctype)
                        .filter(Boolean);
                }
            }
        } catch (e) {
            console.error("Error parsing portal_services:", e);
        }
        // ========================= END: Portal Onboarding Record service child table restore mapping =========================

        // Frontend'in kullanacağı temiz formatı hazırla
        // Frontend bu array'i alıp ID/İsim eşleştirmesi yapacak
        lead.custom_selected_services = JSON.stringify(selectedServices);


        // 3. Diğer alanları parse et (Businesses vb.)
        let businesses: any[] = [];
        try {
            if (lead.custom_businesses) {
                const parsed = typeof lead.custom_businesses === 'string'
                    ? JSON.parse(lead.custom_businesses)
                    : lead.custom_businesses;
                if (Array.isArray(parsed)) {
                    businesses = parsed;                    businesses.forEach((b, i) => {                    });
                }
            } else {            }
        } catch (e) {
            console.error("Error parsing custom_businesses:", e);
        }

        // 4. Lead'e bağlı TÜM Address'leri çek (frappe.client.get_list ile)
        let mainCompanyAddress = null;
        let shopAddresses: any[] = [];
        try {
            // Yöntem: frappe.client.get_list API'si ile linked Address'leri bul
            // Bu yöntem child table filtreleme destekler
            const BASE_URL = process.env.NEXT_PUBLIC_ERP_BASE_URL;

            const requestBody = {
                doctype: "Address",
                filters: [
                    ["Address", "disabled", "=", 0]
                ],
                or_filters: [],
                fields: ["name", "address_title", "address_type", "address_line1", "city", "state", "pincode", "country", "phone", "email_id"],
                limit_page_length: 100
            };
            const response = await fetch(`${BASE_URL}/api/method/frappe.client.get_list`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "Authorization": formatToken(token)
                },
                body: JSON.stringify(requestBody)
            });

            const allAddressesResult = await response.json();
            const allAddresses = allAddressesResult?.message || [];
            // Her Address'in detayını çekip Lead'e bağlı olanları filtrele
            for (const addr of allAddresses) {
                try {
                    // Address'in tam detayını çek (links child table'ı dahil)
                    const addrDetailRes = await erpGet(`/api/resource/Address/${encodeURIComponent(addr.name)}`, token);
                    const fullAddress = addrDetailRes?.data || addrDetailRes;

                    if (fullAddress && fullAddress.links && Array.isArray(fullAddress.links)) {
                        // Bu Address Lead'e bağlı mı kontrol et
                        const isLinkedToLead = fullAddress.links.some((link: any) =>
                            link.link_doctype === "Lead" && link.link_name === leadName
                        );

                        if (isLinkedToLead) {
                            if (fullAddress.address_type === "Billing") {
                                mainCompanyAddress = fullAddress;
                            } else if (fullAddress.address_type === "Shop") {
                                shopAddresses.push(fullAddress);
                            }
                        }
                    }
                } catch (e) {
                    // Hata olursa bu address'i atla
                }
            }        } catch (e) {
            console.error("Error fetching addresses via frappe.client.get_list:", e);
            // Hata olsa bile devam et
        }

        // 5. Shop Address'lerini businesses array'ine dönüştür (eğer custom_businesses boşsa)
        // Eğer hem custom_businesses hem de shopAddresses varsa, shopAddresses'i öncelikle kullan
        if (shopAddresses.length > 0) {
            // Shop addresses'leri business formatına dönüştür
            const addressBusinesses = shopAddresses.map((addr: any) => ({
                businessName: addr.address_title || addr.name || "",
                ownerDirector: "",
                ownerTelephone: addr.phone || "",
                ownerEmail: addr.email_id || "",
                differentContact: false,
                contactPerson: "",
                contactTelephone: "",
                contactEmail: "",
                street: addr.address_line1 || "",
                city: addr.city || "",
                postalCode: addr.pincode || "",
                federalState: addr.state || "",
                country: addr.country || "",
                // ERP address name'i de ekle (güncelleme için gerekli olabilir)
                _addressName: addr.name
            }));

            // Eğer custom_businesses varsa, bunları shopAddresses ile birleştir (duplicate'leri önle)
            if (businesses.length > 0) {
                // Street + postalCode kombinasyonu ile duplicate kontrolü
                const existingKeys = new Set(
                    businesses.map((b: any) => `${(b.street || "").toLowerCase().trim()}_${(b.postalCode || "").trim()}`)
                );

                for (const addrBusiness of addressBusinesses) {
                    const key = `${(addrBusiness.street || "").toLowerCase().trim()}_${(addrBusiness.postalCode || "").trim()}`;
                    if (!existingKeys.has(key) && addrBusiness.street) {
                        businesses.push(addrBusiness);
                        existingKeys.add(key);
                    }
                }
            } else {
                // custom_businesses boşsa, sadece shopAddresses'i kullan
                businesses = addressBusinesses;
            }
        }
        // 6. Brand Verilerini Parse Et
        // ========================= START: Portal Onboarding Record veri kaynağını önceliklendir =========================
        const onboardingSource: any = onboardingRecord || lead;
        // ========================= END: Portal Onboarding Record veri kaynağını önceliklendir =========================

        let selectedBrands: any[] = [];
        try {
            // ========================= START: Lead child table -> brand selection restore mapping =========================
            // if (lead.custom_selected_brands2) {
            //     const parsed = typeof lead.custom_selected_brands2 === 'string'
            //         ? JSON.parse(lead.custom_selected_brands2)
            //         : lead.custom_selected_brands2;
            //     if (Array.isArray(parsed)) {
            //         selectedBrands = parsed;
            //     }
            // }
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
            // ========================= END: Lead child table -> brand selection restore mapping =========================
        } catch (e) {
            console.error("Error parsing brands_and_online_platforms:", e);
        }

        // ========================= START: Delivery postcode child table restore mapping =========================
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
        // ========================= END: Delivery postcode child table restore mapping =========================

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
                ...lead,
                businesses,
                mainCompanyAddress, // Ana company address'i ekle
                // Frontend'e her zaman string array (JSON) olarak gönderiyoruz
                custom_selected_services: JSON.stringify(selectedServices),
                portal_services: portalServices,
                // Brand verileri
                selectedBrands,
                brandsSummary: selectedBrands
                    .map((brand: any) => brand.brandId || brand.brandName || "")
                    .filter(Boolean)
                    .join(", "),
                // ========================= START: Portal brand/payment/agreement alanları yeni Lead field'larından okunuyor =========================
                deliveryMethod: onboardingSource.delivery_method || "",
                deliveryPostcodes,
                businessRegions: {},
                weeklySchedule: {},
                holidayExceptions: [],
                brandAgreementSigned: agreementSignatureDetails.some((row: any) => row.status === "Signed"),
                brandSignatureDate: agreementSignatureDetails[0]?.signatureDate || onboardingSource.signature_date || null,
                brandSignature: agreementSignatureDetails[0]?.signatureData || null,
                agreementSignatureDetails,
                paymentInfo: {
                    accountHolder: onboardingSource.account_holder || "",
                    iban: onboardingSource.iban || "",
                    bic: onboardingSource.bic || "",
                    isVerified: onboardingSource.payment_verified === 1 || onboardingSource.payment_verified === true,
                    cardFiles: [],
                },
                // ========================= START: Eski ekranlar için payment alias'ları korunuyor =========================
                custom_account_holder: onboardingSource.account_holder || lead.custom_account_holder || "",
                custom_iban: onboardingSource.iban || lead.custom_iban || "",
                custom_bic: onboardingSource.bic || lead.custom_bic || "",
                // ========================= END: Eski ekranlar için payment alias'ları korunuyor =========================
                // ========================= START: Doküman alanları Portal Onboarding Record'dan geri veriliyor =========================
                custom_document_data: onboardingSource.document_data || lead.custom_document_data || "",
                custom_uploaded_documents: onboardingSource.uploaded_documents_html || lead.custom_uploaded_documents || "",
                custom_uploaded_docs: onboardingSource.uploaded_docs_html || lead.custom_uploaded_docs || "",
                onboarding_record_name: onboardingRecord?.name || null,
                esignature_signed_at: onboardingSource.esignature_signed_at || lead.custom_esignature_signed_at || null,
                esignature_signer_name: onboardingSource.esignature_signer_name || lead.custom_esignature_signer_name || "",
                esignature_signer_ip: onboardingSource.esignature_signer_ip || lead.custom_esignature_signer_ip || "",
                esignature_data: onboardingSource.esignature_data || lead.custom_esignature_data || "",
                esignature_file: onboardingSource.esignature_file || lead.custom_esignature_file || "",
                // ========================= END: Doküman alanları Portal Onboarding Record'dan geri veriliyor =========================
                // ========================= END: Portal brand/payment/agreement alanları yeni Lead field'larından okunuyor =========================
            }
        });

    } catch (e: any) {
        return NextResponse.json({ error: e.message || "Server Error" }, { status: 500 });
    }
}
