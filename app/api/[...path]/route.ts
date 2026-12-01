import "server-only";

import { NextRequest, NextResponse } from "next/server";
import jwt from "jsonwebtoken";

import { prisma } from "@/server/config/prisma.js";
import { registerUser, verifyUserOTP, resendUserOTP, completeRegistration, loginUser } from "@/server/services/authService.js";
import { getAllWorkshops, getAllAdminWorkshops, getWorkshopById, createWorkshop, updateWorkshop, deleteWorkshop } from "@/server/services/workshopService.js";
import { registerForWorkshop, getWorkshopRegistration, getMyRegistrations } from "@/server/services/registrationService.js";
import { getAdminDashboardStats, getAdminStudents, getAdminRegistrations, getAdminFeedback } from "@/server/services/adminService.js";
import { getAllCertificates, getCertificateDetails, approveCertificate, bulkApproveCertificates, generateCertificatePdfForAdmin } from "@/server/services/adminCertificateService.js";
import { sendCertificateEmail, retryCertificateEmail, sendAllEligibleCertificateEmails, retryFailedCertificateEmails, sendCertificateEmailsForIds } from "@/server/services/certificateEmailService.js";
import { generateCertificateForRegistration } from "@/server/services/certificateGenerationService.js";
import { generateCertificatesForWorkshop } from "@/server/services/certificateGenerationService.js";
import { getMyCertificates, getStudentCertificate, getStudentCertificateById } from "@/server/services/certificateService.js";
import {
    getStudentWorkshopFeedbackState,
    submitStudentFeedback,
    getAdminFeedbackWorkshops,
    getWorkshopQuestions,
    initializeStandardQuestions,
    createWorkshopQuestion,
    updateWorkshopQuestion,
    toggleQuestionStatus,
    reorderWorkshopQuestions,
    deleteWorkshopQuestion,
    getWorkshopFeedbackAnalytics,
} from "@/server/services/feedbackService.js";

type AuthUser = { userId: number; email: string };
type EmailDeliverySummary = {
    success?: boolean;
    totalEligible: number;
    sent: number;
    failed: number;
    skipped: number;
    results?: unknown[];
    deferredOutsideProduction?: boolean;
};
type CertificateGenerationSummary = {
    workshopId: number;
    totalEligible: number;
    generated: number;
    skipped: number;
    failed: number;
    certificateIds: number[];
    failures: { registrationId: number; message: string }[];
    emailDelivery?: EmailDeliverySummary;
};

function auth(request: NextRequest) {
    const header = request.headers.get("authorization");
    if (!header?.startsWith("Bearer ")) throw new Error("AUTH_REQUIRED");
    try {
        const decoded = jwt.verify(header.slice(7), process.env.JWT_SECRET || "") as AuthUser;
        return decoded;
    } catch {
        throw new Error("INVALID_TOKEN");
    }
}

async function admin(request: NextRequest) {
    const user = auth(request);
    const record = await prisma.user.findUnique({
        where: { userId: Number(user.userId) },
        select: { role: true },
    });
    if (record?.role !== "ADMIN") throw new Error("FORBIDDEN");
    return user;
}

function json(data: unknown, status = 200) {
    return NextResponse.json(data, { status });
}

function certificateContentDisposition(
    disposition: "attachment" | "inline",
    studentName: string,
    workshopName: string
) {
    const filename = `${studentName}_${workshopName}`
        .replace(/[<>:"/\\|?*\u0000-\u001f]/g, "_")
        .replace(/\s+/g, " ")
        .trim()
        .replace(/[. ]+$/g, "") || "certificate";
    const asciiFilename = filename.replace(/[^\x20-\x7e]/g, "_");
    const encodedFilename = encodeURIComponent(filename).replace(
        /[!'()*]/g,
        (character) =>
            `%${character.charCodeAt(0).toString(16).toUpperCase()}`
    );

    return `${disposition}; filename="${asciiFilename}.pdf"; filename*=UTF-8''${encodedFilename}.pdf`;
}

function errorResponse(error: unknown) {
    const message = error instanceof Error ? error.message : "Unexpected error";
    const statusMap: Record<string, number> = {
        AUTH_REQUIRED: 401,
        INVALID_TOKEN: 401,
        FORBIDDEN: 403,
        INVALID_JSON_BODY: 400,
        INVALID_REGISTRATION_ID: 400,
        REGISTRATION_NOT_FOUND: 404,
        WORKSHOP_TIME_UNAVAILABLE: 400,
        WORKSHOP_NOT_COMPLETED: 403,
        CERTIFICATE_RELEASE_NOT_ANNOUNCED: 403,
        CERTIFICATE_NOT_RELEASED: 403,
        CERTIFICATE_NOT_GENERATED: 404,
        CERTIFICATE_NOT_APPROVED: 403,
        CERTIFICATE_NOT_ELIGIBLE: 403,
        CERTIFICATE_NOT_FOUND: 404,
        INVALID_CERTIFICATE_ID: 400,
        ACCOUNT_EXISTS: 409,
        EMAIL_NOT_VERIFIED: 409,
    };
    return json({ success: false, message }, statusMap[message] || 500);
}

async function sendGeneratedCertificateEmails(
    certificateIds: number[]
): Promise<EmailDeliverySummary> {
    if (process.env.NODE_ENV !== "production") {
        return {
            success: true,
            totalEligible: certificateIds.length,
            sent: 0,
            failed: 0,
            skipped: certificateIds.length,
            results: [],
            deferredOutsideProduction: true,
        };
    }

    return sendCertificateEmailsForIds(certificateIds);
}

async function body(request: NextRequest) {
    const rawBody = await request.text();
    if (!rawBody.trim()) return {};

    try {
        return JSON.parse(rawBody);
    } catch {
        throw new Error("INVALID_JSON_BODY");
    }
}

export async function GET(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
    const { path } = await context.params;
    try {
        const key = path.join("/");

        if (key === "auth/profile") {
            const user = auth(request);
            const record = await prisma.user.findUnique({
                where: { userId: Number(user.userId) },
                select: { userId: true, fullName: true, email: true, phone: true, role: true },
            });
            if (!record) return json({ success: false, message: "User not found" }, 404);
            return json({ success: true, user: record });
        }
        if (key === "workshops") {
            const workshops = await getAllWorkshops();
            return json({ success: true, count: workshops.length, workshops });
        }
        if (key === "workshops/admin/all") {
            await admin(request);
            return json({ success: true, workshops: await getAllAdminWorkshops() });
        }
        if (/^workshops\/[^/]+$/.test(key)) {
            return json({ success: true, workshop: await getWorkshopById(path[1]) });
        }
        if (/^workshops\/[^/]+\/registration$/.test(key)) {
            const user = auth(request);
            return json({ success: true, ...await getWorkshopRegistration(user.userId, path[1]) });
        }
        if (key === "registrations/my") {
            const user = auth(request);
            return json({ success: true, registrations: await getMyRegistrations(user.userId) });
        }
        if (key === "admin/dashboard") {
            await admin(request);
            return json({ success: true, ...await getAdminDashboardStats() });
        }
        if (key === "admin/students") {
            await admin(request);
            return json({ success: true, students: await getAdminStudents() });
        }
        if (key === "admin/registrations") {
            await admin(request);
            return json({ success: true, registrations: await getAdminRegistrations() });
        }
        if (key === "admin/feedback") {
            await admin(request);
            return json({ success: true, feedback: await getAdminFeedback() });
        }
        if (key === "certificates/admin/list") {
            await admin(request);
            return json({ success: true, certificates: await getAllCertificates() });
        }
        if (/^certificates\/admin\/details\/[^/]+$/.test(key)) {
            await admin(request);
            return json({ success: true, certificate: await getCertificateDetails(path[3]) });
        }
        if (/^certificates\/admin\/preview\/[^/]+$/.test(key)) {
            await admin(request);
            const result = await generateCertificatePdfForAdmin(path[3]);
            return new NextResponse(result.pdfBuffer, {
                status: 200,
                headers: {
                    "Content-Type": "application/pdf",
                    "Content-Disposition": certificateContentDisposition(
                        "inline",
                        result.studentName,
                        result.workshopName
                    ),
                    "Cache-Control": "private, no-store",
                },
            });
        }
        if (key === "certificates/my") {
            const user = auth(request);
            return json({ success: true, ...await getMyCertificates(user.userId) });
        }
        if (/^certificates\/my\/[^/]+\/download$/.test(key)) {
            const user = auth(request);
            const result = await getStudentCertificateById(user.userId, path[2]);
            return new NextResponse(result.pdfBuffer, {
                status: 200,
                headers: {
                    "Content-Type": "application/pdf",
                    "Content-Disposition": certificateContentDisposition(
                        "attachment",
                        result.studentName,
                        result.workshopName
                    ),
                    "Cache-Control": "private, no-store",
                },
            });
        }
        if (/^certificates\/download\/[^/]+$/.test(key)) {
            const user = auth(request);
            const result = await getStudentCertificate(user.userId, path[2]);
            return new NextResponse(result.pdfBuffer, {
                status: 200,
                headers: {
                    "Content-Type": "application/pdf",
                    "Content-Disposition": certificateContentDisposition(
                        "attachment",
                        result.studentName,
                        result.workshopName
                    ),
                    "Cache-Control": "private, no-store",
                },
            });
        }
        if (key === "feedback/admin/workshops") {
            await admin(request);
            return json({ success: true, workshops: await getAdminFeedbackWorkshops() });
        }
        if (/^feedback\/admin\/workshops\/[^/]+\/questions$/.test(key)) {
            await admin(request);
            const result = await getWorkshopQuestions(path[3]);
            return json({ success: true, workshop: result.workshop, questions: result.questions });
        }
        if (/^feedback\/admin\/workshops\/[^/]+\/analytics$/.test(key)) {
            await admin(request);
            const analytics = await getWorkshopFeedbackAnalytics(path[3], Object.fromEntries(request.nextUrl.searchParams));
            return json({ success: true, ...analytics });
        }
        if (/^feedback\/workshop\/[^/]+$/.test(key)) {
            const user = auth(request);
            return json({ success: true, ...await getStudentWorkshopFeedbackState(user.userId, path[2]) });
        }
        return json({ success: false, message: "Not found" }, 404);
    } catch (error) {
        return errorResponse(error);
    }
}

export async function POST(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
    const { path } = await context.params;
    try {
        const key = path.join("/");
        const data = await body(request);
        if (key === "auth/register") return json({ success: true, ...await registerUser(data) });
        if (key === "auth/verify-otp") return json({ success: true, ...await verifyUserOTP(data) });
        if (key === "auth/resend-otp") return json({ success: true, ...await resendUserOTP(data) });
        if (key === "auth/complete-registration") return json({ success: true, ...await completeRegistration(data) });
        if (key === "auth/login") return json({ success: true, ...await loginUser(data) });
        if (/^workshops\/[^/]+\/register$/.test(key)) {
            const user = auth(request);
            return json({ success: true, ...await registerForWorkshop(user.userId, path[1]) });
        }
        if (key === "workshops") {
            const user = await admin(request);
            return json({ success: true, ...await createWorkshop(data, user.userId) });
        }
        if (/^feedback\/workshop\/[^/]+$/.test(key)) {
            const user = auth(request);
            return json({ success: true, ...await submitStudentFeedback(user.userId, path[2], data) });
        }
        if (/^feedback\/admin\/workshops\/[^/]+\/questions\/init$/.test(key)) {
            const user = await admin(request);
            return json({ success: true, questions: await initializeStandardQuestions(path[3], user.userId) });
        }
        if (/^feedback\/admin\/workshops\/[^/]+\/questions$/.test(key)) {
            const user = await admin(request);
            return json({ success: true, question: await createWorkshopQuestion(path[3], data, user.userId) });
        }
        if (/^certificates\/admin\/approve\/[^/]+$/.test(key)) {
            const user = await admin(request);
            return json({ success: true, message: "Certificate approved successfully", ...await approveCertificate(path[3], user.userId) });
        }
        if (key === "certificates/admin/bulk-approve") {
            const user = await admin(request);
            const result = await bulkApproveCertificates(data.certificateIds, user.userId);
            return json({ success: true, message: `Approved ${result.approved} certificate(s); ${result.skipped} selected certificate(s) were missing or not eligible.`, ...result });
        }
        if (/^certificates\/admin\/generate\/[^/]+$/.test(key)) {
            const user = await admin(request);
            const result = await generateCertificateForRegistration(
                path[3],
                user.userId
            );
            const emailDelivery = await sendGeneratedCertificateEmails(
                result.certificate?.certificateId
                    ? [result.certificate.certificateId]
                    : []
            );
            return json({
                success: true,
                message: result.alreadyGenerated
                    ? "Certificate already exists."
                    : "Certificate generated and approved.",
                emailDelivery,
                ...result,
            });
        }
        if (/^certificates\/admin\/send-email\/[^/]+$/.test(key)) {
            await admin(request);
            return json({ success: true, ...await sendCertificateEmail(path[3]) });
        }
        if (/^certificates\/admin\/retry-email\/[^/]+$/.test(key)) {
            await admin(request);
            return json({ success: true, ...await retryCertificateEmail(path[3]) });
        }
        if (key === "certificates/admin/send-all") {
            await admin(request);
            return json(await sendAllEligibleCertificateEmails());
        }
        if (key === "certificates/admin/retry-failed") {
            await admin(request);
            return json(await retryFailedCertificateEmails());
        }
        return json({ success: false, message: "Not found" }, 404);
    } catch (error) {
        return errorResponse(error);
    }
}

export async function PUT(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
    const { path } = await context.params;
    try {
        const key = path.join("/");
        const data = await body(request);
        if (/^workshops\/[^/]+$/.test(key)) {
            const user = await admin(request);
            const workshop = await updateWorkshop(path[1], data, user.userId);
            let certificateGeneration: CertificateGenerationSummary | null = null;
            let message = "Workshop updated successfully.";
            if (workshop.status === "COMPLETED") {
                const generation = await generateCertificatesForWorkshop(
                    workshop.workshopId,
                    user.userId
                );
                const emailDelivery = await sendGeneratedCertificateEmails(
                    generation.certificateIds
                );
                certificateGeneration = { ...generation, emailDelivery };
                if (certificateGeneration.failed > 0) {
                    message = `Workshop updated; certificate generation failed for ${certificateGeneration.failed} registration(s).`;
                } else if (certificateGeneration.totalEligible === 0) {
                    message = "Workshop marked completed. No registered students were eligible for certificates.";
                } else if (emailDelivery.failed > 0) {
                    message = `Workshop marked completed; ${certificateGeneration.generated} certificate(s) generated, but ${emailDelivery.failed} email(s) failed.`;
                } else if (emailDelivery.deferredOutsideProduction) {
                    message = `Workshop marked completed. ${certificateGeneration.generated} certificate(s) generated and approved; automatic email delivery is disabled outside production.`;
                } else {
                    message = `Workshop marked completed. ${certificateGeneration.generated} certificate(s) generated and approved; ${emailDelivery.sent} email(s) sent.`;
                }
            }
            return json({
                success: true,
                message,
                workshop,
                certificateGeneration,
            });
        }
        if (/^feedback\/admin\/workshops\/[^/]+\/questions\/reorder$/.test(key)) {
            const user = await admin(request);
            return json({
                success: true,
                questions: await reorderWorkshopQuestions(
                    path[3],
                    data.orderedQuestionIds || data.questionIds,
                    user.userId
                ),
            });
        }
        if (/^feedback\/admin\/questions\/[^/]+$/.test(key)) {
            const user = await admin(request);
            return json({ success: true, question: await updateWorkshopQuestion(path[3], data, user.userId) });
        }
        return json({ success: false, message: "Not found" }, 404);
    } catch (error) {
        return errorResponse(error);
    }
}

export async function PATCH(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
    const { path } = await context.params;
    try {
        const key = path.join("/");
        const data = await body(request);
        if (/^feedback\/admin\/questions\/[^/]+\/status$/.test(key)) {
            const user = await admin(request);
            return json({ success: true, question: await toggleQuestionStatus(path[3], data.isActive, user.userId) });
        }
        return json({ success: false, message: "Not found" }, 404);
    } catch (error) {
        return errorResponse(error);
    }
}

export async function DELETE(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
    const { path } = await context.params;
    try {
        const key = path.join("/");
        if (/^workshops\/[^/]+$/.test(key)) {
            const user = await admin(request);
            return json({ success: true, ...await deleteWorkshop(path[1], user.userId) });
        }
        if (/^feedback\/admin\/questions\/[^/]+$/.test(key)) {
            const user = await admin(request);
            return json({ success: true, ...await deleteWorkshopQuestion(path[3], user.userId) });
        }
        return json({ success: false, message: "Not found" }, 404);
    } catch (error) {
        return errorResponse(error);
    }
}
