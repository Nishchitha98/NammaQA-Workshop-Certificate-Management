import puppeteer from "puppeteer";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const templatePath = path.resolve(__dirname, "../../templates/certificate-template.html");

export async function generateCertificatePdf({
    studentName,
    workshopName,
    workshopDate,
    certificateNumber,
}) {
    for (const [key, value] of Object.entries({
        studentName,
        workshopName,
        workshopDate,
        certificateNumber,
    })) {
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
        await page.goto(pathToFileURL(templatePath).href, { waitUntil: "networkidle0" });

        await page.evaluate(({ studentName, workshopName, workshopDate, certificateNumber }) => {
            document.querySelector("#studentName").textContent = studentName;
            const details = document.querySelector("#completionText");
            details.replaceChildren(
                "has successfully completed the ",
                Object.assign(document.createElement("strong"), { textContent: workshopName }),
                " conducted on ",
                Object.assign(document.createElement("strong"), { textContent: workshopDate }),
                ". We commend your commitment and hard work."
            );
            document.querySelector("#certificateNumber").textContent =
                `Certificate No. ${certificateNumber}`;
        }, {
            studentName: String(studentName).trim(),
            workshopName: String(workshopName).trim(),
            workshopDate: safeDate,
            certificateNumber: String(certificateNumber).trim(),
        });

        await page.evaluate(async () => {
            await document.fonts.ready;
        });

        const pdf = await page.pdf({
            width: "297mm",
            height: "210mm",
            printBackground: true,
            preferCSSPageSize: true,
            margin: { top: 0, right: 0, bottom: 0, left: 0 },
        });

        return Buffer.from(pdf);
    } finally {
        await browser.close();
    }
}
