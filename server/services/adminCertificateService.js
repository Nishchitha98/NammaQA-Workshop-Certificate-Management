
import { prisma } from "../config/prisma.js";
import { generateCertificatePdf } from "./certificatePdfService.js";
import {
    isValidCertificateRecipient,
    recoverStaleCertificateEmailAttempts,
} from "./certificateEmailService.js";

/**
 * Returns all certificates with student and workshop details.
 */
export const getAllCertificates = async () => {
    await recoverStaleCertificateEmailAttempts();
    const certificates = await prisma.certificate.findMany({
        orderBy: { generatedAt: "desc" },
        select: {
            certificateId: true,
            certificateNumber: true,
            generationStatus: true,
            approvalStatus: true,
            emailStatus: true,
            emailAttempts: true,
            emailError: true,
            emailMessageId: true,
            emailLastAttemptAt: true,
            emailedAt: true,
            generatedAt: true,
            approvedAt: true,
            approvedBy: true,
            registration: {
                select: {
                    user: {
                        select: {
                            fullName: true,
                            email: true,
                        },
                    },
                    workshop: {
                        select: {
                            workshopId: true,
                            workshopName: true,
                            workshopDate: true,
                        },
                    },
                },
            },
        },
    });

    return certificates.map((cert) => ({
        certificateId: cert.certificateId,
        certificateNumber: cert.certificateNumber,
        generationStatus: cert.generationStatus,
        approvalStatus: cert.approvalStatus,
        emailStatus: cert.emailStatus,
        emailAttempts: cert.emailAttempts,
        emailError: cert.emailError,
        emailMessageId: cert.emailMessageId,
        emailLastAttemptAt: cert.emailLastAttemptAt,
        emailedAt: cert.emailedAt,
        generatedAt: cert.generatedAt,
        approvedAt: cert.approvedAt,
        approvedBy: cert.approvedBy,
        student: {
            fullName: cert.registration?.user?.fullName ?? "Unknown",
            email: cert.registration?.user?.email ?? "Unknown",
        },
        emailEligible:
            cert.generationStatus === "GENERATED" &&
            cert.approvalStatus === "APPROVED" &&
            ["PENDING", "FAILED"].includes(cert.emailStatus) &&
            isValidCertificateRecipient(cert.registration?.user?.email),
        workshop: {
            workshopId: cert.registration?.workshop?.workshopId ?? null,
            workshopName: cert.registration?.workshop?.workshopName ?? "Unknown",
            workshopDate: cert.registration?.workshop?.workshopDate ?? null,
        },
    }));
};

export const getCertificateDetails = async (certificateId) => {
    const id = Number(certificateId);
    if (!Number.isInteger(id) || id <= 0) {
        throw new Error("INVALID_CERTIFICATE_ID");
    }

    const cert = await prisma.certificate.findUnique({
        where: { certificateId: id },
        select: {
            certificateId: true,
            certificateNumber: true,
            generationStatus: true,
            approvalStatus: true,
            emailStatus: true,
            generatedAt: true,
            approvedAt: true,
            approvedBy: true,
            registration: {
                select: {
                    user: {
                        select: { fullName: true, email: true },
                    },
                    workshop: {
                        select: {
                            workshopId: true,
                            workshopName: true,
                            workshopDate: true,
                        },
                    },
                },
            },
        },
    });

    if (!cert) {
        throw new Error("CERTIFICATE_NOT_FOUND");
    }

    return {
        certificateId: cert.certificateId,
        certificateNumber: cert.certificateNumber,
        generationStatus: cert.generationStatus,
        approvalStatus: cert.approvalStatus,
        emailStatus: cert.emailStatus,
        generatedAt: cert.generatedAt,
        approvedAt: cert.approvedAt,
        approvedBy: cert.approvedBy,
        student: {
            fullName: cert.registration?.user?.fullName ?? "Unknown",
            email: cert.registration?.user?.email ?? "Unknown",
        },
        workshop: {
            workshopId: cert.registration?.workshop?.workshopId ?? null,
            workshopName: cert.registration?.workshop?.workshopName ?? "Unknown",
            workshopDate: cert.registration?.workshop?.workshopDate ?? null,
        },
    };
};

/**
 * Approves a single certificate by ID.
 * Only approves if generationStatus=GENERATED and approvalStatus=PENDING.
 */
export const approveCertificate = async (certificateId, adminUserId) => {
    const id = Number(certificateId);
    if (!Number.isInteger(id) || id <= 0) {
        throw new Error("INVALID_CERTIFICATE_ID");
    }

    const updatedCount = await prisma.certificate.updateMany({
        where: {
            certificateId: id,
            generationStatus: "GENERATED",
            approvalStatus: "PENDING",
        },
        data: {
            approvalStatus: "APPROVED",
            approvedAt: new Date(),
            approvedBy: Number(adminUserId),
        },
    });

    if (updatedCount.count !== 1) {
        const cert = await prisma.certificate.findUnique({
            where: { certificateId: id },
            select: { generationStatus: true, approvalStatus: true },
        });

        if (!cert) {
            throw new Error("CERTIFICATE_NOT_FOUND");
        }
        if (cert.generationStatus !== "GENERATED") {
            throw new Error("CERTIFICATE_NOT_GENERATED");
        }
        if (cert.approvalStatus === "APPROVED") {
            throw new Error("CERTIFICATE_ALREADY_APPROVED");
        }
        throw new Error("CERTIFICATE_NOT_PENDING");
    }

    const updated = await prisma.certificate.findUnique({
        where: { certificateId: id },
        select: {
            certificateId: true,
            approvalStatus: true,
            approvedAt: true,
            approvedBy: true,
        },
    });

    console.log(
        `[AdminCertService] Certificate ${id} approved by admin ${adminUserId}`
    );

    return {
        certificateId: updated.certificateId,
        approvalStatus: updated.approvalStatus,
        approvedAt: updated.approvedAt,
        approvedBy: updated.approvedBy,
    };
};

/**
 * Bulk-approves eligible certificates and reports all others as skipped.
 */
export const bulkApproveCertificates = async (certificateIds, adminUserId) => {
    if (!Array.isArray(certificateIds) || certificateIds.length === 0) {
        throw new Error("INVALID_CERTIFICATE_IDS");
    }

    if (
        certificateIds.some((value) => !Number.isInteger(value) || value <= 0)
    ) {
        throw new Error("INVALID_CERTIFICATE_IDS");
    }

    const ids = [...new Set(certificateIds)];

    const now = new Date();
    const adminId = Number(adminUserId);

    const approved = await prisma.$transaction(async (tx) => {
        const eligible = await tx.certificate.findMany({
            where: {
                certificateId: { in: ids },
                generationStatus: "GENERATED",
                approvalStatus: "PENDING",
            },
            select: { certificateId: true },
        });

        if (eligible.length === 0) {
            return 0;
        }

        const result = await tx.certificate.updateMany({
            where: {
                certificateId: { in: eligible.map((cert) => cert.certificateId) },
                generationStatus: "GENERATED",
                approvalStatus: "PENDING",
            },
            data: {
                approvalStatus: "APPROVED",
                approvedAt: now,
                approvedBy: adminId,
            },
        });

        return result.count;
    });

    console.log(
        `[AdminCertService] Bulk approved ${approved} certificates by admin ${adminUserId}`
    );

    return {
        approved,
        skipped: ids.length - approved,
    };
};

/**
 * Generates a certificate PDF in memory for the admin preview.
 */
export const generateCertificatePdfForAdmin = async (certificateId) => {
    const id = Number(certificateId);
    if (!Number.isInteger(id) || id <= 0) {
        throw new Error("INVALID_CERTIFICATE_ID");
    }

    const cert = await prisma.certificate.findUnique({
        where: { certificateId: id },
        select: {
            certificateId: true,
            certificateNumber: true,
            generationStatus: true,
            registration: {
                select: {
                    user: {
                        select: {
                            fullName: true,
                        },
                    },
                    workshop: {
                        select: {
                            workshopName: true,
                            workshopDate: true,
                        },
                    },
                },
            },
        },
    });

    if (!cert) {
        throw new Error("CERTIFICATE_NOT_FOUND");
    }

    if (cert.generationStatus !== "GENERATED") {
        throw new Error("CERTIFICATE_NOT_GENERATED");
    }

    if (!cert.registration?.user || !cert.registration?.workshop) {
        throw new Error("CERTIFICATE_NOT_FOUND");
    }

    const { user, workshop } = cert.registration;
    return {
        pdfBuffer: await generateCertificatePdf({
            studentName: user.fullName,
            workshopName: workshop.workshopName,
            workshopDate: workshop.workshopDate,
            certificateNumber: cert.certificateNumber,
        }),
        certificateNumber: cert.certificateNumber,
        studentName: user.fullName,
        workshopName: workshop.workshopName,
    };
};
