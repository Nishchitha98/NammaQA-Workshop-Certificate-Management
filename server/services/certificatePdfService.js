import puppeteer from "puppeteer";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const templatePath = path.resolve(__dirname, "../../templates/certificate-template.html");

/**
 * Generates a personalized A4-landscape workshop certificate PDF.
 * This is a standalone template renderer; it does not access Prisma,
 * Google Drive, email, or modify database records.
 *
 * @param {{ studentName: string, workshopName: string, workshopDate: string|Date, outputPath: string }} options
 * @returns {Promise<string>} Absolute path to the generated PDF.
 */
export async function generateCertificatePdf({
    studentName,
    workshopName,
    workshopDate,
    outputPath,
}) {
    for (const [key, value] of Object.entries({ studentName, workshopName, workshopDate, outputPath })) {
        if (value === undefined || value === null || String(value).trim() === "") {
            throw new Error(`${key} is required to generate the certificate.`);
        }
    }

    const safeDate = workshopDate instanceof Date
        ? workshopDate.toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })
        : String(workshopDate);

    const browser = await puppeteer.launch({
        headless: true,
        args: ["--no-sandbox", "--disable-setuid-sandbox"],
    });

    try {
        const page = await browser.newPage();
        await page.setViewport({ width: 1404, height: 993, deviceScaleFactor: 1 });
        await page.goto(`file://${templatePath}`, { waitUntil: "networkidle0" });

        await page.evaluate(({ studentName, workshopName, workshopDate }) => {
            // textContent prevents user-provided values from being interpreted as HTML.
            document.querySelector("#studentName").textContent = studentName;
            const details = document.querySelector("#completionText");
            details.replaceChildren(
                "has successfully completed the ",
                Object.assign(document.createElement("strong"), { textContent: workshopName }),
                " conducted on ",
                Object.assign(document.createElement("strong"), { textContent: workshopDate }),
                ". We commend your commitment and hard work."
            );
        }, { studentName: String(studentName).trim(), workshopName: String(workshopName).trim(), workshopDate: safeDate });

        await page.pdf({
            path: outputPath,
            width: "297mm",
            height: "210mm",
            printBackground: true,
            preferCSSPageSize: true,
            margin: { top: 0, right: 0, bottom: 0, left: 0 },
        });

        await fs.access(outputPath);
        return path.resolve(outputPath);
    } finally {
        await browser.close();
    }
}
