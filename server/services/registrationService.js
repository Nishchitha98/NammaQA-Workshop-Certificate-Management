import { prisma } from "../config/prisma.js";

export const registerForWorkshop = async (userId, workshopId) => {
    const id = Number(workshopId);

    if (!Number.isInteger(id) || id <= 0) {
        throw new Error("INVALID_WORKSHOP_ID");
    }

    const user = await prisma.user.findUnique({
        where: { userId },
        select: {
            userId: true,
            fullName: true,
            email: true,
            phone: true,
            isEmailVerified: true,
        },
    });

    if (!user) {
        throw new Error("USER_NOT_FOUND");
    }

    if (!user.isEmailVerified) {
        throw new Error("EMAIL_NOT_VERIFIED");
    }

    const workshop = await prisma.workshop.findUnique({
        where: { workshopId: id },
    });

    if (!workshop) {
        throw new Error("WORKSHOP_NOT_FOUND");
    }

    const existing = await prisma.registration.findUnique({
        where: {
            userId_workshopId: {
                userId,
                workshopId: id,
            },
        },
        include: {
            workshop: true,
            certificate: true,
        },
    });

    if (existing && existing.status === "REGISTERED") {
        return {
            alreadyRegistered: true,
            registration: existing,
            message: "You are already registered for this workshop.",
        };
    }

    if (workshop.status !== "SCHEDULED") {
        throw new Error("WORKSHOP_NOT_SCHEDULED");
    }

    if (existing && existing.status === "CANCELLED") {
        const registration = await prisma.registration.update({
            where: { registrationId: existing.registrationId },
            data: {
                status: "REGISTERED",
                registrationDate: new Date(),
            },
            include: {
                workshop: true,
                certificate: true,
            },
        });

        return {
            alreadyRegistered: false,
            registration,
            message: "Your workshop registration has been reactivated.",
        };
    }

    try {
        const registration = await prisma.registration.create({
            data: {
                userId,
                workshopId: id,
            },
            include: {
                workshop: true,
                certificate: true,
            },
        });

        return {
            alreadyRegistered: false,
            registration,
            message: "Workshop registration successful!",
        };
    } catch (error) {
        // Handle simultaneous repeated clicks safely.
        if (error.code === "P2002") {
            const registration = await prisma.registration.findUnique({
                where: {
                    userId_workshopId: {
                        userId,
                        workshopId: id,
                    },
                },
                include: {
                    workshop: true,
                    certificate: true,
                },
            });

            if (registration?.status === "REGISTERED") {
                return {
                    alreadyRegistered: true,
                    registration,
                    message: "You are already registered for this workshop.",
                };
            }
        }

        throw error;
    }
};

const formatCertificateForStudent = (certificate) => {
    if (
        !certificate ||
        certificate.generationStatus !== "GENERATED" ||
        certificate.approvalStatus !== "APPROVED"
    ) {
        return null;
    }

    return {
        certificateId: certificate.certificateId,
        registrationId: certificate.registrationId,
        certificateNumber: certificate.certificateNumber,
        generationStatus: certificate.generationStatus,
        approvalStatus: certificate.approvalStatus,
        approvedAt: certificate.approvedAt,
        generatedAt: certificate.generatedAt,
        emailStatus: certificate.emailStatus,
    };
};

const formatRegistrationForStudent = (registration) => {
    if (!registration) return null;

    const approvedCertificate = formatCertificateForStudent(
        registration.certificate
    );

    let certificateReviewStatus = null;
    if (approvedCertificate) {
        certificateReviewStatus = "APPROVED";
    } else if (
        registration.status === "REGISTERED" &&
        registration.certificate?.generationStatus === "GENERATED" &&
        registration.certificate?.approvalStatus === "PENDING"
    ) {
        certificateReviewStatus = "PENDING_APPROVAL";
    }

    return {
        ...registration,
        certificate: approvedCertificate,
        certificateReviewStatus,
    };
};

export const getWorkshopRegistration = async (userId, workshopId) => {
    const registration = await prisma.registration.findUnique({
        where: {
            userId_workshopId: {
                userId,
                workshopId: Number(workshopId),
            },
        },
        include: {
            workshop: true,
            certificate: true,
        },
    });

    return formatRegistrationForStudent(registration);
};

export const getMyRegistrations = async (userId) => {
    const registrations = await prisma.registration.findMany({
        where: { userId },
        include: {
            workshop: true,
            certificate: true,
        },
        orderBy: {
            registrationDate: "desc",
        },
    });

    return registrations.map(formatRegistrationForStudent);
};