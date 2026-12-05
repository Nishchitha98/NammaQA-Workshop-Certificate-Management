
import puppeteer from "puppeteer";
import chromium from "@sparticuz/chromium";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const templatePath = path.resolve(
    __dirname,
    "../../templates/certificate-template.html"
);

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
        if (
            value === undefined ||
            value === null ||
            String(value).trim() === ""
        ) {
            throw new Error(`${key} is required to generate the certificate.`);
        }
    }

    const safeDate = workshopDate instanceof Date
        ? workshopDate.toLocaleDateString("en-IN", {
            day: "numeric",
            month: "long",
            year: "numeric",
            timeZone: "UTC",
        })
        : String(workshopDate);

    const isVercel = Boolean(process.env.VERCEL);

    const browser = await puppeteer.launch({
        headless: isVercel ? "shell" : true,
        args: isVercel
            ? await puppeteer.defaultArgs({
                args: chromium.args,
                headless: "shell",
            })
            : ["--no-sandbox", "--disable-setuid-sandbox"],
        ...(isVercel
            ? { executablePath: await chromium.executablePath() }
            : {}),
    });

    try {
        const page = await browser.newPage();

        await page.setViewport({
            width: 1404,
            height: 993,
            deviceScaleFactor: 1,
        });

        await page.goto(pathToFileURL(templatePath).href, {
            waitUntil: "networkidle0",
        });

        await page.evaluate(
            ({
                studentName,
                workshopName,
                workshopDate,
                certificateNumber,
            }) => {
                document.querySelector("#studentName").textContent =
                    studentName;

                const certificateNumberElement =
                    document.querySelector("#certificateNumber");

                if (certificateNumberElement) {
                    certificateNumberElement.textContent =
                        `Certificate No. ${certificateNumber}`;
                }

                const details =
                    document.querySelector("#completionText");

                details.replaceChildren(
                    "has successfully completed the ",
                    Object.assign(document.createElement("strong"), {
                        textContent: workshopName,
                    }),
                    " conducted on ",
                    Object.assign(document.createElement("strong"), {
                        textContent: workshopDate,
                    }),
                    ". We commend your commitment and hard work."
                );
            },
            {
                studentName: String(studentName).trim(),
                workshopName: String(workshopName).trim(),
                workshopDate: safeDate,
                certificateNumber: String(certificateNumber).trim(),
            }
        );

        const pdfBytes = await page.pdf({
            width: "297mm",
            height: "210mm",
            printBackground: true,
            preferCSSPageSize: true,
            margin: {
                top: 0,
                right: 0,
                bottom: 0,
                left: 0,
            },
        });

        return Buffer.from(pdfBytes);

    } finally {
        await browser.close();
    }
}
