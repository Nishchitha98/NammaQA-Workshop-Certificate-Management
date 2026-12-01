import { prisma } from "../config/prisma.js";

export const getAdminDashboardStats = async () => {
    const [
        totalWorkshops,
        scheduledWorkshops,
        completedWorkshops,
        cancelledWorkshops,
        totalStudents,
        verifiedStudents,
        totalRegistrations,
        activeRegistrations,
        cancelledRegistrations,
        totalFeedback,
        feedbackAgg,
        recentWorkshops,
        recentRegistrations,
    ] = await Promise.all([
        prisma.workshop.count(),
        prisma.workshop.count({ where: { status: "SCHEDULED" } }),
        prisma.workshop.count({ where: { status: "COMPLETED" } }),
        prisma.workshop.count({ where: { status: "CANCELLED" } }),
        prisma.user.count({ where: { role: "STUDENT" } }),
        prisma.user.count({ where: { role: "STUDENT", isEmailVerified: true } }),
        prisma.registration.count(),
        prisma.registration.count({ where: { status: "REGISTERED" } }),
        prisma.registration.count({ where: { status: "CANCELLED" } }),
        prisma.feedbackSubmission.count(),
        prisma.feedback.aggregate({
            _avg: { rating: true },
        }),
        prisma.workshop.findMany({
            take: 5,
            orderBy: { createdAt: "desc" },
            include: {
                _count: {
                    select: {
                        registrations: true,
                        feedbackSubmissions: true,
                    },
                },
            },
        }),
        prisma.registration.findMany({
            take: 6,
            orderBy: { registrationDate: "desc" },
            include: {
                user: {
                    select: {
                        userId: true,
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
                certificate: {
                    select: {
                        certificateId: true,
                        certificateNumber: true,
                        emailStatus: true,
                    },
                },
            },
        }),
    ]);

    const todayStart = new Date();
    todayStart.setUTCHours(0, 0, 0, 0);

    const upcomingWorkshops = await prisma.workshop.count({
        where: {
            status: "SCHEDULED",
            workshopDate: { gte: todayStart },
        },
    });

    return {
        stats: {
            totalWorkshops,
            upcomingWorkshops,
            scheduledWorkshops,
            completedWorkshops,
            cancelledWorkshops,
            totalStudents,
            verifiedStudents,
            totalRegistrations,
            activeRegistrations,
            cancelledRegistrations,
            totalFeedback,
            averageRating: feedbackAgg._avg.rating
                ? Number(feedbackAgg._avg.rating.toFixed(2))
                : 0,
        },
        recentWorkshops,
        recentRegistrations,
    };
};

export const getAdminStudents = async () => {
    return await prisma.user.findMany({
        where: { role: "STUDENT" },
        select: {
            userId: true,
            fullName: true,
            email: true,
            phone: true,
            collegeName: true,
            department: true,
            currentSemester: true,
            isEmailVerified: true,
            emailVerifiedAt: true,
            createdAt: true,
            _count: {
                select: {
                    registrations: true,
                    feedbacks: true,
                },
            },
        },
        orderBy: { createdAt: "desc" },
    });
};

export const getAdminRegistrations = async (certificateIds) => {
    const where = certificateIds?.length
        ? {
            certificate: {
                is: {
                    certificateId: { in: certificateIds },
                },
            },
        }
        : undefined;

    return await prisma.registration.findMany({
        ...(where ? { where } : {}),
        include: {
            user: {
                select: {
                    userId: true,
                    fullName: true,
                    email: true,
                    phone: true,
                    collegeName: true,
                    department: true,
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
            certificate: {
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
                    generatedAt: true,
                    emailedAt: true,
                },
            },
        },
        orderBy: { registrationDate: "desc" },
    });
};

export const getAdminFeedback = async () => {
    const [feedbacks, grouped] = await Promise.all([
        prisma.feedback.findMany({
            include: {
                user: {
                    select: {
                        userId: true,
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
                question: {
                    select: {
                        questionId: true,
                        questionText: true,
                    },
                },
                submission: {
                    select: {
                        submissionId: true,
                        remarks: true,
                    },
                },
            },
            orderBy: { submittedAt: "desc" },
        }),
        prisma.feedback.groupBy({
            by: ["rating"],
            _count: { rating: true },
        }),
    ]);

    const normalized = feedbacks.map((f) => ({
        ...f,
        comments: f.submission?.remarks || null,
    }));

    const totalCount = feedbacks.length;
    const sum = feedbacks.reduce((acc, item) => acc + item.rating, 0);
    const averageRating =
        totalCount > 0 ? Number((sum / totalCount).toFixed(2)) : 0;

    const ratingDistribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    for (const row of grouped) {
        if (row.rating >= 1 && row.rating <= 5) {
            ratingDistribution[row.rating] = row._count.rating;
        }
    }

    return {
        feedbacks: normalized,
        summary: {
            totalCount,
            averageRating,
            ratingDistribution,
        },
    };
};
