
import fs from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";

import { prisma } from "../config/prisma.js";
import { getCertificatePdfBuffer } from "./googleDriveStorageService.js";

const currentDirectory = path.dirname(fileURLToPath(import.meta.url));

const certificateDirectory = path.resolve(
    currentDirectory,
    "../../uploads/certificates"
);

const IST_OFFSET_MINUTES = 330;

// Convert database date/time values into actual IST timestamps.
const getWorkshopTimestamp = (dateValue, timeValue) => {
    if (!dateValue || !timeValue) return null;

    const date = new Date(dateValue);
    const time = new Date(timeValue);

    if (
        Number.isNaN(date.getTime()) ||
        Number.isNaN(time.getTime())
    ) {
        return null;
    }

    return Date.UTC(
        date.getUTCFullYear(),
        date.getUTCMonth(),
        date.getUTCDate(),
        time.getUTCHours(),
        time.getUTCMinutes(),
        time.getUTCSeconds()
    ) - IST_OFFSET_MINUTES * 60 * 1000;
};

const getReleaseTimestamp = (releaseValue) => {
    if (!releaseValue) return null;

    const date = new Date(releaseValue);

    if (Number.isNaN(date.getTime())) return null;

    return Date.UTC(
        date.getUTCFullYear(),
        date.getUTCMonth(),
        date.getUTCDate(),
        date.getUTCHours(),
        date.getUTCMinutes(),
        date.getUTCSeconds()
    ) - IST_OFFSET_MINUTES * 60 * 1000;
};

export const getStudentCertificate = async (userId, registrationId) => {
    const id = Number(registrationId);

    if (!Number.isInteger(id) || id <= 0) {
        throw new Error("INVALID_REGISTRATION_ID");
    }

    const registration = await prisma.registration.findFirst({
        where: {
            registrationId: id,
            userId: Number(userId),
            status: "REGISTERED",
        },
        include: {
            workshop: true,
            certificate: true,
        },
    });

    if (!registration) {
        throw new Error("REGISTRATION_NOT_FOUND");
    }

    const workshop = registration.workshop;

    const workshopEnd = getWorkshopTimestamp(
        workshop.workshopDate,
        workshop.endTime
    );

    if (workshopEnd === null) {
        throw new Error("WORKSHOP_TIME_UNAVAILABLE");
    }

    if (Date.now() < workshopEnd) {
        throw new Error("WORKSHOP_NOT_COMPLETED");
    }

    const releaseTime = getReleaseTimestamp(
        workshop.certificateAvailableAt
    );

    if (releaseTime === null) {
        throw new Error("CERTIFICATE_RELEASE_NOT_ANNOUNCED");
    }

    if (Date.now() < releaseTime) {
        throw new Error("CERTIFICATE_NOT_RELEASED");
    }

    const certificate = registration.certificate;

    if (!certificate) {
        throw new Error("CERTIFICATE_NOT_GENERATED");
    }

    if (certificate.generationStatus !== "GENERATED") {
        throw new Error("CERTIFICATE_NOT_GENERATED");
    }

    if (certificate.approvalStatus !== "APPROVED") {
        throw new Error("CERTIFICATE_NOT_APPROVED");
    }

    // Preferred: download the private PDF from Google Drive.
    if (certificate.driveFileId) {
        try {
            const fileBuffer = await getCertificatePdfBuffer(certificate.driveFileId);

            if (!fileBuffer || fileBuffer.length === 0) {
                throw new Error("EMPTY_CERTIFICATE_FILE");
            }

            return {
                certificate,
                fileBuffer,
            };
        } catch (error) {
            console.error("Google Drive download failed:", error);
            throw new Error("CERTIFICATE_FILE_NOT_FOUND");
        }
    }

    // Backward compatibility for certificates stored locally.
    const filename = path.basename(certificate.certificateFile);

    if (
        !filename ||
        filename !== certificate.certificateFile ||
        path.extname(filename).toLowerCase() !== ".pdf"
    ) {
        throw new Error("INVALID_CERTIFICATE_FILE");
    }

    const filePath = path.join(certificateDirectory, filename);

    try {
        await fs.access(filePath);
    } catch {
        throw new Error("CERTIFICATE_FILE_NOT_FOUND");
    }

    return {
        certificate,
        filePath,
    };
};

export const getMyCertificates = async (userId) => {
    const id = Number(userId);
    if (!Number.isInteger(id) || id <= 0) {
        throw new Error("INVALID_USER_ID");
    }

    const { certificates, pendingReviewCount } = await prisma.$transaction(
        async (tx) => {
            const registration = {
                userId: id,
                status: "REGISTERED",
            };

            const [approved, pendingCount] = await Promise.all([
                tx.certificate.findMany({
                    where: {
                        generationStatus: "GENERATED",
                        approvalStatus: "APPROVED",
                        registration,
                    },
                    orderBy: { generatedAt: "desc" },
                    select: {
                        certificateId: true,
                        certificateNumber: true,
                        generationStatus: true,
                        approvalStatus: true,
                        emailStatus: true,
                        generatedAt: true,
                        registration: {
                            select: {
                                workshop: {
                                    select: {
                                        workshopName: true,
                                    },
                                },
                            },
                        },
                    },
                }),
                tx.certificate.count({
                    where: {
                        generationStatus: "GENERATED",
                        approvalStatus: "PENDING",
                        registration,
                    },
                }),
            ]);

            return { certificates: approved, pendingReviewCount: pendingCount };
        }
    );

    return {
        certificates: certificates.map((certificate) => {
            const workshop = certificate.registration.workshop;

            return {
                certificateId: certificate.certificateId,
                certificateNumber: certificate.certificateNumber,
                generationStatus: certificate.generationStatus,
                approvalStatus: certificate.approvalStatus,
                emailStatus: certificate.emailStatus,
                generatedAt: certificate.generatedAt,
                workshopName: workshop.workshopName,
            };
        }),
        pendingReviewCount,
    };
};

export const getStudentCertificateById = async (userId, certificateId) => {
    const id = Number(certificateId);
    const ownerId = Number(userId);

    if (!Number.isInteger(id) || id <= 0) {
        throw new Error("INVALID_CERTIFICATE_ID");
    }

    const certificate = await prisma.certificate.findFirst({
        where: {
            certificateId: id,
            registration: {
                userId: ownerId,
                status: "REGISTERED",
            },
        },
        select: {
            certificateId: true,
            registrationId: true,
            certificateNumber: true,
            certificateFile: true,
            driveFileId: true,
            generationStatus: true,
            approvalStatus: true,
            emailStatus: true,
        },
    });

    if (!certificate) {
        throw new Error("CERTIFICATE_NOT_FOUND");
    }

    if (certificate.generationStatus !== "GENERATED") {
        throw new Error("CERTIFICATE_NOT_GENERATED");
    }

    if (certificate.approvalStatus !== "APPROVED") {
        throw new Error("CERTIFICATE_NOT_APPROVED");
    }

    if (certificate.emailStatus !== "SENT") {
        throw new Error("CERTIFICATE_EMAIL_NOT_SENT");
    }

    if (certificate.driveFileId) {
        try {
            const fileBuffer = await getCertificatePdfBuffer(certificate.driveFileId);
            if (!fileBuffer?.length) throw new Error("EMPTY_CERTIFICATE_FILE");
            return { certificate, fileBuffer };
        } catch (error) {
            console.error("Google Drive download failed:", error);
            throw new Error("CERTIFICATE_FILE_NOT_FOUND");
        }
    }

    const filename = path.basename(certificate.certificateFile);
    if (
        !filename ||
        filename !== certificate.certificateFile ||
        path.extname(filename).toLowerCase() !== ".pdf"
    ) {
        throw new Error("INVALID_CERTIFICATE_FILE");
    }

    const filePath = path.join(certificateDirectory, filename);
    try {
        await fs.access(filePath);
    } catch {
        throw new Error("CERTIFICATE_FILE_NOT_FOUND");
    }

    return { certificate, filePath };
};
