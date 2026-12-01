import "server-only";
import { PrismaClient } from "@prisma/client";
import { env } from "./env";

// Eén gedeelde client, ook tijdens hot reload in ontwikkeling.
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const db =
  globalForPrisma.prisma ??
  new PrismaClient({ log: env.APP_ENV === "development" ? ["warn", "error"] : ["error"] });

if (env.APP_ENV !== "production") globalForPrisma.prisma = db;
