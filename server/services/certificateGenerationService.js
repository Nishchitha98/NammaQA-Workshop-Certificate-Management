
import fs from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";

import { prisma } from "../config/prisma.js";
import { generateCertificatePdf } from "./certificatePdfService.js";
import { uploadCertificatePdf } from "./googleDriveStorageService.js";

const currentDirectory = path.dirname(fileURLToPath(import.meta.url));

const certificateDirectory = path.resolve(
    currentDirectory,
    "../../uploads/certificates"
);

const formatWorkshopDate = (date) => {
    return new Intl.DateTimeFormat("en-IN", {
        day: "numeric",
        month: "long",
        year: "numeric",
        timeZone: "UTC",
    }).format(date);
};

const createCertificateNumber = (workshopId, registrationId) => {
    const uniquePart = randomUUID()
        .replaceAll("-", "")
        .slice(0, 10)
        .toUpperCase();

    return `WS-${workshopId}-${registrationId}-${uniquePart}`;
};

const claimCertificate = async (registration) => {
    let certificate = registration.certificate;

    if (!certificate) {
        try {
            certificate = await prisma.certificate.create({
                data: {
                    registrationId: registration.registrationId,
                    certificateNumber: createCertificateNumber(
                        registration.workshopId,
                        registration.registrationId
                    ),
                    certificateFile: "PENDING_GENERATION",
                    certificateLink: "PENDING_UPLOAD",
                    generationStatus: "PROCESSING",
                    approvalStatus: "PENDING",
                    emailStatus: "PENDING",
                },
            });

            return certificate;
        } catch (error) {
            if (error.code !== "P2002") {
                throw error;
            }

            certificate = await prisma.certificate.findUnique({
                where: {
                    registrationId: registration.registrationId,
                },
            });
        }
    }

    if (!certificate) {
        return null;
    }

    if (
        certificate.generationStatus === "GENERATED" ||
        certificate.generationStatus === "PROCESSING"
    ) {
        return null;
    }

    const claim = await prisma.certificate.updateMany({
        where: {
            certificateId: certificate.certificateId,
            generationStatus: {
                in: ["PENDING", "FAILED"],
            },
        },
        data: {
            generationStatus: "PROCESSING",
        },
    });

    if (claim.count !== 1) {
        return null;
    }

    return certificate;
};

const generateForRegistration = async (registration) => {
    let certificate = null;

    try {
        certificate = await claimCertificate(registration);

        if (!certificate) {
            return {
                alreadyGenerated: true,
                registrationId: registration.registrationId,
                message: "Certificate already exists or is being processed.",
            };
        }

        const fileName = `${certificate.certificateNumber}.pdf`;

        const outputPath = path.join(
            certificateDirectory,
            fileName
        );

        await fs.mkdir(certificateDirectory, {
            recursive: true,
        });

        await generateCertificatePdf({
            studentName: registration.user.fullName,
            workshopName: registration.workshop.workshopName,
            workshopDate: formatWorkshopDate(
                registration.workshop.workshopDate
            ),
            outputPath,
        });

        const driveResult = await uploadCertificatePdf({
            filePath: outputPath,
            fileName,
        });

        const updatedCertificate = await prisma.certificate.update({
            where: {
                certificateId: certificate.certificateId,
            },
            data: {
                certificateFile: fileName,
                certificateLink:
                    driveResult.webViewLink ||
                    `https://drive.google.com/file/d/${driveResult.driveFileId}/view`,
                driveFileId: driveResult.driveFileId,
                generationStatus: "GENERATED",
                approvalStatus: "PENDING",
                generatedAt: new Date(),
            },
        });

        return {
            alreadyGenerated: false,
            registrationId: registration.registrationId,
            certificate: updatedCertificate,
        };
    } catch (error) {
        if (certificate) {
            try {
                await prisma.certificate.update({
                    where: {
                        certificateId: certificate.certificateId,
                    },
                    data: {
                        generationStatus: "FAILED",
                    },
                });
            } catch (updateError) {
                console.error(
                    "Unable to update certificate failure status:",
                    updateError.message
                );
            }
        }

        throw error;
    }
};

// Existing admin functionality: generate one registration's certificate.
export const generateCertificateForRegistration = async (
    registrationId
) => {
    const id = Number(registrationId);

    if (!Number.isInteger(id) || id <= 0) {
        throw new Error("INVALID_REGISTRATION_ID");
    }

    const registration = await prisma.registration.findUnique({
        where: {
            registrationId: id,
        },
        include: {
            user: true,
            workshop: true,
            certificate: true,
        },
    });

    if (!registration) {
        throw new Error("REGISTRATION_NOT_FOUND");
    }

    if (
        registration.status !== "REGISTERED" ||
        registration.workshop.status !== "COMPLETED"
    ) {
        throw new Error("REGISTRATION_NOT_ELIGIBLE");
    }

    return await generateForRegistration(registration);
};

// New functionality: generate certificates for every eligible registration.
export const generateCertificatesForWorkshop = async (workshopId) => {
    const id = Number(workshopId);

    if (!Number.isInteger(id) || id <= 0) {
        throw new Error("WORKSHOP_NOT_FOUND");
    }

    const workshop = await prisma.workshop.findUnique({
        where: {
            workshopId: id,
        },
    });

    if (!workshop) {
        throw new Error("WORKSHOP_NOT_FOUND");
    }

    if (workshop.status !== "COMPLETED") {
        throw new Error("WORKSHOP_NOT_COMPLETED");
    }

    const registrations = await prisma.registration.findMany({
        where: {
            workshopId: id,
            status: "REGISTERED",
        },
        include: {
            user: true,
            workshop: true,
            certificate: true,
        },
        orderBy: {
            registrationId: "asc",
        },
    });

    const summary = {
        workshopId: id,
        totalEligible: registrations.length,
        generated: 0,
        skipped: 0,
        failed: 0,
        failures: [],
    };

    for (const registration of registrations) {
        try {
            const result = await generateForRegistration(registration);

            if (result.alreadyGenerated) {
                summary.skipped++;
            } else {
                summary.generated++;
            }
        } catch (error) {
            console.error(
                `Certificate generation failed for registration ${registration.registrationId}:`,
                error.message
            );

            summary.failed++;

            summary.failures.push({
                registrationId: registration.registrationId,
                message: error.message,
            });
        }
    }

    return summary;
};
