import { NextRequest, NextResponse } from "next/server";
import { erpGet } from "@/lib/erp";

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
    try {
        const { searchParams } = new URL(req.url);
        const name = searchParams.get("name");

        if (!name) {
            return NextResponse.json({ error: "Supplier name is required" }, { status: 400 });
        }

        const token = process.env.ERP_API_TOKEN;
        if (!token) {
            return NextResponse.json({ error: "Server configuration missing" }, { status: 500 });
        }

        // Fetch single supplier details
        // In ERPNext, getting a single resource by name returns all fields including Text/HTML fields
        const result = await erpGet(`/api/resource/Supplier/${encodeURIComponent(name)}`, token);

        if (!result || (!result.data && !result.message)) {
            return NextResponse.json({ error: "Supplier not found" }, { status: 404 });
        }

        const supplier = result.data || result.message || result;

        return NextResponse.json({
            success: true,
            supplier: {
                ...supplier,
                // Ensure agreementHtml is consistently named for the frontend
                agreementHtml: supplier.custom_company_name ||
                    supplier.custom_cpmpany_name ||
                    supplier.custom_agreement_html ||
                    supplier.custom_company_agreement ||
                    supplier.custom_agreement ||
                    supplier.custom_agreement_text ||
                    supplier.custom_html_agreement || ""
            }
        });

    } catch (error: any) {
        console.error("Error fetching single supplier:", error);
        return NextResponse.json({
            error: error.message || "Failed to fetch supplier",
            success: false
        }, { status: 500 });
    }
}
