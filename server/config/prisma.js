
import "dotenv/config";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "../../generated/prisma/client.ts";
import { readFileSync } from "node:fs";

const databaseUrl = new URL(process.env.DATABASE_URL);

const adapter = new PrismaMariaDb({
    host: databaseUrl.hostname,
    port: Number(databaseUrl.port),
    user: decodeURIComponent(databaseUrl.username),
    password: decodeURIComponent(databaseUrl.password),
    database: databaseUrl.pathname.slice(1),
    ssl: {
        ca: readFileSync(
            new URL("../../certs/isrgrootx1.pem", import.meta.url)
        ),
    },
    connectionLimit: 5,
});

export const prisma = new PrismaClient({ adapter });
