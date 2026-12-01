
import { randomUUID } from "node:crypto";

import { prisma } from "../config/prisma.js";

const STALE_GENERATION_WINDOW_MS = 15 * 60 * 1000;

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

    if (certificate.generationStatus === "GENERATED") {
        return null;
    }

    const staleCutoff = new Date(Date.now() - STALE_GENERATION_WINDOW_MS);
    const isStaleProcessing =
        certificate.generationStatus === "PROCESSING" &&
        certificate.generatedAt < staleCutoff;
    const claimableStatuses = isStaleProcessing
        ? ["PROCESSING"]
        : ["PENDING", "FAILED"];

    const claim = await prisma.certificate.updateMany({
        where: {
            certificateId: certificate.certificateId,
            generationStatus: {
                in: claimableStatuses,
            },
            ...(isStaleProcessing && {
                generatedAt: {
                    lt: staleCutoff,
                },
            }),
        },
        data: {
            generationStatus: "PROCESSING",
            ...(isStaleProcessing && { generatedAt: new Date() }),
        },
    });

    if (claim.count !== 1) {
        return null;
    }

    return certificate;
};

const approveGeneratedCertificate = async (certificate, adminUserId) => {
    if (!adminUserId || certificate.approvalStatus === "APPROVED") {
        return certificate;
    }

    const approvedAt = new Date();
    const update = await prisma.certificate.updateMany({
        where: {
            certificateId: certificate.certificateId,
            generationStatus: "GENERATED",
            approvalStatus: "PENDING",
        },
        data: {
            approvalStatus: "APPROVED",
            approvedAt,
            approvedBy: Number(adminUserId),
        },
    });

    if (update.count === 0) {
        return prisma.certificate.findUnique({
            where: { certificateId: certificate.certificateId },
        });
    }

    return prisma.certificate.findUnique({
        where: { certificateId: certificate.certificateId },
    });
};

const generateForRegistration = async (registration, adminUserId) => {
    let certificate = null;

    try {
        certificate = await claimCertificate(registration);

        if (!certificate) {
            const existingCertificate =
                registration.certificate ||
                await prisma.certificate.findUnique({
                    where: { registrationId: registration.registrationId },
                });
            if (existingCertificate?.generationStatus === "GENERATED") {
                return {
                    alreadyGenerated: true,
                    registrationId: registration.registrationId,
                    certificate: await approveGeneratedCertificate(
                        existingCertificate,
                        adminUserId
                    ),
                };
            }

            return {
                alreadyGenerated: true,
                registrationId: registration.registrationId,
                message: "Certificate already exists or is being processed.",
            };
        }

        const updatedCertificate = await prisma.certificate.update({
            where: {
                certificateId: certificate.certificateId,
            },
            data: {
                generationStatus: "GENERATED",
                approvalStatus: adminUserId ? "APPROVED" : "PENDING",
                approvedAt: adminUserId ? new Date() : null,
                approvedBy: adminUserId ? Number(adminUserId) : null,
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
    registrationId,
    adminUserId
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

    return await generateForRegistration(registration, adminUserId);
};

// New functionality: generate certificates for every eligible registration.
export const generateCertificatesForWorkshop = async (
    workshopId,
    adminUserId
) => {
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
        certificateIds: [],
        failures: [],
    };

    for (const registration of registrations) {
        try {
            const result = await generateForRegistration(
                registration,
                adminUserId
            );

            if (result.alreadyGenerated) {
                summary.skipped++;
            } else {
                summary.generated++;
            }
            if (result.certificate?.certificateId) {
                summary.certificateIds.push(result.certificate.certificateId);
            }
        } catch (error) {
            const message =
                error instanceof Error ? error.message : String(error);
            console.error(
                `Certificate generation failed for registration ${registration.registrationId}:`,
                message
            );

            summary.failed++;

            summary.failures.push({
                registrationId: registration.registrationId,
                message,
            });
        }
    }

    return summary;
};
