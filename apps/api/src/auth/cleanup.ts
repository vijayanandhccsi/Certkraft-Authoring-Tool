import type { DatabaseClient } from "./types.js";

export const ONE_DAY_MS = 24 * 60 * 60 * 1000;

export async function deleteExpiredSessions(db: DatabaseClient): Promise<number> {
  const result = await db.session.deleteMany({
    where: {
      expiresAt: {
        lt: new Date(),
      },
    },
  });
  return result.count;
}

export function scheduleSessionCleanup(db: DatabaseClient, intervalMs = ONE_DAY_MS): () => void {
  const runCleanup = () => {
    void deleteExpiredSessions(db).catch((error: unknown) => {
      console.error("Failed to clean up expired sessions:", error);
    });
  };

  runCleanup();
  const timer = setInterval(runCleanup, intervalMs);
  timer.unref();

  return () => {
    clearInterval(timer);
  };
}
