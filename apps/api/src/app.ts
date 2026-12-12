import express, { type Express } from "express";
import { createRequireAuth } from "./auth/middleware.js";
import { createLoginRateLimiter, type LoginRateLimiter } from "./auth/rate-limit.js";
import type { DatabaseClient } from "./auth/types.js";
import { getMediaUploadConfig } from "./media/inspect.js";
import { errorHandler } from "./middleware/error-handler.js";
import { registerAuthProtectedRoutes, registerAuthPublicRoutes } from "./routes/auth.js";
import { registerCourseRoutes } from "./routes/courses.js";
import { registerHealthRoutes } from "./routes/health.js";
import { registerLessonRoutes } from "./routes/lessons.js";
import { registerMediaRoutes } from "./routes/media.js";

export type { HealthResponse } from "./routes/health.js";

export interface CreateAppOptions {
  rateLimiter?: LoginRateLimiter;
  uploadDir?: string;
}

export function createApp(db: DatabaseClient, options: CreateAppOptions = {}): Express {
  const app = express();
  const rateLimiter = options.rateLimiter ?? createLoginRateLimiter();

  app.use(express.json());

  registerHealthRoutes(app, db);
  registerAuthPublicRoutes(app, db, rateLimiter);

  const requireAuth = createRequireAuth(db);
  app.use("/api", requireAuth);
  app.use("/media", requireAuth);

  registerAuthProtectedRoutes(app, db);
  registerCourseRoutes(app, db);
  registerLessonRoutes(app, db);
  registerMediaRoutes(app, db, getMediaUploadConfig(options.uploadDir));

  app.use("/api", (_req, res) => {
    res.status(404).json({ error: "Not found" });
  });

  app.use(errorHandler);

  return app;
}
