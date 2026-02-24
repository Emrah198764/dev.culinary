import { PDFDocument } from "pdf-lib";

/**
 * HTML içeriğini PDF buffer'ına çevirir (Puppeteer kullanarak)
 * Sadece server tarafında çalıştırılmalıdır.
 */
export async function htmlToPdfBuffer(html: string): Promise<Buffer> {
    try {
        console.log("[htmlToPdfBuffer] Importing puppeteer...");
        const puppeteer = await import("puppeteer");
        // Handle different import styles
        const launch = puppeteer.launch || (puppeteer as any).default?.launch || (puppeteer as any).default;

        if (!launch || typeof launch !== 'function') {
            console.error("[htmlToPdfBuffer] Failed to find launch function in puppeteer module", {
                keys: Object.keys(puppeteer),
                defaultKeys: (puppeteer as any).default ? Object.keys((puppeteer as any).default) : 'no default'
            });
            throw new Error("Puppeteer launch function not found");
        }

        console.log("[htmlToPdfBuffer] Launching browser...");
        const browser = await launch({
            headless: true,
            args: ["--no-sandbox"],
            timeout: 30000,
        });
        console.log("[htmlToPdfBuffer] Browser launched successfully.");
        try {
            console.log("[htmlToPdfBuffer] Creating new page and setting content...");
            const page = await browser.newPage();
            const fullHtml = `<!DOCTYPE html><html><head><meta charset="UTF-8"><style>body{font-family:'Segoe UI',Arial,sans-serif;margin:0;padding:40px;line-height:1.6;} @media print{body{padding:0;}}</style></head><body>${html}</body></html>`;

            // Set content with a faster wait strategy
            await page.setContent(fullHtml, { waitUntil: "load", timeout: 15000 });

            // Wait an extra bit for any late fonts/images
            await new Promise(r => setTimeout(r, 1000));

            console.log("[htmlToPdfBuffer] Content set, generating PDF...");
            const pdfBuffer = await page.pdf({
                format: "A4",
                printBackground: true,
                margin: { top: "20mm", right: "20mm", bottom: "20mm", left: "20mm" },
            });
            return Buffer.from(pdfBuffer);
        } finally {
            await browser.close();
        }
    } catch (e: any) {
        console.error("❌ HTML to PDF conversion failed:", e);
        throw e;
    }
}
