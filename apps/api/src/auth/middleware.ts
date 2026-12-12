import type { Request, RequestHandler } from "express";
import { hashSessionToken, parseCookies, SESSION_COOKIE_NAME } from "./crypto.js";
import type { AuthUser, DatabaseClient } from "./types.js";

export interface AuthContext {
  user: AuthUser;
  sessionId: string;
}

const requestAuthMap = new WeakMap<Request, AuthContext>();

export function getRequestAuth(req: Request): AuthContext | undefined {
  return requestAuthMap.get(req);
}

export function createRequireAuth(db: DatabaseClient): RequestHandler {
  return async (req, res, next) => {
    try {
      const cookies = parseCookies(req.headers.cookie);
      const rawToken = cookies[SESSION_COOKIE_NAME];
      if (!rawToken) {
        res.status(401).json({ error: "Unauthorized" });
        return;
      }

      const tokenHash = hashSessionToken(rawToken);
      const session = await db.session.findUnique({
        where: { id: tokenHash },
        include: { user: true },
      });

      if (!session) {
        res.status(401).json({ error: "Unauthorized" });
        return;
      }

      const now = new Date();
      if (session.expiresAt.getTime() <= now.getTime()) {
        await db.session.deleteMany({ where: { id: session.id } });
        res.status(401).json({ error: "Unauthorized" });
        return;
      }

      await db.session.update({
        where: { id: session.id },
        data: { lastUsedAt: now },
      });

      requestAuthMap.set(req, {
        sessionId: session.id,
        user: {
          id: session.user.id,
          email: session.user.email,
          name: session.user.name,
          role: session.user.role,
        },
      });

      next();
    } catch (error) {
      next(error);
    }
  };
}
