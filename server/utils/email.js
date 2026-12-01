import {
    BOWIZZY_MAIL_API_URL,
    getEmailSender,
} from "../config/application.js";

const MAIL_REQUEST_TIMEOUT_MS = 15000;

export const sendEmail = async (to, subject, html) => {
    try {
        const from = getEmailSender();
        const controller = new AbortController();
        const timeout = setTimeout(
            () => controller.abort(),
            MAIL_REQUEST_TIMEOUT_MS
        );

        try {
            const response = await fetch(BOWIZZY_MAIL_API_URL, {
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

            console.log("Email sent:", result.messageId);
            return { messageId: result.messageId };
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
