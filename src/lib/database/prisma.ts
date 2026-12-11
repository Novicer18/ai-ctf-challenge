import "server-only";
import { PrismaClient } from "@prisma/client";

// Reuse one client across hot reloads in development.
const globalForPrisma = globalThis as unknown as { __csecPrisma?: PrismaClient };

export const prisma: PrismaClient = globalForPrisma.__csecPrisma ?? new PrismaClient({ log: ["error"] });

if (process.env.NODE_ENV !== "production") globalForPrisma.__csecPrisma = prisma;
