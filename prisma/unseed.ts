// Removes all development fixtures created by prisma/seed.ts. Run before launch.
import { config } from "dotenv";
config({ path: ".env.local" });

const { db } = await import("../src/lib/db");
const { removeSampleData } = await import("./sample-data");
const removed = await removeSampleData(db);
console.log(`Removed ${removed} sample products and related sample records.`);
await db.$disconnect();
