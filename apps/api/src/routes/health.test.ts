import request from "supertest";
import { beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../app.js";
import type { UserRecord } from "../auth/types.js";
import { createMockDb, createTestUsers } from "../test/mock-db.js";

describe("Health router", () => {
  let validUser: UserRecord;

  beforeAll(async () => {
    ({ validUser } = await createTestUsers());
  });

  it("GET /api/health returns 200 and db: connected when SELECT 1 succeeds", async () => {
    const { db } = createMockDb([validUser]);
    const app = createApp(db);

    const res = await request(app).get("/api/health");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true, db: "connected" });
  });

  it("GET /api/health returns 503 with { ok: false, db: 'error' } when SELECT 1 fails", async () => {
    const { db } = createMockDb([validUser], { failHealth: true });
    const app = createApp(db);

    const res = await request(app).get("/api/health");
    expect(res.status).toBe(503);
    expect(res.body).toEqual({ ok: false, db: "error" });
  });
});
