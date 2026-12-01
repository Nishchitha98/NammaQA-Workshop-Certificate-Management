
import { prisma } from "../config/prisma.js";
import { generateCertificatePdf } from "./certificatePdfService.js";

const assertWorkshopCompleted = (workshop) => {
    if (workshop.status !== "COMPLETED") {
        throw new Error("WORKSHOP_NOT_COMPLETED");
    }
};

const assertFeedbackSubmitted = async (userId, workshopId) => {
    const submission = await prisma.feedbackSubmission.findUnique({
        where: {
            userId_workshopId: {
                userId: Number(userId),
                workshopId: Number(workshopId),
            },
        },
        select: { submissionId: true },
    });

    if (!submission) {
        throw new Error("FEEDBACK_REQUIRED");
    }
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
            user: {
                select: {
                    fullName: true,
                },
            },
            workshop: true,
            certificate: true,
        },
    });

    if (!registration) {
        throw new Error("REGISTRATION_NOT_FOUND");
    }

    const workshop = registration.workshop;
    assertWorkshopCompleted(workshop);
    await assertFeedbackSubmitted(userId, workshop.workshopId);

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

    return {
        certificate,
        studentName: registration.user.fullName,
        workshopName: workshop.workshopName,
        pdfBuffer: await generateCertificatePdf({
            studentName: registration.user.fullName,
            workshopName: workshop.workshopName,
            workshopDate: workshop.workshopDate,
            certificateNumber: certificate.certificateNumber,
        }),
    };
};

export const getMyCertificates = async (userId) => {
    const id = Number(userId);
    if (!Number.isInteger(id) || id <= 0) {
        throw new Error("INVALID_USER_ID");
    }

    const submittedWorkshops = await prisma.feedbackSubmission.findMany({
        where: { userId: id },
        select: { workshopId: true },
    });
    const workshopIds = submittedWorkshops.map(({ workshopId }) => workshopId);

    const { certificates, pendingReviewCount } = await prisma.$transaction(
        async (tx) => {
            const registration = {
                userId: id,
                status: "REGISTERED",
                workshopId: { in: workshopIds },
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
                                user: {
                                    select: {
                                        fullName: true,
                                    },
                                },
                                workshop: {
                                    select: {
                                        workshopName: true,
                                        status: true,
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
        certificates: certificates
            .filter(
                (certificate) =>
                    certificate.registration.workshop.status === "COMPLETED"
            )
            .map((certificate) => {
            const workshop = certificate.registration.workshop;

            return {
                certificateId: certificate.certificateId,
                certificateNumber: certificate.certificateNumber,
                studentName: certificate.registration.user.fullName,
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
            generationStatus: true,
            approvalStatus: true,
            emailStatus: true,
            registration: {
                select: {
                    user: {
                        select: {
                            fullName: true,
                        },
                    },
                    workshop: {
                        select: {
                            workshopId: true,
                            workshopName: true,
                            workshopDate: true,
                            status: true,
                        },
                    },
                },
            },
        },
    });

    if (!certificate) {
        throw new Error("CERTIFICATE_NOT_FOUND");
    }

    assertWorkshopCompleted(certificate.registration.workshop);
    await assertFeedbackSubmitted(
        ownerId,
        certificate.registration.workshop.workshopId
    );

    if (certificate.generationStatus !== "GENERATED") {
        throw new Error("CERTIFICATE_NOT_GENERATED");
    }

    if (certificate.approvalStatus !== "APPROVED") {
        throw new Error("CERTIFICATE_NOT_APPROVED");
    }

    const registration = certificate.registration;
    return {
        certificate,
        studentName: registration.user.fullName,
        workshopName: registration.workshop.workshopName,
        pdfBuffer: await generateCertificatePdf({
            studentName: registration.user.fullName,
            workshopName: registration.workshop.workshopName,
            workshopDate: registration.workshop.workshopDate,
            certificateNumber: certificate.certificateNumber,
        }),
    };
};
