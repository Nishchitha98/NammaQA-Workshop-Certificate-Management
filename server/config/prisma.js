
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../generated/prisma/client.ts";

const adapter = new PrismaPg({
    connectionString:
        process.env.DATABASE_URL_POOLED ??
        process.env.DATABASE_URL,
});

const globalForPrisma = globalThis;

export const prisma =
    globalForPrisma.__nammaQaPrisma ?? new PrismaClient({ adapter });

if (process.env.NODE_ENV !== "production") {
    globalForPrisma.__nammaQaPrisma = prisma;
}
