import "server-only";

import { NextRequest, NextResponse } from "next/server";
import jwt from "jsonwebtoken";
import crypto from "node:crypto";
import { readFile } from "node:fs/promises";

import { prisma } from "@/server/config/prisma.js";
import { registerUser, verifyUserOTP, resendUserOTP, completeRegistration, loginUser } from "@/server/services/authService.js";
import { getAllWorkshops, getAllAdminWorkshops, getWorkshopById, createWorkshop, updateWorkshop, deleteWorkshop } from "@/server/services/workshopService.js";
import { registerForWorkshop, getWorkshopRegistration, getMyRegistrations } from "@/server/services/registrationService.js";
import { getAdminDashboardStats, getAdminStudents, getAdminRegistrations, getAdminFeedback } from "@/server/services/adminService.js";
import { getAllCertificates, getCertificateDetails, approveCertificate, bulkApproveCertificates, streamCertificatePdfForAdmin } from "@/server/services/adminCertificateService.js";
import { sendCertificateEmail, retryCertificateEmail, sendAllEligibleCertificateEmails, retryFailedCertificateEmails } from "@/server/services/certificateEmailService.js";
import { generateCertificateForRegistration } from "@/server/services/certificateGenerationService.js";
import { generateCertificatesForWorkshop } from "@/server/services/certificateGenerationService.js";
import { getMyCertificates, getStudentCertificateById } from "@/server/services/certificateService.js";
import { getCertificatePdfBuffer } from "@/server/services/googleDriveStorageService.js";
import { oauth2Client, drive } from "@/server/config/googleDrive.js";
import { getStudentCertificate } from "@/server/services/certificateService.js";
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
const pendingGoogleDriveStates = new Map<string, number>();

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
        CERTIFICATE_EMAIL_NOT_SENT: 403,
        CERTIFICATE_NOT_FOUND: 404,
        INVALID_CERTIFICATE_ID: 400,
    };
    return json({ success: false, message }, statusMap[message] || 500);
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
        if (key === "drive/auth") {
            const state = crypto.randomBytes(32).toString("hex");
            pendingGoogleDriveStates.set(state, Date.now());
            const authorizationUrl = oauth2Client.generateAuthUrl({
                access_type: "offline",
                prompt: "consent",
                scope: ["https://www.googleapis.com/auth/drive"],
                state,
            });
            return NextResponse.redirect(authorizationUrl);
        }
        if (key === "drive/callback") {
            const code = request.nextUrl.searchParams.get("code");
            const state = request.nextUrl.searchParams.get("state");
            const oauthError = request.nextUrl.searchParams.get("error");
            if (oauthError) return new NextResponse("Google authorization was denied.", { status: 400 });
            if (!state) return new NextResponse("Invalid or expired OAuth state.", { status: 400 });
            const createdAt = pendingGoogleDriveStates.get(state);
            if (!createdAt || Date.now() - createdAt > 10 * 60 * 1000) {
                return new NextResponse("Invalid or expired OAuth state.", { status: 400 });
            }
            pendingGoogleDriveStates.delete(state);
            if (!code) return new NextResponse("Authorization code is missing.", { status: 400 });
            try {
                const { tokens } = await oauth2Client.getToken(code);
                if (!tokens.refresh_token) {
                    return new NextResponse("Google did not return a refresh token. Revoke this app's access and authorize again.", { status: 400 });
                }
                oauth2Client.setCredentials(tokens);
                return json({
                    success: true,
                    message: "Google Drive authorization successful. Copy the refresh token into the server environment.",
                    refreshToken: tokens.refresh_token,
                });
            } catch {
                return new NextResponse("Google Drive authorization failed.", { status: 500 });
            }
        }
        if (key === "drive/test") {
            const folderId = process.env.GOOGLE_DRIVE_FOLDER_ID;
            if (!folderId) return json({ success: false, message: "GOOGLE_DRIVE_FOLDER_ID is missing." }, 400);
            try {
                const response = await drive.files.get({
                    fileId: folderId,
                    fields: "id,name,mimeType,trashed",
                });
                return json({ success: true, message: "Google Drive connection successful.", folder: response.data });
            } catch {
                return json({ success: false, message: "Unable to access the Google Drive folder." }, 500);
            }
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
            const result = await streamCertificatePdfForAdmin(path[3]);
            const certificate = await prisma.certificate.findUnique({
                where: { certificateId: Number(path[3]) },
                select: { certificateNumber: true, driveFileId: true, certificateFile: true },
            });
            if (!certificate?.driveFileId) return json({ success: false, message: "CERTIFICATE_FILE_NOT_FOUND" }, 404);
            const buffer = await getCertificatePdfBuffer(certificate.driveFileId);
            return new NextResponse(buffer, {
                status: 200,
                headers: {
                    "Content-Type": "application/pdf",
                    "Content-Disposition": `inline; filename="${result.certificateNumber}.pdf"`,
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
            const buffer = result.fileBuffer || await readFile(result.filePath);
            return new NextResponse(buffer, {
                status: 200,
                headers: {
                    "Content-Type": "application/pdf",
                    "Content-Disposition": `attachment; filename="${result.certificate.certificateNumber}.pdf"`,
                    "Cache-Control": "private, no-store",
                },
            });
        }
        if (/^certificates\/download\/[^/]+$/.test(key)) {
            const user = auth(request);
            const result = await getStudentCertificate(user.userId, path[2]);
            const buffer = result.fileBuffer || await readFile(result.filePath);
            return new NextResponse(buffer, {
                status: 200,
                headers: {
                    "Content-Type": "application/pdf",
                    "Content-Disposition": `attachment; filename="${result.certificate.certificateNumber}.pdf"`,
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
            await admin(request);
            const result = await generateCertificateForRegistration(path[3]);
            return json({ success: true, message: result.alreadyGenerated ? "Certificate already exists" : "Certificate generated successfully", ...result });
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
            let certificateGeneration = null;
            if (workshop.status === "COMPLETED" && workshop.statusChanged) {
                try {
                    certificateGeneration = await generateCertificatesForWorkshop(workshop.workshopId);
                } catch (generationError) {
                    certificateGeneration = {
                        error: generationError instanceof Error ? generationError.message : "Certificate generation failed",
                    };
                }
            }
            return json({ success: true, message: "Workshop updated successfully.", workshop, certificateGeneration });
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
