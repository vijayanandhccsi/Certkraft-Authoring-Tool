import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import { PrismaClient } from "@prisma/client";
import { createApp } from "./app.js";
import { scheduleSessionCleanup } from "./auth/cleanup.js";
import { checkFfprobeAvailable } from "./media/ffprobe.js";

const currentDir = dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: resolve(currentDir, "../../../.env") });

const port = Number(process.env.API_PORT ?? 4000);
checkFfprobeAvailable();
const prisma = new PrismaClient();
const app = createApp(prisma);
const stopSessionCleanup = scheduleSessionCleanup(prisma);

const server = app.listen(port, "127.0.0.1", () => {
  console.log(`API listening on http://127.0.0.1:${port}`);
});

const shutdown = async () => {
  stopSessionCleanup();
  server.close();
  await prisma.$disconnect();
  process.exit(0);
};

process.on("SIGINT", () => {
  void shutdown();
});
process.on("SIGTERM", () => {
  void shutdown();
});
