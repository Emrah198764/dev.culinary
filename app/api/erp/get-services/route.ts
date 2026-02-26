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

    // ========================= START: Service DocType Portal Services'e sabitlendi (fallback devre dışı) =========================
    // DocType adını bulmak için farklı olasılıkları dene
    const possibleDocTypeNames = [
      "Portal Services",
      // "Services",
      // "Services",
      // "Service",
      // "Service",
      // "Restaurant Service",
      // "Restaurant Services",
      // "POS Service",
      // "POS Services",
    ];
    // ========================= END: Service DocType Portal Services'e sabitlendi (fallback devre dışı) =========================

    let servicesResult = null;
    let foundDocType = null;
    const BASE_URL = process.env.NEXT_PUBLIC_ERP_BASE_URL;

    // Her DocType adını dene
    for (const doctypeName of possibleDocTypeNames) {
      try {
        const fields = encodeURIComponent(JSON.stringify(["*"]));
        const url = `/api/resource/${encodeURIComponent(doctypeName)}?fields=${fields}`;

        if (BASE_URL) {
          const response = await fetch(`${BASE_URL}${url}`, {
            method: "GET",
            headers: {
              "Content-Type": "application/json",
              // ========================= START: Authorization header format düzeltmesi =========================
              // "Authorization": token,
              "Authorization": formatToken(token),
              // ========================= END: Authorization header format düzeltmesi =========================
            },
            cache: "no-store",
          });

          if (response.ok) {
            servicesResult = await response.json();
            foundDocType = doctypeName;
            break;
          }
        } else {
          servicesResult = await erpGet(url, token);
          if (servicesResult) {
            foundDocType = doctypeName;
            break;
          }
        }
      } catch (error: any) {
        continue;
      }
    }

    // Hiçbir DocType bulunamadıysa
    if (!foundDocType || !servicesResult) {
      return NextResponse.json({
        success: false,
        error: `Service DocType not found. Tried: ${possibleDocTypeNames.join(", ")}`,
        services: [],
      }, { status: 404 });
    }

    // Response formatını kontrol et
    let services = [];
    if (servicesResult?.data && Array.isArray(servicesResult.data)) {
      services = servicesResult.data;
    } else if (Array.isArray(servicesResult)) {
      services = servicesResult;
    } else if (servicesResult?.message && Array.isArray(servicesResult.message)) {
      services = servicesResult.message;
    }

    // Her service için image URL'ini base URL ile birleştir
    const baseUrl = process.env.NEXT_PUBLIC_ERP_BASE_URL;
    const processedServices = Array.isArray(services) ? services
      .filter((service: any) => {
        if (service.disabled !== undefined) {
          return !service.disabled;
        }
        if (service.is_active !== undefined) {
          return service.is_active;
        }
        if (service.enabled !== undefined) {
          return service.enabled;
        }
        return true;
      })
      .map((service: any) => {

        const serviceName = service.service_name || service.title || service.name || service.service_name || "";
        const description = service.description || service.desc || service.desc || "";
        const imageField = service.service_image || service.image || service.attachment || service.service_image_url || null;
        const isActive = service.is_active !== undefined ? service.is_active :
          (service.enabled !== undefined ? service.enabled :
            (service.disabled !== undefined ? !service.disabled : true));
        const contracts = service.service_contracts || service.contracts || service.contract || [];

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

        const serviceId = service.name || service.id || "";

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
      doctypeUsed: foundDocType,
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
