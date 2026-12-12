import type { Express } from "express";
import type { DatabaseClient } from "../auth/types.js";

export type HealthResponse = { ok: true; db: "connected" } | { ok: false; db: "error" };

export function registerHealthRoutes(app: Express, db: DatabaseClient): void {
  app.get("/api/health", async (_req, res) => {
    try {
      await db.$queryRaw`SELECT 1`;
      const payload: HealthResponse = { ok: true, db: "connected" };
      res.status(200).json(payload);
    } catch {
      const payload: HealthResponse = { ok: false, db: "error" };
      res.status(503).json(payload);
    }
  });
}
