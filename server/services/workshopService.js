
import { prisma } from "../config/prisma.js";

export const getAllWorkshops = async () => {
    return await prisma.workshop.findMany({
        where: {
            status: {
                not: "CANCELLED",
            },
        },
        orderBy: {
            workshopDate: "asc",
        },
    });
};

export const getAllAdminWorkshops = async () => {
    return await prisma.workshop.findMany({
        include: {
            _count: {
                select: {
                    registrations: true,
                    feedbacks: true,
                },
            },
        },
        orderBy: {
            workshopDate: "asc",
        },
    });
};

export const getWorkshopById = async (workshopId) => {
    return await prisma.workshop.findUnique({
        where: {
            workshopId: Number(workshopId),
        },
    });
};

const toDate = (value) => {
    if (!value) return null;

    const date = new Date(`${value}T00:00:00.000Z`);

    if (Number.isNaN(date.getTime())) {
        throw new Error("Invalid workshop date");
    }

    return date;
};

const toTime = (value) => {
    if (!value) return null;

    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) {
        throw new Error("Invalid time");
    }

    return new Date(`1970-01-01T${value}:00.000Z`);
};

const buildWorkshopData = (data) => ({
    workshopName: data.workshopName.trim(),
    description: data.description?.trim() || null,
    workshopDate: toDate(data.workshopDate),
    startTime: toTime(data.startTime),
    endTime: toTime(data.endTime),
    venue: data.venue?.trim() || null,
    organizer: data.organizer?.trim() || null,
    status: data.status || "SCHEDULED",
});

const writeAuditLog = async (adminUserId, action, workshopId, details) => {
    await prisma.adminAuditLog.create({
        data: {
            adminUserId,
            action,
            entityType: "WORKSHOP",
            entityId: workshopId,
            details: JSON.stringify(details),
        },
    });
};

export const createWorkshop = async (data, adminUserId) => {
    const workshop = await prisma.workshop.create({
        data: buildWorkshopData(data),
    });

    await writeAuditLog(
        adminUserId,
        "CREATE_WORKSHOP",
        workshop.workshopId,
        { workshopName: workshop.workshopName }
    );

    return workshop;
};


export const updateWorkshop = async (workshopId, data, adminUserId) => {
    const id = Number(workshopId);

    if (!Number.isInteger(id) || id <= 0) {
        throw new Error("WORKSHOP_NOT_FOUND");
    }

    return await prisma.$transaction(async (tx) => {
        const existing = await tx.workshop.findUnique({
            where: { workshopId: id },
        });

        if (!existing) {
            throw new Error("WORKSHOP_NOT_FOUND");
        }

        const workshop = await tx.workshop.update({
            where: { workshopId: id },
            data: buildWorkshopData(data),
        });

        await tx.adminAuditLog.create({
            data: {
                adminUserId,
                action: "UPDATE_WORKSHOP",
                entityType: "WORKSHOP",
                entityId: id,
                details: JSON.stringify({
                    workshopName: workshop.workshopName,
                    previousStatus: existing.status,
                    newStatus: workshop.status,
                    statusChanged: existing.status !== workshop.status,
                }),
            },
        });

        return {
            ...workshop,
            statusChanged: existing.status !== workshop.status,
            previousStatus: existing.status,
        };
    });
};


export const deleteWorkshop = async (workshopId, adminUserId) => {
    const id = Number(workshopId);

    const existing = await prisma.workshop.findUnique({
        where: { workshopId: id },
        include: {
            _count: {
                select: {
                    registrations: true,
                    feedbacks: true,
                },
            },
        },
    });

    if (!existing) {
        throw new Error("WORKSHOP_NOT_FOUND");
    }

    if (
        existing._count.registrations > 0 ||
        existing._count.feedbacks > 0
    ) {
        throw new Error("WORKSHOP_HAS_RECORDS");
    }

    await prisma.$transaction(async (tx) => {
        await tx.adminAuditLog.create({
            data: {
                adminUserId,
                action: "DELETE_WORKSHOP",
                entityType: "WORKSHOP",
                entityId: id,
                details: JSON.stringify({
                    workshopName: existing.workshopName,
                }),
            },
        });

        await tx.workshop.delete({
            where: { workshopId: id },
        });
    });

    return existing;
};
