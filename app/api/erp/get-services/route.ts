import { NextRequest, NextResponse } from "next/server";
import { erpGet, formatToken } from "@/lib/erp";

/**
 * Bu API endpoint'i ERPNext'ten aktif servisleri getirir.
 * Services sayfasında göstermek için kullanılacak.
 */
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const token = process.env.ERP_API_TOKEN;

    if (!token) {
      return NextResponse.json(
        { error: "ERP_API_TOKEN environment variable is not set" },
        { status: 500 }
      );
    }

    const BASE_URL = process.env.NEXT_PUBLIC_ERP_BASE_URL;
    // ========================= START: Service listesi Portal Services child table'ından okunuyor =========================
    const listFields = encodeURIComponent(JSON.stringify(["name"]));
    const listUrl = `/api/resource/${encodeURIComponent("Portal Services")}?fields=${listFields}&limit_page_length=1`;

    let portalServicesListResult: any = null;
    if (BASE_URL) {
      const response = await fetch(`${BASE_URL}${listUrl}`, {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
          "Authorization": formatToken(token),
        },
        cache: "no-store",
      });

      if (!response.ok) {
        const errorText = await response.text();
        return NextResponse.json({
          success: false,
          error: `Portal Services list fetch failed: ${response.status}`,
          details: errorText.substring(0, 300),
          services: [],
        }, { status: response.status });
      }
      portalServicesListResult = await response.json();
    } else {
      portalServicesListResult = await erpGet(listUrl, token);
    }

    const portalServicesList =
      portalServicesListResult?.data ||
      (Array.isArray(portalServicesListResult) ? portalServicesListResult : []) ||
      [];

    if (!Array.isArray(portalServicesList) || portalServicesList.length === 0) {
      return NextResponse.json({
        success: true,
        services: [],
        doctypeUsed: "Portal Services",
      });
    }

    const portalServicesName = portalServicesList[0].name;
    const detailUrl = `/api/resource/${encodeURIComponent("Portal Services")}/${encodeURIComponent(portalServicesName)}`;

    let portalServicesDocResult: any = null;
    if (BASE_URL) {
      const response = await fetch(`${BASE_URL}${detailUrl}`, {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
          "Authorization": formatToken(token),
        },
        cache: "no-store",
      });

      if (!response.ok) {
        const errorText = await response.text();
        return NextResponse.json({
          success: false,
          error: `Portal Services detail fetch failed: ${response.status}`,
          details: errorText.substring(0, 300),
          services: [],
        }, { status: response.status });
      }
      portalServicesDocResult = await response.json();
    } else {
      portalServicesDocResult = await erpGet(detailUrl, token);
    }

    const portalServicesDoc = portalServicesDocResult?.data || portalServicesDocResult || {};
    const services = Array.isArray(portalServicesDoc.portal_services_doctype)
      ? portalServicesDoc.portal_services_doctype
      : [];
    // ========================= END: Service listesi Portal Services child table'ından okunuyor =========================

    // Her service için image URL'ini base URL ile birleştir
    const baseUrl = process.env.NEXT_PUBLIC_ERP_BASE_URL;
    const processedServices = Array.isArray(services) ? services
      .filter((service: any) => {
        if (service.is_active !== undefined) {
          return service.is_active === 1 || service.is_active === true;
        }
        return true;
      })
      .map((service: any) => {
        const serviceName = service.service || "";
        const description = service.description || "";
        const imageField = service.logo || null;
        const isActive = service.is_active === 1 || service.is_active === true;
        const contracts: any[] = [];

        let imageUrl = null;
        if (imageField) {
          if (typeof imageField === 'string') {
            let erpImagePath = imageField;

            if (imageField.startsWith("http")) {
              try {
                const url = new URL(imageField);
                erpImagePath = url.pathname;
              } catch {
                erpImagePath = imageField;
              }
            }

            imageUrl = `/api/erp/proxy-image?url=${encodeURIComponent(erpImagePath)}`;
          }
        }

        const serviceId = service.service || "";

        return {
          id: serviceId,
          name: serviceName || serviceId,
          description: description,
          image: imageUrl,
          isActive: isActive,
          contracts: contracts,
        };
      })
      .filter((service: any) => service.id)
      : [];

    return NextResponse.json({
      success: true,
      services: processedServices,
      // ========================= START: Debug amaçlı kullanılan DocType bilgisi eklendi =========================
      doctypeUsed: "Portal Services",
      // ========================= END: Debug amaçlı kullanılan DocType bilgisi eklendi =========================
    });
  } catch (e: any) {
    console.error("ERP get services error:", e);

    return NextResponse.json(
      {
        error: e.message || "Failed to get services from ERP",
        services: [],
      },
      { status: 500 }
    );
  }
}
