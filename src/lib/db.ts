import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

const READ_OPERATIONS = new Set([
  "findUnique",
  "findUniqueOrThrow",
  "findFirst",
  "findFirstOrThrow",
  "findMany",
  "count",
  "aggregate",
  "groupBy",
]);

function isDroppedConnection(err: unknown) {
  const message = err instanceof Error ? err.message : String(err);
  return /Connection terminated|ECONNRESET|socket hang up/i.test(message);
}

function createClient() {
  // Pooled Neon connection string (PgBouncer); keep the per-instance pool small and
  // drop idle sockets early so a connection closed upstream isn't reused.
  const adapter = new PrismaPg({
    connectionString: process.env.DATABASE_URL,
    max: 5,
    idleTimeoutMillis: 10_000,
    keepAlive: true,
  });
  return new PrismaClient({
    adapter,
    // Generous limits so a slow link doesn't abort short transactions (Prisma's default is 5 s).
    transactionOptions: { timeout: 15_000, maxWait: 10_000 },
  }).$extends({
    query: {
      $allModels: {
        // Retry a read once if the connection was dropped mid-query. Writes are
        // never retried, so nothing can be applied twice.
        async $allOperations({ operation, args, query }) {
          try {
            return await query(args);
          } catch (err) {
            if (!READ_OPERATIONS.has(operation) || !isDroppedConnection(err)) throw err;
            return query(args);
          }
        },
      },
    },
  });
}

type Client = ReturnType<typeof createClient>;
const globalForPrisma = globalThis as unknown as { prisma?: Client };

// Reuse one client across hot reloads in development.
export const db = globalForPrisma.prisma ?? createClient();
if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;

export type Db = typeof db;
/** The client passed to interactive `db.$transaction(async (tx) => …)` callbacks. */
export type Tx = Parameters<Parameters<Db["$transaction"]>[0]>[0];
