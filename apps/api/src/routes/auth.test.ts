import request from "supertest";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { createApp } from "../app.js";
import { deleteExpiredSessions, scheduleSessionCleanup } from "../auth/cleanup.js";
import { hashSessionToken, SESSION_COOKIE_NAME } from "../auth/crypto.js";
import { createLoginRateLimiter } from "../auth/rate-limit.js";
import type { UserRecord } from "../auth/types.js";
import {
  createMockDb,
  createTestUsers,
  extractCookieValue,
  getSetCookieHeaders,
} from "../test/mock-db.js";

describe("Auth router", () => {
  let validUser: UserRecord;

  beforeAll(async () => {
    ({ validUser } = await createTestUsers());
  });

  it("POST /api/auth/login returns 400 with field errors when email or password is invalid", async () => {
    const { db } = createMockDb([validUser]);
    const app = createApp(db);

    const res = await request(app)
      .post("/api/auth/login")
      .send({ email: "not-an-email", password: "" });

    expect(res.status).toBe(400);
    const body = res.body as { error: string; fields: Record<string, string> };
    expect(typeof body.error).toBe("string");
    expect(body.fields).toBeTypeOf("object");
  });

  it("POST /api/auth/login succeeds, sets httpOnly SameSite=Lax cookie, and hashes token", async () => {
    const { db, sessions } = createMockDb([validUser]);
    const app = createApp(db);

    const res = await request(app)
      .post("/api/auth/login")
      .send({ email: "Author@CertKraft.in", password: "correct-horse-battery" });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      id: validUser.id,
      email: validUser.email,
      name: validUser.name,
      role: validUser.role,
    });

    const rawToken = extractCookieValue(res, SESSION_COOKIE_NAME);
    expect(rawToken).toMatch(/^[0-9a-f]{64}$/);

    const setCookieLines = getSetCookieHeaders(res);
    expect(setCookieLines.some((line) => line.includes("HttpOnly"))).toBe(true);
    expect(setCookieLines.some((line) => line.includes("SameSite=Lax"))).toBe(true);

    const expectedHash = hashSessionToken(rawToken);
    expect(sessions.has(expectedHash)).toBe(true);
    expect(sessions.has(rawToken)).toBe(false);
  });

  it("POST /api/auth/login returns uniform 401 message for wrong password and unknown email", async () => {
    const { db } = createMockDb([validUser]);
    const app = createApp(db);

    const wrongPass = await request(app)
      .post("/api/auth/login")
      .send({ email: validUser.email, password: "wrong-password" });
    const unknownEmail = await request(app)
      .post("/api/auth/login")
      .send({ email: "nobody@certkraft.in", password: "wrong-password" });

    expect(wrongPass.status).toBe(401);
    expect(unknownEmail.status).toBe(401);
    expect(wrongPass.body).toEqual({ error: "Invalid email or password" });
    expect(unknownEmail.body).toEqual(wrongPass.body);
  });

  it("POST /api/auth/login rate limits after 5 failed attempts per email+IP per 15 minutes", async () => {
    let now = 1_700_000_000_000;
    const nowSpy = vi.spyOn(Date, "now").mockImplementation(() => now);
    const rateLimiter = createLoginRateLimiter();
    const { db } = createMockDb([validUser]);
    const app = createApp(db, { rateLimiter });

    try {
      for (let attempt = 0; attempt < 5; attempt += 1) {
        const failRes = await request(app)
          .post("/api/auth/login")
          .send({ email: validUser.email, password: "wrong-password" });
        expect(failRes.status).toBe(401);
      }

      const blockedRes = await request(app)
        .post("/api/auth/login")
        .send({ email: validUser.email, password: "correct-horse-battery" });
      expect(blockedRes.status).toBe(429);

      now += 15 * 60 * 1000 + 1;
      const allowedAfterWindow = await request(app)
        .post("/api/auth/login")
        .send({ email: validUser.email, password: "correct-horse-battery" });
      expect(allowedAfterWindow.status).toBe(200);
    } finally {
      nowSpy.mockRestore();
    }
  });

  it("GET /api/auth/me and POST /api/auth/logout enforce and clear sessions", async () => {
    const { db, sessions } = createMockDb([validUser]);
    const app = createApp(db);

    const unauth = await request(app).get("/api/auth/me");
    expect(unauth.status).toBe(401);

    const loginRes = await request(app)
      .post("/api/auth/login")
      .send({ email: validUser.email, password: "correct-horse-battery" });
    const rawToken = extractCookieValue(loginRes, SESSION_COOKIE_NAME);

    const meRes = await request(app)
      .get("/api/auth/me")
      .set("Cookie", `${SESSION_COOKIE_NAME}=${rawToken}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body).toMatchObject({ id: validUser.id, email: validUser.email });

    const logoutRes = await request(app)
      .post("/api/auth/logout")
      .set("Cookie", `${SESSION_COOKIE_NAME}=${rawToken}`);
    expect(logoutRes.status).toBe(200);
    expect(sessions.size).toBe(0);

    const meAfter = await request(app)
      .get("/api/auth/me")
      .set("Cookie", `${SESSION_COOKIE_NAME}=${rawToken}`);
    expect(meAfter.status).toBe(401);
  });

  it("requireAuth blocks protected routes and error handler masks 500 stack traces", async () => {
    const { db } = createMockDb([validUser], { failThrowOnCourseFind: true });
    const app = createApp(db);

    const blocked = await request(app).get("/api/unknown-protected");
    expect(blocked.status).toBe(401);

    const loginRes = await request(app)
      .post("/api/auth/login")
      .send({ email: validUser.email, password: "correct-horse-battery" });
    const token = extractCookieValue(loginRes, SESSION_COOKIE_NAME);

    const notFound = await request(app)
      .get("/api/unknown-protected")
      .set("Cookie", `${SESSION_COOKIE_NAME}=${token}`);
    expect(notFound.status).toBe(404);

    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const serverErr = await request(app)
      .get("/api/courses")
      .set("Cookie", `${SESSION_COOKIE_NAME}=${token}`);
    expect(serverErr.status).toBe(500);
    expect(serverErr.body).toEqual({ error: "Internal server error." });
    expect(JSON.stringify(serverErr.body)).not.toContain("Secret DB connection string");
    errSpy.mockRestore();

    await db.session.create({
      data: {
        id: "expired-hash",
        userId: validUser.id,
        expiresAt: new Date(Date.now() - 60_000),
      },
    });
    const deleted = await deleteExpiredSessions(db);
    expect(deleted).toBe(1);

    // Malformed JSON triggers SyntaxError branch in errorHandler
    const badJson = await request(app)
      .post("/api/auth/login")
      .set("Content-Type", "application/json")
      .send("{bad json");
    expect(badJson.status).toBe(400);
    expect(badJson.body).toEqual({ error: "Invalid JSON request body." });

    // scheduleSessionCleanup runs cleanup and clears interval on stop
    const stop = scheduleSessionCleanup(db);
    stop();
  });
});
