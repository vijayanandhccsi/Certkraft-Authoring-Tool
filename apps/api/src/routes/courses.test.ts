import request from "supertest";
import { beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../app.js";
import { SESSION_COOKIE_NAME } from "../auth/crypto.js";
import type { UserRecord } from "../auth/types.js";
import { buildCoursesFixture, createMockDb, createTestUsers, loginAs } from "../test/mock-db.js";

describe("Courses router", () => {
  let validUser: UserRecord;
  let otherUser: UserRecord;

  beforeAll(async () => {
    ({ validUser, otherUser } = await createTestUsers());
  });

  it("GET /api/courses requires auth, lists only owner courses sorted by activity, and filters by search", async () => {
    const { db } = createMockDb([validUser, otherUser], buildCoursesFixture());
    const app = createApp(db);

    const unauth = await request(app).get("/api/courses");
    expect(unauth.status).toBe(401);

    const token = await loginAs(app, validUser.email);

    const listRes = await request(app)
      .get("/api/courses")
      .set("Cookie", `${SESSION_COOKIE_NAME}=${token}`);
    expect(listRes.status).toBe(200);
    const body = listRes.body as { courses: Array<{ id: string; lessonCount: number }> };
    expect(body.courses.map((c) => c.id)).toEqual([
      "c2222222-2222-4222-8222-222222222222",
      "c3333333-3333-4333-8333-333333333333",
      "c1111111-1111-4111-8111-111111111111",
    ]);

    const searchRes = await request(app)
      .get("/api/courses?search=phishing")
      .set("Cookie", `${SESSION_COOKIE_NAME}=${token}`);
    expect(searchRes.status).toBe(200);
    expect((searchRes.body as { courses: Array<{ id: string }> }).courses).toHaveLength(1);

    const tooLongSearch = await request(app)
      .get(`/api/courses?search=${"a".repeat(121)}`)
      .set("Cookie", `${SESSION_COOKIE_NAME}=${token}`);
    expect(tooLongSearch.status).toBe(400);
  });

  it("POST /api/courses validates zod payload and creates content/blank courses", async () => {
    const { db } = createMockDb([validUser]);
    const app = createApp(db);
    const token = await loginAs(app, validUser.email);

    const contentRes = await request(app)
      .post("/api/courses")
      .set("Cookie", `${SESSION_COOKIE_NAME}=${token}`)
      .send({
        title: "  CCNA Routing  ",
        startWith: "content",
        themeColor: "#0e5a8a",
      });
    expect(contentRes.status).toBe(201);
    expect(contentRes.body).toMatchObject({
      course: { title: "CCNA Routing", themeColor: "#0E5A8A", lessonCount: 1 },
    });

    const blankRes = await request(app)
      .post("/api/courses")
      .set("Cookie", `${SESSION_COOKIE_NAME}=${token}`)
      .send({
        title: "Blank Sandbox",
        startWith: "blank",
        themeColor: "#2563EB",
      });
    expect(blankRes.status).toBe(201);
    expect(blankRes.body).toMatchObject({
      course: { lessonCount: 0 },
      firstLessonId: null,
    });

    const badTitle = await request(app)
      .post("/api/courses")
      .set("Cookie", `${SESSION_COOKIE_NAME}=${token}`)
      .send({ title: "   ", startWith: "content", themeColor: "#0E5A8A" });
    expect(badTitle.status).toBe(400);

    const badColor = await request(app)
      .post("/api/courses")
      .set("Cookie", `${SESSION_COOKIE_NAME}=${token}`)
      .send({ title: "Course", startWith: "content", themeColor: "#123456" });
    expect(badColor.status).toBe(400);
  });

  it("GET /api/courses/:id and PATCH /api/courses/:id enforce owner-only 404 and zod validation", async () => {
    const { db } = createMockDb([validUser, otherUser], buildCoursesFixture());
    const app = createApp(db);
    const token = await loginAs(app, validUser.email);
    const courseId = "c3333333-3333-4333-8333-333333333333";

    const getRes = await request(app)
      .get(`/api/courses/${courseId}`)
      .set("Cookie", `${SESSION_COOKIE_NAME}=${token}`);
    expect(getRes.status).toBe(200);
    const getBody = getRes.body as { course: { id: string; lastOpenedAt: string | null } };
    expect(getBody.course.id).toBe(courseId);
    expect(typeof getBody.course.lastOpenedAt).toBe("string");

    const otherGet = await request(app)
      .get("/api/courses/c4444444-4444-4444-8444-444444444444")
      .set("Cookie", `${SESSION_COOKIE_NAME}=${token}`);
    expect(otherGet.status).toBe(404);

    const patchRes = await request(app)
      .patch(`/api/courses/${courseId}`)
      .set("Cookie", `${SESSION_COOKIE_NAME}=${token}`)
      .send({ title: "Updated Course Title", themeColor: "#7C3AED" });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body).toMatchObject({
      course: { id: courseId, title: "Updated Course Title", themeColor: "#7C3AED" },
    });

    const emptyPatch = await request(app)
      .patch(`/api/courses/${courseId}`)
      .set("Cookie", `${SESSION_COOKIE_NAME}=${token}`)
      .send({});
    expect(emptyPatch.status).toBe(400);

    const otherPatch = await request(app)
      .patch("/api/courses/c4444444-4444-4444-8444-444444444444")
      .set("Cookie", `${SESSION_COOKIE_NAME}=${token}`)
      .send({ title: "Hijack" });
    expect(otherPatch.status).toBe(404);
  });
});
