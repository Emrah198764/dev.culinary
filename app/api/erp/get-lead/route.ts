import { NextRequest, NextResponse } from "next/server";
import { erpGet, formatToken } from "@/lib/erp";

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
        try {
            const res = await erpGet(`/api/resource/Lead/${encodeURIComponent(leadName)}`, token);
            fullLead = res?.data || res;
        } catch (e) {
            // Error fetching full lead
        }

        // Mevcut lead objesini fullLead ile birleştir
        if (fullLead) {
            Object.assign(lead, fullLead);
        }

        // --- SERVİS VERİSİNİ PARSE ETME (DÜZELTİLDİ) ---
        let selectedServices: string[] = [];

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

        // Frontend'in kullanacağı temiz formatı hazırla
        // Frontend bu array'i alıp ID/İsim eşleştirmesi yapacak
        lead.custom_selected_services = JSON.stringify(selectedServices);


        // 3. Diğer alanları parse et (Businesses vb.)
        let businesses: any[] = [];
        try {
            console.log("=== DEBUG: custom_businesses raw value ===");
            console.log("Type:", typeof lead.custom_businesses);
            console.log("Value (first 500 chars):", String(lead.custom_businesses || "").substring(0, 500));

            if (lead.custom_businesses) {
                const parsed = typeof lead.custom_businesses === 'string'
                    ? JSON.parse(lead.custom_businesses)
                    : lead.custom_businesses;
                if (Array.isArray(parsed)) {
                    businesses = parsed;
                    console.log("Parsed businesses from custom_businesses:", businesses.length, "items");
                    businesses.forEach((b, i) => {
                        console.log(`  Business ${i + 1}: ${b.businessName || 'no name'}, street: ${b.street || 'no street'}, postalCode: ${b.postalCode || 'no postalCode'}`);
                    });
                }
            } else {
                console.log("custom_businesses is empty/null");
            }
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

            console.log("Fetching all addresses via frappe.client.get_list...");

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

            console.log(`Total addresses fetched: ${allAddresses.length}`);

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
                            console.log(`Address ${addr.name} is linked to Lead ${leadName}, type: ${fullAddress.address_type}`);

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
            }

            console.log(`Found ${shopAddresses.length} Shop addresses and ${mainCompanyAddress ? 1 : 0} Billing address for Lead ${leadName}`);
        } catch (e) {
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
        let selectedBrands: any[] = [];
        try {
            if (lead.custom_selected_brands2) {
                const parsed = typeof lead.custom_selected_brands2 === 'string'
                    ? JSON.parse(lead.custom_selected_brands2)
                    : lead.custom_selected_brands2;

                // Eğer array ise direkt kullan
                if (Array.isArray(parsed)) {
                    selectedBrands = parsed;
                }
                console.log("Parsed custom_selected_brands2:", selectedBrands.length, "items");
            }
        } catch (e) {
            console.error("Error parsing custom_selected_brands2:", e);
        }

        return NextResponse.json({
            success: true,
            lead: {
                ...lead,
                businesses,
                mainCompanyAddress, // Ana company address'i ekle
                // Frontend'e her zaman string array (JSON) olarak gönderiyoruz
                custom_selected_services: JSON.stringify(selectedServices),
                // Brand verileri
                selectedBrands,
                deliveryMethod: lead.custom_delivery_method || "",
                businessRegions: lead.custom_business_regions ? JSON.parse(lead.custom_business_regions) : {},
                weeklySchedule: lead.custom_weekly_schedule ? JSON.parse(lead.custom_weekly_schedule) : {},
                holidayExceptions: lead.custom_holiday_exceptions ? JSON.parse(lead.custom_holiday_exceptions) : [],
                brandAgreementSigned: lead.custom_brand_agreement_signed === 1,
                brandSignatureDate: lead.custom_brand_signature_date || null,
                brandSignature: lead.custom_brand_signature || null
            }
        });

    } catch (e: any) {
        return NextResponse.json({ error: e.message || "Server Error" }, { status: 500 });
    }
}