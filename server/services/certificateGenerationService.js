import { randomUUID } from "node:crypto";

import { prisma } from "../config/prisma.js";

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

    if (!certificate || ["GENERATED", "PROCESSING"].includes(certificate.generationStatus)) {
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

    return claim.count === 1 ? certificate : null;
};

const generateForRegistration = async (registration, adminUserId) => {
    let certificate;

    try {
        certificate = await claimCertificate(registration);

        if (!certificate) {
            return {
                alreadyGenerated: true,
                registrationId: registration.registrationId,
                certificateId: registration.certificate?.certificateId ?? null,
                message: "Certificate already exists or is being processed.",
            };
        }

        const generatedAt = new Date();
        const adminId = Number(adminUserId);
        const shouldApprove = Number.isInteger(adminId) && adminId > 0;
        const updatedCertificate = await prisma.certificate.update({
            where: {
                certificateId: certificate.certificateId,
            },
            data: {
                generationStatus: "GENERATED",
                approvalStatus: shouldApprove ? "APPROVED" : "PENDING",
                approvedAt: shouldApprove ? generatedAt : null,
                approvedBy: shouldApprove ? adminId : null,
                generatedAt,
            },
        });

        return {
            alreadyGenerated: false,
            registrationId: registration.registrationId,
            certificateId: updatedCertificate.certificateId,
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

    return generateForRegistration(registration, adminUserId);
};

export const generateCertificatesForWorkshop = async (
    workshopId,
    adminUserId
) => {
    const id = Number(workshopId);

    if (!Number.isInteger(id) || id <= 0) {
        throw new Error("WORKSHOP_NOT_FOUND");
    }

    const workshop = await prisma.workshop.findUnique({
        where: { workshopId: id },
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

            if (result.certificateId) {
                summary.certificateIds.push(result.certificateId);
            }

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
