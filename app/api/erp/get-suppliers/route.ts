import { NextRequest, NextResponse } from "next/server";
import { formatToken } from "@/lib/erp";

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
    try {
        const token = process.env.ERP_API_TOKEN;
        const baseUrl = process.env.NEXT_PUBLIC_ERP_BASE_URL;

        if (!token) {
            return NextResponse.json({ error: "Server configuration missing" }, { status: 500 });
        }

        if (!baseUrl) {
            return NextResponse.json({ error: "ERP URL not configured" }, { status: 500 });
        }

        const fields = JSON.stringify([
            "name",
            "supplier_name",
            "supplier_group",
            "supplier_type",
            "country",
            "image",
            "disabled"
        ]);

        const url = `${baseUrl}/api/resource/Supplier?fields=${encodeURIComponent(fields)}&limit_page_length=100`;

        const res = await fetch(url, {
            method: "GET",
            headers: {
                "Content-Type": "application/json",
                "Authorization": formatToken(token)
            },
            cache: "no-store",
        });

        if (!res.ok) {
            const errorText = await res.text();
            console.error("ERP Error:", errorText);
            return NextResponse.json({
                error: "Failed to fetch from ERP",
                details: errorText,
                status: res.status
            }, { status: 500 });
        }

        const result = await res.json();
        const allSuppliers = result?.data || [];
        const suppliers = allSuppliers.filter((s: any) => Number(s.disabled) !== 1);

        // Transform suppliers to brand format for frontend
        const deliveryPlatforms = [
            { id: "lieferando", name: "Lieferando" },
            { id: "uber-eats", name: "Uber Eats" },
            { id: "wolt", name: "Wolt" },
            { id: "shop-in-shop", name: "In-shop" }
        ];

        const brands = suppliers.map((supplier: any) => ({
            id: supplier.name,
            name: supplier.supplier_name || supplier.name,
            image: supplier.image || `/brands/${(supplier.name || "default").toLowerCase().replace(/\s+/g, '-')}.png`,
            supplierGroup: supplier.supplier_group || "",
            supplierType: supplier.supplier_type || "",
            country: supplier.country || "",
            deliveryPlatforms: deliveryPlatforms,
            agreementHtml: supplier.custom_cpmpany_name ||
                supplier.custom_company_name ||
                supplier.custom_agreement_html ||
                supplier.custom_company_agreement ||
                supplier.custom_agreement ||
                supplier.custom_agreement_text ||
                supplier.custom_html_agreement ||
                // Generic search for any field containing 'agreement' and 'html' or 'content'
                Object.keys(supplier).find(key =>
                    (key.toLowerCase().includes("agreement") || key.toLowerCase().includes("cpmpany")) &&
                    (key.toLowerCase().includes("html") || key.toLowerCase().includes("content"))
                ) ? (supplier[Object.keys(supplier).find(key =>
                    (key.toLowerCase().includes("agreement") || key.toLowerCase().includes("cpmpany")) &&
                    (key.toLowerCase().includes("html") || key.toLowerCase().includes("content"))
                )!] as string) : ""
        }));

        return NextResponse.json({
            success: true,
            brands,
            total: brands.length
        });

    } catch (error: any) {
        console.error("Error fetching suppliers:", error);
        return NextResponse.json({
            error: error.message || "Failed to fetch suppliers",
            success: false
        }, { status: 500 });
    }
}
