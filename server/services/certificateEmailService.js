import { prisma } from "../config/prisma.js";
import { sendEmail } from "../utils/email.js";
import { getAdminRegistrations } from "./adminService.js";

const STALE_SENDING_WINDOW_MS = 15 * 60 * 1000;
const RETRYABLE_STATUSES = ["PENDING", "FAILED"];

export const isValidCertificateRecipient = (email) =>
    typeof email === "string" &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());

const escapeHtml = (value) =>
    String(value ?? "")
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#39;");

const sanitizeError = (error) =>
    String(error?.message || "Email delivery failed")
        .replace(/[\r\n\t]+/g, " ")
        .replace(/(password|authorization|token|secret|api[\s_-]?key)\s*[:=]\s*\S+/gi, "$1=[redacted]")
        .slice(0, 1000);

const createEmailHtml = ({
    studentName,
    workshopName,
    workshopDate,
    feedbackUrl,
}) => {
    const name = escapeHtml(studentName);
    const workshop = escapeHtml(workshopName);
    const date = escapeHtml(
        workshopDate
            ? new Intl.DateTimeFormat("en-IN", {
                  day: "numeric",
                  month: "long",
                  year: "numeric",
                  timeZone: "UTC",
              }).format(workshopDate)
            : "—"
    );
    const link = escapeHtml(feedbackUrl);

    return `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head>
<body style="margin:0;padding:24px 12px;background:#f3f6fb;font-family:Arial,Helvetica,sans-serif;color:#26344a;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:620px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;">
    <tr><td style="padding:24px 30px;background:#173b70;color:#ffffff;">
      <p style="margin:0;font-size:12px;font-weight:bold;letter-spacing:1.5px;text-transform:uppercase;">Workshop Management</p>
      <h1 style="margin:10px 0 0;font-size:23px;line-height:1.3;">Share your workshop feedback</h1>
    </td></tr>
    <tr><td style="padding:28px 30px;font-size:15px;line-height:1.7;">
      <p style="margin:0 0 16px;">Dear ${name},</p>
      <p style="margin:0 0 16px;">Thank you for participating in <strong>${workshop}</strong>. Please share your feedback about the workshop. Once submitted, you can view and download your available certificate from the workshop page.</p>
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:22px 0;background:#f5f8fd;border:1px solid #e5ebf4;border-radius:8px;">
        <tr><td style="padding:14px 16px;color:#637189;font-size:13px;">Workshop</td><td style="padding:14px 16px;text-align:right;color:#1d355f;font-size:13px;font-weight:bold;">${workshop}</td></tr>
        <tr><td style="padding:0 16px 14px;color:#637189;font-size:13px;">Workshop Date</td><td style="padding:0 16px 14px;text-align:right;color:#1d355f;font-size:13px;font-weight:bold;">${date}</td></tr>
      </table>
      <p style="margin:24px 0;text-align:center;"><a href="${link}" style="display:inline-block;padding:12px 22px;background:#173b70;border-radius:6px;color:#ffffff;font-weight:bold;text-decoration:none;">Give feedback and download certificate</a></p>
      <p style="margin:0 0 16px;">Sign in to the College Workshop Registration and Certificate Management System, submit the feedback, and then view or download your available certificate.</p>
      <p style="margin:0 0 16px;">Thank you for being part of this workshop.</p>
      <p style="margin:0;">Regards,<br><strong>Workshop Management Team</strong></p>
    </td></tr>
  </table>
  <p style="max-width:620px;margin:16px auto 0;color:#7b8798;text-align:center;font-size:11px;line-height:1.5;">This is an automated workshop feedback and certificate message.</p>
</body>
</html>`;
};

const createWorkshopFeedbackUrl = (workshopId) => {
    const configuredBaseUrl = process.env.APP_BASE_URL?.trim();
    const vercelHost =
        process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim() ||
        process.env.VERCEL_URL?.trim();
    const vercelBaseUrl = vercelHost
        ? /^https?:\/\//i.test(vercelHost)
            ? vercelHost
            : `https://${vercelHost}`
        : "";
    const localBaseUrl =
        process.env.NODE_ENV === "production"
            ? ""
            : `http://localhost:${process.env.PORT?.trim() || "3000"}`;
    const baseUrlValue =
        configuredBaseUrl || vercelBaseUrl || localBaseUrl;

    if (!baseUrlValue) {
        throw new Error(
            "APP_BASE_URL or a Vercel deployment URL is not configured"
        );
    }

    let baseUrl;
    try {
        baseUrl = new URL(baseUrlValue);
    } catch {
        throw new Error(
            "APP_BASE_URL or the Vercel deployment URL must be a valid absolute URL"
        );
    }

    if (!["http:", "https:"].includes(baseUrl.protocol)) {
        throw new Error("APP_BASE_URL must use HTTP or HTTPS");
    }

    return new URL(
        `/workshops/${encodeURIComponent(String(workshopId))}#feedback`,
        baseUrl.origin
    ).toString();
};

const toCertificateWithRegistration = (registration) => {
    if (!registration?.certificate) return null;
    return {
        ...registration.certificate,
        registration: {
            status: registration.status,
            user: registration.user,
            workshop: registration.workshop,
        },
    };
};

const getCertificate = async (certificateId) => {
    const id = Number(certificateId);
    if (!Number.isInteger(id) || id <= 0) {
        throw new Error("INVALID_CERTIFICATE_ID");
    }

    const registrations = await getAdminRegistrations([id]);
    const registration = registrations.find(
        (candidate) => candidate.certificate?.certificateId === id
    );
    const certificate = toCertificateWithRegistration(registration);

    if (!certificate) {
        throw new Error("CERTIFICATE_NOT_FOUND");
    }
    if (
        certificate.generationStatus !== "GENERATED" ||
        certificate.approvalStatus !== "APPROVED"
    ) {
        throw new Error("CERTIFICATE_NOT_ELIGIBLE");
    }
    if (certificate.emailStatus === "SENT") {
        throw new Error("EMAIL_ALREADY_SENT");
    }
    if (certificate.emailStatus === "SENDING") {
        throw new Error("EMAIL_ALREADY_SENDING");
    }
    const recipient = certificate.registration?.user?.email?.trim();
    if (
        !certificate.registration?.user ||
        !certificate.registration?.workshop ||
        !isValidCertificateRecipient(recipient)
    ) {
        throw new Error("INVALID_RECIPIENT_EMAIL");
    }

    return { certificate, recipient };
};

const throwForCurrentState = (certificate) => {
    if (!certificate) throw new Error("CERTIFICATE_NOT_FOUND");
    if (certificate.generationStatus !== "GENERATED" || certificate.approvalStatus !== "APPROVED") {
        throw new Error("CERTIFICATE_NOT_ELIGIBLE");
    }
    if (certificate.emailStatus === "SENT") throw new Error("EMAIL_ALREADY_SENT");
    if (certificate.emailStatus === "SENDING") throw new Error("EMAIL_ALREADY_SENDING");
    throw new Error("EMAIL_NOT_RETRYABLE");
};

const claimEmailAttempt = async (certificateId, allowedStatuses) => {
    const { certificate, recipient } = await getCertificate(certificateId);

    if (certificate.emailStatus === "SENT") {
        throw new Error("EMAIL_ALREADY_SENT");
    }
    if (certificate.emailStatus === "SENDING") {
        throw new Error("EMAIL_ALREADY_SENDING");
    }
    if (!allowedStatuses.includes(certificate.emailStatus)) {
        throw new Error("EMAIL_NOT_RETRYABLE");
    }

    const attemptAt = new Date(Math.floor(Date.now() / 1000) * 1000);
    const claim = await prisma.certificate.updateMany({
        where: {
            certificateId: certificate.certificateId,
            generationStatus: "GENERATED",
            approvalStatus: "APPROVED",
            emailStatus: { in: allowedStatuses },
        },
        data: {
            emailStatus: "SENDING",
            emailAttempts: { increment: 1 },
            emailLastAttemptAt: attemptAt,
            emailError: null,
            emailMessageId: null,
            emailedAt: null,
        },
    });

    if (claim.count !== 1) {
        const current = await prisma.certificate.findUnique({
            where: { certificateId: certificate.certificateId },
            select: {
                generationStatus: true,
                approvalStatus: true,
                emailStatus: true,
            },
        });
        throwForCurrentState(current);
    }

    return { certificate, recipient, attemptAt };
};

const updateAttemptFailure = async (certificateId, attemptAt, error) => {
    const message = sanitizeError(error);
    const updated = await prisma.certificate.updateMany({
        where: {
            certificateId,
            emailStatus: "SENDING",
            emailLastAttemptAt: attemptAt,
        },
        data: {
            emailStatus: "FAILED",
            emailError: message,
            emailMessageId: null,
            emailedAt: null,
        },
    });

    if (updated.count !== 1) {
        throw new Error("EMAIL_STATUS_UPDATE_FAILED");
    }

    const deliveryError = new Error("CERTIFICATE_EMAIL_FAILED");
    deliveryError.deliveryMessage = message;
    throw deliveryError;
};

const deliverCertificateEmail = async (certificateId, allowedStatuses) => {
    const { certificate, recipient, attemptAt } = await claimEmailAttempt(
        certificateId,
        allowedStatuses
    );
    const { user, workshop } = certificate.registration;

    let info;
    try {
        const subjectWorkshopName = workshop.workshopName.replace(/[\r\n]+/g, " ").trim();
        info = await sendEmail(
            recipient,
            `Your Workshop Certificate - ${subjectWorkshopName}`,
            createEmailHtml({
                studentName: user.fullName,
                workshopName: workshop.workshopName,
                workshopDate: workshop.workshopDate,
                feedbackUrl: createWorkshopFeedbackUrl(
                    workshop.workshopId
                ),
            }),
        );
    } catch (error) {
        await updateAttemptFailure(certificate.certificateId, attemptAt, error);
    }

    const emailedAt = new Date();
    const saved = await prisma.certificate.updateMany({
        where: {
            certificateId: certificate.certificateId,
            emailStatus: "SENDING",
            emailLastAttemptAt: attemptAt,
        },
        data: {
            emailStatus: "SENT",
            emailMessageId: info?.messageId || null,
            emailLastAttemptAt: attemptAt,
            emailedAt,
            emailError: null,
        },
    });

    if (saved.count !== 1) {
        console.error(
            `[CertificateEmailService] Email accepted for certificate ${certificate.certificateId}, but delivery status could not be saved.`
        );
        throw new Error("EMAIL_STATUS_UPDATE_FAILED");
    }

    return {
        certificateId: certificate.certificateId,
        emailStatus: "SENT",
        emailAttempts: certificate.emailAttempts + 1,
        emailMessageId: info?.messageId || null,
        emailedAt,
    };
};

export const recoverStaleCertificateEmailAttempts = async () => {
    const cutoff = new Date(Date.now() - STALE_SENDING_WINDOW_MS);
    return prisma.certificate.updateMany({
        where: {
            emailStatus: "SENDING",
            OR: [
                { emailLastAttemptAt: null },
                { emailLastAttemptAt: { lt: cutoff } },
            ],
        },
        data: {
            emailStatus: "FAILED",
            emailError: "The previous email attempt did not finish in time. Retry delivery.",
        },
    });
};

export const sendCertificateEmail = async (certificateId) => {
    await recoverStaleCertificateEmailAttempts();
    return deliverCertificateEmail(certificateId, ["PENDING"]);
};

export const retryCertificateEmail = async (certificateId) => {
    await recoverStaleCertificateEmailAttempts();
    return deliverCertificateEmail(certificateId, ["FAILED"]);
};

const isValidCandidate = (certificate) =>
    certificate.generationStatus === "GENERATED" &&
    certificate.approvalStatus === "APPROVED" &&
    RETRYABLE_STATUSES.includes(certificate.emailStatus) &&
    certificate.registration?.status === "REGISTERED" &&
    Boolean(certificate.registration?.user) &&
    Boolean(certificate.registration?.workshop) &&
    isValidCertificateRecipient(certificate.registration?.user?.email);

const summarizeDeliveryFailure = (error) =>
    error.deliveryMessage || sanitizeError(error);

const processBatch = async (certificates, send) => {
    let sent = 0;
    let failed = 0;
    let skipped = 0;
    const results = [];

    for (const certificate of certificates) {
        const student = certificate.registration?.user;
        const baseResult = {
            certificateId: certificate.certificateId,
            student: student?.fullName || null,
            email: student?.email || null,
        };

        try {
            const result = await send(certificate.certificateId);
            sent += 1;
            results.push({ ...baseResult, status: "SENT", emailMessageId: result.emailMessageId });
        } catch (error) {
            if (
                error.message === "EMAIL_ALREADY_SENT" ||
                error.message === "EMAIL_ALREADY_SENDING" ||
                error.message === "CERTIFICATE_NOT_ELIGIBLE" ||
                error.message === "EMAIL_NOT_RETRYABLE"
            ) {
                skipped += 1;
                results.push({
                    ...baseResult,
                    status: "SKIPPED",
                    error: error.message,
                });
            } else {
                failed += 1;
                results.push({
                    ...baseResult,
                    status: "FAILED",
                    error: summarizeDeliveryFailure(error),
                });
            }
        }
    }

    return {
        success: failed === 0,
        totalEligible: certificates.length,
        sent,
        failed,
        skipped,
        results,
    };
};

export const sendAllEligibleCertificateEmails = async () => {
    await recoverStaleCertificateEmailAttempts();
    const registrations = await getAdminRegistrations();
    const eligible = registrations
        .map(toCertificateWithRegistration)
        .filter((certificate) => certificate && isValidCandidate(certificate))
        .sort((left, right) => left.certificateId - right.certificateId);
    return processBatch(eligible, (id) =>
        deliverCertificateEmail(id, RETRYABLE_STATUSES)
    );
};

export const retryFailedCertificateEmails = async () => {
    await recoverStaleCertificateEmailAttempts();
    const registrations = await getAdminRegistrations();
    const failed = registrations
        .map(toCertificateWithRegistration)
        .filter(
            (certificate) =>
                certificate &&
                certificate.generationStatus === "GENERATED" &&
                certificate.approvalStatus === "APPROVED" &&
                certificate.emailStatus === "FAILED" &&
                certificate.registration.status === "REGISTERED" &&
                isValidCertificateRecipient(certificate.registration.user?.email)
        )
        .sort((left, right) => left.certificateId - right.certificateId);
    return processBatch(failed, (id) => retryCertificateEmail(id));
};

export const sendCertificateEmailsForIds = async (certificateIds) => {
    if (
        !Array.isArray(certificateIds) ||
        certificateIds.some((id) => !Number.isInteger(id) || id <= 0)
    ) {
        throw new Error("INVALID_CERTIFICATE_IDS");
    }

    const ids = [...new Set(certificateIds)];
    if (ids.length === 0) {
        return {
            success: true,
            totalEligible: 0,
            sent: 0,
            failed: 0,
            skipped: 0,
            results: [],
        };
    }

    await recoverStaleCertificateEmailAttempts();
    const registrations = await getAdminRegistrations(ids);
    const eligible = registrations
        .map(toCertificateWithRegistration)
        .filter((certificate) => certificate && isValidCandidate(certificate))
        .sort((left, right) => left.certificateId - right.certificateId);

    return processBatch(eligible, (id) =>
        deliverCertificateEmail(id, RETRYABLE_STATUSES)
    );
};
