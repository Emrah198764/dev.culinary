import { NextRequest, NextResponse } from "next/server";
import { htmlToPdfBuffer } from "@/lib/pdf-utils";

export const dynamic = 'force-dynamic';
export const maxDuration = 60; // Increase timeout to 60s
export const api = {
    bodyParser: {
        sizeLimit: '10mb',
    },
};

export async function POST(req: NextRequest) {
    try {
        const { html, filename } = await req.json();

        if (!html) {
            return NextResponse.json({ error: "HTML content is required" }, { status: 400 });
        }

        console.log(`Received PDF conversion request for ${filename}. HTML length: ${html.length}`);

        const pdfBuffer = await htmlToPdfBuffer(html);

        if (!pdfBuffer) {
            console.error(`PDF generation failed for ${filename}`);
            return NextResponse.json({ error: "Failed to generate PDF" }, { status: 500 });
        }

        console.log(`Successfully generated PDF for ${filename}. Buffer size: ${pdfBuffer.length}`);

        const uint8Array = new Uint8Array(pdfBuffer);
        return new NextResponse(uint8Array, {
            headers: {
                "Content-Type": "application/pdf",
                "Content-Disposition": `attachment; filename="${filename || "agreement"}.pdf"`,
                "Content-Length": pdfBuffer.length.toString(),
            },
        });

    } catch (error: any) {
        console.error("Error in convert-html-to-pdf:", error);
        return NextResponse.json({ error: error.message || "Failed to convert HTML to PDF" }, { status: 500 });
    }
}
