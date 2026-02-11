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

        const fields = JSON.stringify(["name", "image", "parent_item_group", "is_group"]);

        const url = `${baseUrl}/api/resource/Item Group?fields=${encodeURIComponent(fields)}&limit_page_length=100&order_by=name asc`;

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
            console.error("ERP get-item-groups error:", errorText);
            return NextResponse.json({ error: "Failed to fetch item groups", details: errorText }, { status: 500 });
        }

        const result = await res.json();
        const groups = (result?.data || []).map((group: any) => {
            let imageUrl = null;
            if (group.image) {
                const imgPath = group.image.startsWith("http")
                    ? new URL(group.image).pathname
                    : group.image;
                imageUrl = `/api/erp/proxy-image?url=${encodeURIComponent(imgPath)}`;
            }
            return {
                id: group.name,
                name: group.name,
                image: imageUrl,
                parentGroup: group.parent_item_group || "",
                isGroup: group.is_group || 0,
            };
        });

        return NextResponse.json({
            success: true,
            groups,
            total: groups.length,
        });
    } catch (error: any) {
        console.error("Error fetching item groups:", error);
        return NextResponse.json({ error: error.message || "Failed to fetch item groups", success: false }, { status: 500 });
    }
}
