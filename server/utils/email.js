
import dotenv from "dotenv";

dotenv.config();

const DEFAULT_MAIL_API_URL = "https://bowizzy-mail.vercel.app/api/sendMail";
const MAIL_REQUEST_TIMEOUT_MS = 15000;

export const sendEmail = async (to, subject, html) => {
    try {
        const from = process.env.EMAIL_FROM?.trim();
        if (!from) {
            throw new Error(
                "EMAIL_FROM is not configured. Set it to the address authenticated by the mail service."
            );
        }

        const mailApiUrl =
            process.env.MAIL_API_URL?.trim() || DEFAULT_MAIL_API_URL;
        const controller = new AbortController();
        const timeout = setTimeout(
            () => controller.abort(),
            MAIL_REQUEST_TIMEOUT_MS
        );

        try {
            const response = await fetch(mailApiUrl, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Accept: "application/json",
                },
                body: JSON.stringify({
                    from: `"Workshop Management" <${from}>`,
                    to,
                    subject,
                    html,
                }),
                cache: "no-store",
                signal: controller.signal,
            });

            const responseText = await response.text();
            let result;
            try {
                result = JSON.parse(responseText);
            } catch {
                throw new Error(
                    `Mail service returned an invalid response (HTTP ${response.status})`
                );
            }

            if (!response.ok || result.success !== true) {
                throw new Error(
                    result.error ||
                        `Mail service request failed (HTTP ${response.status})`
                );
            }

            if (!result.messageId) {
                throw new Error("Mail service did not return a message ID");
            }

            const info = { messageId: result.messageId };
            console.log("Email sent:", info.messageId);
            return info;
        } catch (error) {
            if (error?.name === "AbortError") {
                throw new Error("Mail service request timed out after 15 seconds");
            }
            throw error;
        } finally {
            clearTimeout(timeout);
        }
    } catch (error) {
        console.error(
            "Email sending failed:",
            error instanceof Error ? error.message : error
        );
        throw error;
    }
};
