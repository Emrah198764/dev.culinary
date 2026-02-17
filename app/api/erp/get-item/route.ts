import { NextRequest, NextResponse } from "next/server";
import { formatToken } from "@/lib/erp";

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
    try {
        const token = process.env.ERP_API_TOKEN;
        const baseUrl = process.env.NEXT_PUBLIC_ERP_BASE_URL;

        if (!token || !baseUrl) {
            return NextResponse.json({ error: "Server configuration missing" }, { status: 500 });
        }

        const { searchParams } = new URL(req.url);
        const id = searchParams.get("id");

        if (!id) {
            return NextResponse.json({ error: "Item ID is required" }, { status: 400 });
        }

        const fields = JSON.stringify([
            "name",
            "item_name",
            "item_group",
            "image",
            "standard_rate",
            "stock_uom",
            "description",
            "brand",
            "custom_supplier_list"
        ]);

        const url = `${baseUrl}/api/resource/Item/${encodeURIComponent(id)}?fields=${encodeURIComponent(fields)}`;

        const res = await fetch(url, {
            method: "GET",
            headers: {
                "Content-Type": "application/json",
                "Authorization": formatToken(token),
            },
            cache: "no-store",
        });

        if (!res.ok) {
            const errorText = await res.text();
            console.error("ERP get-item error:", errorText);
            return NextResponse.json({ error: "Failed to fetch item", details: errorText }, { status: 500 });
        }

        const result = await res.json();
        const item = result.data;

        let imageUrl = null;
        if (item.image) {
            const imgPath = item.image.startsWith("http")
                ? new URL(item.image).pathname
                : item.image;
            imageUrl = `/api/erp/proxy-image?url=${encodeURIComponent(imgPath)}`;
        }

        const formattedItem = {
            id: item.name,
            name: item.item_name || item.name,
            itemGroup: item.item_group || "",
            image: imageUrl,
            price: item.standard_rate || 0,
            uom: item.stock_uom || "Nos",
            description: item.description || "",
            brand: item.brand || item.custom_supplier_list || "",
        };

        return NextResponse.json({
            success: true,
            item: formattedItem,
        });
    } catch (error: any) {
        console.error("Error fetching item:", error);
        return NextResponse.json({ error: error.message || "Failed to fetch item", success: false }, { status: 500 });
    }
}
