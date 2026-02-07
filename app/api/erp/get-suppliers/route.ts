import { NextRequest, NextResponse } from "next/server";
import { formatToken } from "@/lib/erp";

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
    try {
        const token = process.env.ERP_API_TOKEN;
        const baseUrl = process.env.NEXT_PUBLIC_ERP_BASE_URL;

        console.log("🔍 get-suppliers: Starting...");
        console.log("🔍 ERP Base URL:", baseUrl);
        console.log("🔍 Token exists:", !!token);

        if (!token) {
            console.error("❌ ERP_API_TOKEN missing");
            return NextResponse.json({ error: "Server configuration missing" }, { status: 500 });
        }

        if (!baseUrl) {
            console.error("❌ NEXT_PUBLIC_ERP_BASE_URL missing");
            return NextResponse.json({ error: "ERP URL not configured" }, { status: 500 });
        }

        // Fetch all enabled suppliers from ERP
        const fields = JSON.stringify([
            "name",
            "supplier_name",
            "supplier_group",
            "supplier_type",
            "country",
            "image",
            "disabled"
        ]);

        // Build URL - no filter for now to see all suppliers
        const url = `${baseUrl}/api/resource/Supplier?fields=${encodeURIComponent(fields)}&limit_page_length=100`;

        console.log("🔍 Fetching from URL:", url);

        const res = await fetch(url, {
            method: "GET",
            headers: {
                "Content-Type": "application/json",
                "Authorization": formatToken(token)
            },
            cache: "no-store",
        });

        console.log("🔍 Response status:", res.status);

        if (!res.ok) {
            const errorText = await res.text();
            console.error("❌ ERP Error Response:", errorText);
            return NextResponse.json({
                error: "Failed to fetch from ERP",
                details: errorText,
                status: res.status
            }, { status: 500 });
        }

        const result = await res.json();
        console.log("🔍 ERP Response data keys:", Object.keys(result));
        console.log("🔍 Raw suppliers count:", result?.data?.length || 0);

        // Filter only enabled suppliers
        const allSuppliers = result?.data || [];
        const suppliers = allSuppliers.filter((s: any) => !s.disabled);

        console.log(`✅ Fetched ${suppliers.length} enabled suppliers from ERP`);

        // Transform suppliers to brand format for frontend
        const deliveryPlatforms = [
            { id: "lieferando", name: "Lieferando" },
            { id: "uber-eats", name: "Uber Eats" },
            { id: "wolt", name: "Wolt" },
            { id: "shop-in-shop", name: "Shop-in-shop" }
        ];

        const brands = suppliers.map((supplier: any) => ({
            id: supplier.name,
            name: supplier.supplier_name || supplier.name,
            image: supplier.image || `/brands/${(supplier.name || "default").toLowerCase().replace(/\s+/g, '-')}.png`,
            supplierGroup: supplier.supplier_group || "",
            supplierType: supplier.supplier_type || "",
            country: supplier.country || "",
            deliveryPlatforms: deliveryPlatforms
        }));

        console.log(`✅ Returning ${brands.length} brands`);

        return NextResponse.json({
            success: true,
            brands,
            total: brands.length
        });

    } catch (error: any) {
        console.error("❌ Error fetching suppliers:", error);
        return NextResponse.json({
            error: error.message || "Failed to fetch suppliers",
            success: false
        }, { status: 500 });
    }
}

