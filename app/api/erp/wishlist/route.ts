import { NextRequest, NextResponse } from "next/server";
import { erpGet, erpPut } from "@/lib/erp";

export async function GET(req: NextRequest) {
    try {
        const { searchParams } = new URL(req.url);
        const email = searchParams.get("email");

        if (!email) {
            return NextResponse.json({ error: "Email required" }, { status: 400 });
        }

        const token = process.env.ERP_API_TOKEN;
        if (!token) return NextResponse.json({ error: "Token missing" }, { status: 500 });

        // 1. Lead'i Bul
        const leadFilters = encodeURIComponent(JSON.stringify([["email_id", "=", email]]));
        const leadResult = await erpGet(`/api/resource/Lead?filters=${leadFilters}&fields=["name","custom_wishlist"]&limit_page_length=1`, token);
        const leads = leadResult?.data || (Array.isArray(leadResult) ? leadResult : []);

        if (leads.length === 0) {
            return NextResponse.json({ success: false, message: "No lead found" });
        }

        const lead = leads[0];
        let wishlist: string[] = [];

        if (lead.custom_wishlist) {
            try {
                // JSON string ise parse et, değilse virgülle ayrılmıştır
                if (lead.custom_wishlist.trim().startsWith("[")) {
                    wishlist = JSON.parse(lead.custom_wishlist);
                } else {
                    wishlist = lead.custom_wishlist.split(",").map((s: string) => s.trim()).filter(Boolean);
                }
            } catch (e) {
                console.error("Error parsing wishlist:", e);
                wishlist = [];
            }
        }

        return NextResponse.json({ success: true, wishlist });

    } catch (e: any) {
        return NextResponse.json({ error: e.message || "Server Error" }, { status: 500 });
    }
}

export async function POST(req: NextRequest) {
    try {
        const { email, wishlist } = await req.json();

        if (!email) return NextResponse.json({ error: "Email required" }, { status: 400 });
        if (!Array.isArray(wishlist)) return NextResponse.json({ error: "Invalid wishlist format" }, { status: 400 });

        const token = process.env.ERP_API_TOKEN;
        if (!token) return NextResponse.json({ error: "Token missing" }, { status: 500 });

        // 1. Lead'i Bul
        const leadFilters = encodeURIComponent(JSON.stringify([["email_id", "=", email]]));
        const leadResult = await erpGet(`/api/resource/Lead?filters=${leadFilters}&fields=["name"]&limit_page_length=1`, token);
        const leads = leadResult?.data || (Array.isArray(leadResult) ? leadResult : []);

        if (leads.length === 0) {
            return NextResponse.json({ success: false, message: "No lead found" });
        }

        const leadName = leads[0].name;

        // 2. Wishlist'i güncelle
        // JSON string olarak kaydet
        const updateData = {
            custom_wishlist: JSON.stringify(wishlist)
        };

        const updateResult = await erpPut(`/api/resource/Lead/${encodeURIComponent(leadName)}`, updateData, token);

        if (!updateResult.data) {
            throw new Error("Failed to update wishlist on ERP");
        }

        return NextResponse.json({ success: true, wishlist });

    } catch (e: any) {
        console.error("Wishlist Update Error:", e);
        return NextResponse.json({ error: e.message || "Server Error" }, { status: 500 });
    }
}
