import { PDFDocument } from "pdf-lib";

/**
 * HTML içeriğini PDF buffer'ına çevirir (Puppeteer kullanarak)
 * Sadece server tarafında çalıştırılmalıdır.
 */
export async function htmlToPdfBuffer(html: string): Promise<Buffer | null> {
    try {
        const puppeteer = await import("puppeteer");
        const browser = await puppeteer.default.launch({
            headless: true,
            args: ["--no-sandbox", "--disable-setuid-sandbox"],
        });
        try {
            const page = await browser.newPage();
            const fullHtml = `<!DOCTYPE html><html><head><meta charset="UTF-8"><style>body{font-family:'Segoe UI',Arial,sans-serif;margin:0;padding:40px;line-height:1.6;} @media print{body{padding:0;}}</style></head><body>${html}</body></html>`;
            await page.setContent(fullHtml, { waitUntil: "networkidle0", timeout: 15000 });
            const pdfBuffer = await page.pdf({
                format: "A4",
                printBackground: true,
                margin: { top: "20mm", right: "20mm", bottom: "20mm", left: "20mm" },
            });
            return Buffer.from(pdfBuffer);
        } finally {
            await browser.close();
        }
    } catch (e) {
        console.error("❌ HTML to PDF conversion failed:", e);
        return null;
    }
}
