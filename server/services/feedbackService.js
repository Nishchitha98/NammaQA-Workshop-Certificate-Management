import { prisma } from "../config/prisma.js";

export const STANDARD_FEEDBACK_QUESTIONS = [
    {
        category: "Content and Learning",
        questionText: "How would you rate the overall quality of the workshop content?",
        displayOrder: 1,
    },
    {
        category: "Content and Learning",
        questionText: "How relevant was the workshop content to your academic or professional goals?",
        displayOrder: 2,
    },
    {
        category: "Content and Learning",
        questionText: "How effectively were the concepts explained?",
        displayOrder: 3,
    },
    {
        category: "Presenter and Delivery",
        questionText: "How would you rate the presenter's subject knowledge?",
        displayOrder: 4,
    },
    {
        category: "Presenter and Delivery",
        questionText: "How engaging and interactive was the presentation?",
        displayOrder: 5,
    },
    {
        category: "Practical Experience",
        questionText: "How useful were the practical demonstrations, activities, or hands-on sessions?",
        displayOrder: 6,
    },
    {
        category: "Organization",
        questionText: "How would you rate the overall organization and management of the workshop?",
        displayOrder: 7,
    },
    {
        category: "Overall Satisfaction",
        questionText: "How satisfied are you with the overall workshop experience?",
        displayOrder: 8,
    },
];

export const isWorkshopCompleted = (workshop) => {
    return Boolean(workshop && workshop.status === "COMPLETED");
};

const writeAuditLog = async (tx, adminUserId, action, entityType, entityId, details) => {
    await tx.adminAuditLog.create({
        data: {
            adminUserId,
            action,
            entityType,
            entityId,
            details: details ? JSON.stringify(details) : null,
        },
    });
};

// ============================================================================
// STUDENT SERVICES
// ============================================================================

export const getStudentWorkshopFeedbackState = async (userId, workshopId) => {
    const wId = Number(workshopId);
    if (!Number.isInteger(wId) || wId <= 0) {
        throw new Error("INVALID_WORKSHOP_ID");
    }

    const [workshop, registration, submission, activeQuestions] = await Promise.all([
        prisma.workshop.findUnique({ where: { workshopId: wId } }),
        prisma.registration.findUnique({
            where: {
                userId_workshopId: {
                    userId: Number(userId),
                    workshopId: wId,
                },
            },
        }),
        prisma.feedbackSubmission.findUnique({
            where: {
                userId_workshopId: {
                    userId: Number(userId),
                    workshopId: wId,
                },
            },
            include: {
                responses: {
                    orderBy: { feedbackId: "asc" },
                    select: {
                        feedbackId: true,
                        questionId: true,
                        questionTextSnapshot: true,
                        categorySnapshot: true,
                        rating: true,
                        submittedAt: true,
                    },
                },
            },
        }),
        prisma.feedbackQuestion.findMany({
            where: { workshopId: wId, isActive: true },
            orderBy: [{ displayOrder: "asc" }, { questionId: "asc" }],
            select: {
                questionId: true,
                workshopId: true,
                questionText: true,
                category: true,
                displayOrder: true,
            },
        }),
    ]);

    if (!workshop || workshop.status === "CANCELLED") {
        throw new Error("WORKSHOP_NOT_FOUND");
    }

    const isRegistered = registration?.status === "REGISTERED";
    const completed = isWorkshopCompleted(workshop);
    const alreadySubmitted = Boolean(submission);

    let reason = "ELIGIBLE";
    if (!isRegistered) {
        reason = "NOT_REGISTERED";
    } else if (!completed) {
        reason = "WORKSHOP_NOT_COMPLETED";
    } else if (alreadySubmitted) {
        reason = "ALREADY_SUBMITTED";
    } else if (activeQuestions.length === 0) {
        reason = "NO_ACTIVE_QUESTIONS";
    }

    return {
        isRegistered,
        isCompleted: completed,
        alreadySubmitted,
        eligible: reason === "ELIGIBLE",
        reason,
        questions: activeQuestions,
        submission: submission || null,
    };
};

export const submitStudentFeedback = async (userId, workshopId, { answers, remarks }) => {
    const wId = Number(workshopId);
    const uId = Number(userId);

    if (!Number.isInteger(wId) || wId <= 0) {
        throw new Error("INVALID_WORKSHOP_ID");
    }

    if (!Array.isArray(answers) || answers.length === 0) {
        throw new Error("ANSWERS_REQUIRED");
    }

    const cleanRemarks =
        typeof remarks === "string" ? remarks.trim() : "";

    if (cleanRemarks.length > 1000) {
        throw new Error("REMARKS_TOO_LONG");
    }

    // Validate answer structure and rating range 1..5
    const seenQuestions = new Set();
    const normalizedAnswers = [];

    for (const item of answers) {
        const qId = Number(item?.questionId);
        const rating = Number(item?.rating);

        if (!Number.isInteger(qId) || qId <= 0) {
            throw new Error("INVALID_QUESTION_ID");
        }
        if (seenQuestions.has(qId)) {
            throw new Error("DUPLICATE_QUESTION_ANSWER");
        }
        if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
            throw new Error("INVALID_RATING");
        }

        seenQuestions.add(qId);
        normalizedAnswers.push({ questionId: qId, rating });
    }

    try {
        const createdSubmission = await prisma.$transaction(async (tx) => {
            const workshop = await tx.workshop.findUnique({
                where: { workshopId: wId },
            });

            if (!workshop || workshop.status === "CANCELLED") {
                throw new Error("WORKSHOP_NOT_FOUND");
            }

            const registration = await tx.registration.findUnique({
                where: {
                    userId_workshopId: { userId: uId, workshopId: wId },
                },
            });

            if (!registration || registration.status !== "REGISTERED") {
                throw new Error("NOT_REGISTERED");
            }

            if (!isWorkshopCompleted(workshop)) {
                throw new Error("WORKSHOP_NOT_COMPLETED");
            }

            const existingSubmission = await tx.feedbackSubmission.findUnique({
                where: {
                    userId_workshopId: { userId: uId, workshopId: wId },
                },
            });

            if (existingSubmission) {
                throw new Error("ALREADY_SUBMITTED");
            }

            const activeQuestions = await tx.feedbackQuestion.findMany({
                where: { workshopId: wId, isActive: true },
                orderBy: [{ displayOrder: "asc" }, { questionId: "asc" }],
            });

            if (activeQuestions.length === 0) {
                throw new Error("NO_ACTIVE_QUESTIONS");
            }

            const questionMap = new Map(
                activeQuestions.map((q) => [q.questionId, q])
            );

            // Every submitted question must belong to this workshop & be active
            for (const ans of normalizedAnswers) {
                if (!questionMap.has(ans.questionId)) {
                    throw new Error("INVALID_WORKSHOP_QUESTION");
                }
            }

            // All active questions must be answered
            if (normalizedAnswers.length !== activeQuestions.length) {
                throw new Error("ALL_QUESTIONS_REQUIRED");
            }

            const submission = await tx.feedbackSubmission.create({
                data: {
                    userId: uId,
                    workshopId: wId,
                    remarks: cleanRemarks || null,
                },
            });

            await tx.feedback.createMany({
                data: normalizedAnswers.map((ans) => {
                    const q = questionMap.get(ans.questionId);
                    return {
                        submissionId: submission.submissionId,
                        userId: uId,
                        workshopId: wId,
                        questionId: ans.questionId,
                        questionTextSnapshot: q.questionText,
                        categorySnapshot: q.category,
                        rating: ans.rating,
                    };
                }),
            });

            return await tx.feedbackSubmission.findUnique({
                where: { submissionId: submission.submissionId },
                include: {
                    responses: {
                        orderBy: { feedbackId: "asc" },
                        select: {
                            feedbackId: true,
                            questionId: true,
                            questionTextSnapshot: true,
                            categorySnapshot: true,
                            rating: true,
                            submittedAt: true,
                        },
                    },
                },
            });
        });

        return createdSubmission;
    } catch (error) {
        if (error.code === "P2002") {
            throw new Error("ALREADY_SUBMITTED");
        }
        throw error;
    }
};

// ============================================================================
// ADMIN QUESTION MANAGEMENT & ANALYTICS SERVICES
// ============================================================================

export const getAdminFeedbackWorkshops = async () => {
    const workshops = await prisma.workshop.findMany({
        include: {
            _count: {
                select: {
                    registrations: true,
                    feedbackQuestions: true,
                    feedbackSubmissions: true,
                    feedbacks: true,
                },
            },
        },
        orderBy: { workshopDate: "desc" },
    });

    const averages = await prisma.feedback.groupBy({
        by: ["workshopId"],
        _avg: { rating: true },
    });

    const avgMap = new Map(
        averages.map((row) => [
            row.workshopId,
            row._avg.rating ? Number(row._avg.rating.toFixed(2)) : 0,
        ])
    );

    return workshops.map((w) => ({
        ...w,
        averageRating: avgMap.get(w.workshopId) ?? 0,
    }));
};

export const getWorkshopQuestions = async (workshopId) => {
    const wId = Number(workshopId);
    if (!Number.isInteger(wId) || wId <= 0) {
        throw new Error("INVALID_WORKSHOP_ID");
    }

    const workshop = await prisma.workshop.findUnique({
        where: { workshopId: wId },
    });

    if (!workshop) {
        throw new Error("WORKSHOP_NOT_FOUND");
    }

    const questions = await prisma.feedbackQuestion.findMany({
        where: { workshopId: wId },
        include: {
            _count: {
                select: { feedbacks: true },
            },
        },
        orderBy: [{ displayOrder: "asc" }, { questionId: "asc" }],
    });

    return { workshop, questions };
};

export const initializeStandardQuestions = async (workshopId, adminUserId) => {
    const wId = Number(workshopId);
    if (!Number.isInteger(wId) || wId <= 0) {
        throw new Error("INVALID_WORKSHOP_ID");
    }

    return await prisma.$transaction(async (tx) => {
        const workshop = await tx.workshop.findUnique({
            where: { workshopId: wId },
        });
        if (!workshop) throw new Error("WORKSHOP_NOT_FOUND");

        const existingCount = await tx.feedbackQuestion.count({
            where: { workshopId: wId },
        });

        if (existingCount > 0) {
            throw new Error("QUESTIONS_ALREADY_EXIST");
        }

        await tx.feedbackQuestion.createMany({
            data: STANDARD_FEEDBACK_QUESTIONS.map((q) => ({
                workshopId: wId,
                questionText: q.questionText,
                category: q.category,
                displayOrder: q.displayOrder,
                isActive: true,
            })),
        });

        await writeAuditLog(
            tx,
            adminUserId,
            "INITIALIZE_FEEDBACK_QUESTIONS",
            "WORKSHOP",
            wId,
            { count: STANDARD_FEEDBACK_QUESTIONS.length }
        );

        return await tx.feedbackQuestion.findMany({
            where: { workshopId: wId },
            include: { _count: { select: { feedbacks: true } } },
            orderBy: [{ displayOrder: "asc" }, { questionId: "asc" }],
        });
    });
};

export const createWorkshopQuestion = async (
    workshopId,
    { questionText, category, displayOrder, isActive },
    adminUserId
) => {
    const wId = Number(workshopId);
    if (!Number.isInteger(wId) || wId <= 0) {
        throw new Error("INVALID_WORKSHOP_ID");
    }

    const cleanText = typeof questionText === "string" ? questionText.trim() : "";
    if (!cleanText || cleanText.length > 500) {
        throw new Error("INVALID_QUESTION_TEXT");
    }

    const cleanCategory =
        typeof category === "string" && category.trim()
            ? category.trim().slice(0, 100)
            : "General";

    return await prisma.$transaction(async (tx) => {
        const workshop = await tx.workshop.findUnique({
            where: { workshopId: wId },
        });
        if (!workshop) throw new Error("WORKSHOP_NOT_FOUND");

        let order = Number(displayOrder);
        if (!Number.isInteger(order) || order <= 0) {
            const agg = await tx.feedbackQuestion.aggregate({
                where: { workshopId: wId },
                _max: { displayOrder: true },
            });
            order = (agg._max.displayOrder || 0) + 1;
        }

        const created = await tx.feedbackQuestion.create({
            data: {
                workshopId: wId,
                questionText: cleanText,
                category: cleanCategory,
                displayOrder: order,
                isActive: isActive !== false,
            },
            include: { _count: { select: { feedbacks: true } } },
        });

        await writeAuditLog(
            tx,
            adminUserId,
            "CREATE_FEEDBACK_QUESTION",
            "FEEDBACK_QUESTION",
            created.questionId,
            { workshopId: wId, questionText: cleanText }
        );

        return created;
    });
};

export const updateWorkshopQuestion = async (
    questionId,
    { questionText, category, displayOrder, isActive },
    adminUserId
) => {
    const qId = Number(questionId);
    if (!Number.isInteger(qId) || qId <= 0) {
        throw new Error("INVALID_QUESTION_ID");
    }

    return await prisma.$transaction(async (tx) => {
        const existing = await tx.feedbackQuestion.findUnique({
            where: { questionId: qId },
            include: { _count: { select: { feedbacks: true } } },
        });

        if (!existing) throw new Error("QUESTION_NOT_FOUND");

        const cleanText =
            typeof questionText === "string"
                ? questionText.trim()
                : existing.questionText;

        if (!cleanText || cleanText.length > 500) {
            throw new Error("INVALID_QUESTION_TEXT");
        }

        const hasResponses = existing._count.feedbacks > 0;
        if (hasResponses && cleanText !== existing.questionText) {
            throw new Error("QUESTION_HAS_RESPONSES");
        }

        const cleanCategory =
            typeof category === "string" && category.trim()
                ? category.trim().slice(0, 100)
                : existing.category;

        const order =
            displayOrder !== undefined && Number.isInteger(Number(displayOrder)) && Number(displayOrder) > 0
                ? Number(displayOrder)
                : existing.displayOrder;

        const updated = await tx.feedbackQuestion.update({
            where: { questionId: qId },
            data: {
                questionText: cleanText,
                category: cleanCategory,
                displayOrder: order,
                isActive: isActive !== undefined ? Boolean(isActive) : existing.isActive,
            },
            include: { _count: { select: { feedbacks: true } } },
        });

        await writeAuditLog(
            tx,
            adminUserId,
            "UPDATE_FEEDBACK_QUESTION",
            "FEEDBACK_QUESTION",
            qId,
            { isActive: updated.isActive, displayOrder: updated.displayOrder }
        );

        return updated;
    });
};

export const toggleQuestionStatus = async (questionId, isActive, adminUserId) => {
    const qId = Number(questionId);
    if (!Number.isInteger(qId) || qId <= 0) {
        throw new Error("INVALID_QUESTION_ID");
    }

    return await prisma.$transaction(async (tx) => {
        const existing = await tx.feedbackQuestion.findUnique({
            where: { questionId: qId },
        });
        if (!existing) throw new Error("QUESTION_NOT_FOUND");

        const nextStatus =
            isActive !== undefined ? Boolean(isActive) : !existing.isActive;

        const updated = await tx.feedbackQuestion.update({
            where: { questionId: qId },
            data: { isActive: nextStatus },
            include: { _count: { select: { feedbacks: true } } },
        });

        await writeAuditLog(
            tx,
            adminUserId,
            nextStatus ? "ACTIVATE_FEEDBACK_QUESTION" : "DEACTIVATE_FEEDBACK_QUESTION",
            "FEEDBACK_QUESTION",
            qId,
            { workshopId: existing.workshopId }
        );

        return updated;
    });
};

export const reorderWorkshopQuestions = async (
    workshopId,
    orderedQuestionIds,
    adminUserId
) => {
    const wId = Number(workshopId);
    if (!Number.isInteger(wId) || wId <= 0) {
        throw new Error("INVALID_WORKSHOP_ID");
    }

    if (!Array.isArray(orderedQuestionIds) || orderedQuestionIds.length === 0) {
        throw new Error("ORDERED_IDS_REQUIRED");
    }

    return await prisma.$transaction(async (tx) => {
        const existing = await tx.feedbackQuestion.findMany({
            where: { workshopId: wId },
            select: { questionId: true },
        });

        const validIds = new Set(existing.map((q) => q.questionId));
        for (const id of orderedQuestionIds) {
            if (!validIds.has(Number(id))) {
                throw new Error("INVALID_WORKSHOP_QUESTION");
            }
        }

        for (let idx = 0; idx < orderedQuestionIds.length; idx++) {
            await tx.feedbackQuestion.update({
                where: { questionId: Number(orderedQuestionIds[idx]) },
                data: { displayOrder: idx + 1 },
            });
        }

        await writeAuditLog(
            tx,
            adminUserId,
            "REORDER_FEEDBACK_QUESTIONS",
            "WORKSHOP",
            wId,
            { orderedQuestionIds }
        );

        return await tx.feedbackQuestion.findMany({
            where: { workshopId: wId },
            include: { _count: { select: { feedbacks: true } } },
            orderBy: [{ displayOrder: "asc" }, { questionId: "asc" }],
        });
    });
};

export const deleteWorkshopQuestion = async (questionId, adminUserId) => {
    const qId = Number(questionId);
    if (!Number.isInteger(qId) || qId <= 0) {
        throw new Error("INVALID_QUESTION_ID");
    }

    return await prisma.$transaction(async (tx) => {
        const existing = await tx.feedbackQuestion.findUnique({
            where: { questionId: qId },
            include: { _count: { select: { feedbacks: true } } },
        });

        if (!existing) throw new Error("QUESTION_NOT_FOUND");
        if (existing._count.feedbacks > 0) {
            throw new Error("QUESTION_HAS_RESPONSES");
        }

        await writeAuditLog(
            tx,
            adminUserId,
            "DELETE_FEEDBACK_QUESTION",
            "FEEDBACK_QUESTION",
            qId,
            { workshopId: existing.workshopId, questionText: existing.questionText }
        );

        await tx.feedbackQuestion.delete({ where: { questionId: qId } });
        return existing;
    });
};

export const getWorkshopFeedbackAnalytics = async (workshopId, filters = {}) => {
    const wId = Number(workshopId);
    if (!Number.isInteger(wId) || wId <= 0) {
        throw new Error("INVALID_WORKSHOP_ID");
    }

    const workshop = await prisma.workshop.findUnique({
        where: { workshopId: wId },
    });

    if (!workshop) {
        throw new Error("WORKSHOP_NOT_FOUND");
    }

    const whereClause = { workshopId: wId };

    if (filters.dateFrom || filters.dateTo) {
        whereClause.submittedAt = {};
        if (filters.dateFrom) {
            whereClause.submittedAt.gte = new Date(`${filters.dateFrom}T00:00:00.000Z`);
        }
        if (filters.dateTo) {
            whereClause.submittedAt.lte = new Date(`${filters.dateTo}T23:59:59.999Z`);
        }
    }

    const allSubmissions = await prisma.feedbackSubmission.findMany({
        where: whereClause,
        include: {
            user: {
                select: {
                    userId: true,
                    fullName: true,
                    email: true,
                    department: true,
                },
            },
            responses: {
                orderBy: { feedbackId: "asc" },
                select: {
                    feedbackId: true,
                    questionId: true,
                    questionTextSnapshot: true,
                    categorySnapshot: true,
                    rating: true,
                    submittedAt: true,
                },
            },
        },
        orderBy: { submittedAt: "desc" },
    });

    const departmentFilter = filters.department?.trim();
    const searchFilter = filters.search?.trim().toLowerCase();
    const ratingFilter = filters.rating ? Number(filters.rating) : null;

    const filteredSubmissions = allSubmissions
        .map((sub) => {
            const count = sub.responses.length;
            const sum = sub.responses.reduce((acc, r) => acc + r.rating, 0);
            const avg = count > 0 ? Number((sum / count).toFixed(2)) : 0;
            return { ...sub, averageRating: avg };
        })
        .filter((sub) => {
            if (departmentFilter && departmentFilter !== "ALL") {
                if ((sub.user?.department || "") !== departmentFilter) return false;
            }
            if (ratingFilter && ratingFilter >= 1 && ratingFilter <= 5) {
                const rounded = Math.round(sub.averageRating);
                if (rounded !== ratingFilter) return false;
            }
            if (searchFilter) {
                const match =
                    sub.user?.fullName?.toLowerCase().includes(searchFilter) ||
                    sub.user?.email?.toLowerCase().includes(searchFilter) ||
                    sub.remarks?.toLowerCase().includes(searchFilter);
                if (!match) return false;
            }
            return true;
        });

    const overallDist = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    let totalResponses = 0;
    let totalRatingSum = 0;

    const questionStatsMap = new Map();

    // Seed map with workshop's defined questions so 0-response questions also appear
    const workshopQuestions = await prisma.feedbackQuestion.findMany({
        where: { workshopId: wId },
        orderBy: [{ displayOrder: "asc" }, { questionId: "asc" }],
    });

    for (const q of workshopQuestions) {
        questionStatsMap.set(q.questionId, {
            questionId: q.questionId,
            questionText: q.questionText,
            category: q.category,
            isActive: q.isActive,
            displayOrder: q.displayOrder,
            totalResponses: 0,
            ratingSum: 0,
            averageRating: 0,
            distribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
        });
    }

    for (const sub of filteredSubmissions) {
        for (const resp of sub.responses) {
            totalResponses += 1;
            totalRatingSum += resp.rating;
            if (resp.rating >= 1 && resp.rating <= 5) {
                overallDist[resp.rating] += 1;
            }

            if (!questionStatsMap.has(resp.questionId)) {
                questionStatsMap.set(resp.questionId, {
                    questionId: resp.questionId,
                    questionText: resp.questionTextSnapshot,
                    category: resp.categorySnapshot || "General",
                    isActive: false,
                    displayOrder: 999,
                    totalResponses: 0,
                    ratingSum: 0,
                    averageRating: 0,
                    distribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
                });
            }

            const qStat = questionStatsMap.get(resp.questionId);
            qStat.totalResponses += 1;
            qStat.ratingSum += resp.rating;
            if (resp.rating >= 1 && resp.rating <= 5) {
                qStat.distribution[resp.rating] += 1;
            }
        }
    }

    const questionAnalytics = Array.from(questionStatsMap.values()).map((q) => ({
        questionId: q.questionId,
        questionText: q.questionText,
        category: q.category,
        isActive: q.isActive,
        displayOrder: q.displayOrder,
        totalResponses: q.totalResponses,
        averageRating:
            q.totalResponses > 0
                ? Number((q.ratingSum / q.totalResponses).toFixed(2))
                : 0,
        distribution: q.distribution,
    }));

    return {
        workshop,
        overview: {
            totalSubmissions: filteredSubmissions.length,
            totalStudentsResponded: filteredSubmissions.length,
            totalResponses,
            averageOverallRating:
                totalResponses > 0
                    ? Number((totalRatingSum / totalResponses).toFixed(2))
                    : 0,
            ratingDistribution: overallDist,
        },
        questionAnalytics,
        submissions: filteredSubmissions,
    };
};
