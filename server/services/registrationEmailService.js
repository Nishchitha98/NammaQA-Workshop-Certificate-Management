import { sendEmail } from "../utils/email.js";

const escapeHtml = (value) =>
    String(value ?? "")
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#39;");

const formatWorkshopDate = (value) => {
    if (!value) return "To be announced";

    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "To be announced";

    return new Intl.DateTimeFormat("en-IN", {
        day: "numeric",
        month: "long",
        year: "numeric",
        timeZone: "UTC",
    }).format(date);
};

const formatWorkshopTime = (value) => {
    if (!value) return null;

    const time = new Date(value);
    if (Number.isNaN(time.getTime())) return null;

    return new Intl.DateTimeFormat("en-IN", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
        timeZone: "UTC",
    }).format(time);
};

export const sendWorkshopRegistrationConfirmation = async (user, workshop) => {
    const studentName = escapeHtml(user.fullName);
    const workshopName = escapeHtml(workshop.workshopName);
    const venue = escapeHtml(workshop.venue || "To be announced");
    const organizer = escapeHtml(workshop.organizer || "NammaQA");
    const date = escapeHtml(formatWorkshopDate(workshop.workshopDate));
    const startTime = formatWorkshopTime(workshop.startTime);
    const endTime = formatWorkshopTime(workshop.endTime);
    const time = escapeHtml(
        [startTime, endTime].filter(Boolean).join(" – ") || "To be announced"
    );
    const subjectWorkshopName = workshop.workshopName
        .replace(/[\r\n]+/g, " ")
        .trim();

    return sendEmail(
        user.email,
        `Registration confirmed: ${subjectWorkshopName}`,
        `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head>
<body style="margin:0;padding:24px 12px;background:#f3f6fb;font-family:Arial,Helvetica,sans-serif;color:#26344a;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:620px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;">
    <tr><td style="padding:24px 30px;background:#173b70;color:#ffffff;">
      <p style="margin:0;font-size:12px;font-weight:bold;letter-spacing:1.5px;text-transform:uppercase;">Workshop Registration</p>
      <h1 style="margin:10px 0 0;font-size:23px;line-height:1.3;">Congratulations, you&apos;re registered!</h1>
    </td></tr>
    <tr><td style="padding:28px 30px;font-size:15px;line-height:1.7;">
      <p style="margin:0 0 16px;">Dear ${studentName},</p>
      <p style="margin:0 0 20px;">Your registration for <strong>${workshopName}</strong> is confirmed. We look forward to seeing you there.</p>
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f5f8fd;border:1px solid #e5ebf4;border-radius:8px;">
        <tr><td style="padding:12px 16px;color:#637189;font-size:13px;">Workshop</td><td style="padding:12px 16px;text-align:right;color:#1d355f;font-size:13px;font-weight:bold;">${workshopName}</td></tr>
        <tr><td style="padding:0 16px 12px;color:#637189;font-size:13px;">Date</td><td style="padding:0 16px 12px;text-align:right;color:#1d355f;font-size:13px;font-weight:bold;">${date}</td></tr>
        <tr><td style="padding:0 16px 12px;color:#637189;font-size:13px;">Time</td><td style="padding:0 16px 12px;text-align:right;color:#1d355f;font-size:13px;font-weight:bold;">${time}</td></tr>
        <tr><td style="padding:0 16px 12px;color:#637189;font-size:13px;">Venue</td><td style="padding:0 16px 12px;text-align:right;color:#1d355f;font-size:13px;font-weight:bold;">${venue}</td></tr>
        <tr><td style="padding:0 16px 14px;color:#637189;font-size:13px;">Organized by</td><td style="padding:0 16px 14px;text-align:right;color:#1d355f;font-size:13px;font-weight:bold;">${organizer}</td></tr>
      </table>
      <p style="margin:20px 0 0;">Thank you for registering with NammaQA.</p>
    </td></tr>
  </table>
</body>
</html>`
    );
};
