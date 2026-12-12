import type { CookieOptions, Express } from "express";
import {
  generateSessionToken,
  SESSION_COOKIE_NAME,
  SESSION_DURATION_MS,
  verifyPassword,
} from "../auth/crypto.js";
import { getRequestAuth } from "../auth/middleware.js";
import type { LoginRateLimiter } from "../auth/rate-limit.js";
import type { DatabaseClient } from "../auth/types.js";
import { loginBodySchema } from "../schemas/auth.js";
import { formatZodError } from "../schemas/validation.js";

function getCookieBaseOptions(): CookieOptions {
  return {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
  };
}

export function registerAuthPublicRoutes(
  app: Express,
  db: DatabaseClient,
  rateLimiter: LoginRateLimiter,
): void {
  app.post("/api/auth/login", async (req, res, next) => {
    try {
      const parsed = loginBodySchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json(formatZodError(parsed.error, "Email and password are required."));
        return;
      }

      const credentials = parsed.data;
      const clientIp = req.ip || req.socket.remoteAddress || "unknown";
      if (rateLimiter.isBlocked(credentials.email, clientIp)) {
        res.status(429).json({
          error: "Too many failed sign-in attempts. Please try again later.",
        });
        return;
      }

      const user = await db.user.findUnique({
        where: { email: credentials.email },
      });

      const isValid = await verifyPassword(credentials.password, user ? user.passwordHash : null);

      if (!user || !isValid) {
        rateLimiter.recordFailure(credentials.email, clientIp);
        res.status(401).json({ error: "Invalid email or password" });
        return;
      }

      rateLimiter.reset(credentials.email, clientIp);

      const { rawToken, tokenHash } = generateSessionToken();
      const expiresAt = new Date(Date.now() + SESSION_DURATION_MS);

      await db.session.create({
        data: {
          id: tokenHash,
          userId: user.id,
          expiresAt,
        },
      });

      res.cookie(SESSION_COOKIE_NAME, rawToken, {
        ...getCookieBaseOptions(),
        maxAge: SESSION_DURATION_MS,
      });

      res.status(200).json({
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
      });
    } catch (error) {
      next(error);
    }
  });
}

export function registerAuthProtectedRoutes(app: Express, db: DatabaseClient): void {
  app.get("/api/auth/me", (req, res) => {
    const auth = getRequestAuth(req);
    if (!auth) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }
    res.status(200).json(auth.user);
  });

  app.post("/api/auth/logout", async (req, res, next) => {
    try {
      const auth = getRequestAuth(req);
      if (auth) {
        await db.session.deleteMany({
          where: { id: auth.sessionId },
        });
      }
      res.clearCookie(SESSION_COOKIE_NAME, getCookieBaseOptions());
      res.status(200).json({ ok: true });
    } catch (error) {
      next(error);
    }
  });
}
