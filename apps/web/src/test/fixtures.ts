import { expect } from "vitest";
import { axe } from "vitest-axe";

export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

export function getFetchUrl(input: RequestInfo | URL): string {
  if (typeof input === "string") {
    return input;
  }
  return input instanceof URL ? input.href : input.url;
}

export function parseRequestBody<T>(init?: RequestInit): T {
  const raw = typeof init?.body === "string" ? init.body : "{}";
  return JSON.parse(raw) as T;
}

export const authUser = {
  id: "u1",
  email: "author@certkraft.in",
  name: "Asha Rao",
  role: "author",
};

export const sampleCourses = [
  {
    id: "c1",
    title: "Spotting Phishing Emails",
    themeColor: "#DC2626",
    lessonCount: 2,
    updatedAt: new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString(),
    lastOpenedAt: new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString(),
  },
  {
    id: "c2",
    title: "AWS VPC Subnets",
    themeColor: "#0E5A8A",
    lessonCount: 1,
    updatedAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(),
    lastOpenedAt: null,
  },
];

export const sampleCourseDetail = {
  course: sampleCourses[0],
  lessons: [
    {
      id: "l1",
      title: "Lesson 1",
      type: "content",
      orderNo: 1,
      authorNotes: null,
      hidden: false,
      nextButton: "course_default",
    },
    {
      id: "l2",
      title: "Inspecting Headers",
      type: "content",
      orderNo: 2,
      authorNotes: "Highlight SPF/DKIM",
      hidden: true,
      nextButton: "after_all_blocks",
    },
  ],
};

export const emptyCourseDetail = {
  course: {
    id: "c-empty",
    title: "Empty Course",
    themeColor: "#0E5A8A",
    lessonCount: 0,
    updatedAt: new Date().toISOString(),
    lastOpenedAt: new Date().toISOString(),
  },
  lessons: [],
};

export const sampleMedia = [
  {
    id: "33333333-3333-4333-8333-333333333331",
    kind: "image",
    originalName: "diagram.png",
    mimeType: "image/png",
    sizeBytes: 24576,
    width: 800,
    height: 600,
    durationSec: null,
    altText: null,
    createdAt: "2026-12-12T08:00:00Z",
    url: "/media/33333333-3333-4333-8333-333333333331/file",
  },
  {
    id: "33333333-3333-4333-8333-333333333332",
    kind: "video",
    originalName: "intro-clip.mp4",
    mimeType: "video/mp4",
    sizeBytes: 2048000,
    width: null,
    height: null,
    durationSec: 75,
    altText: null,
    createdAt: "2026-12-12T07:00:00Z",
    url: "/media/33333333-3333-4333-8333-333333333332/file",
  },
];

export async function expectNoSeriousA11yViolations(container: Element, screenName: string) {
  const results = await axe(container, {
    rules: {
      "color-contrast": { enabled: false },
    },
  });
  const seriousOrCritical = results.violations.filter(
    (v) => v.impact === "serious" || v.impact === "critical",
  );
  expect(
    seriousOrCritical,
    `${screenName} had serious/critical a11y violations: ${JSON.stringify(
      seriousOrCritical.map((v) => ({
        id: v.id,
        impact: v.impact,
        help: v.help,
        targets: v.nodes.map((n) => n.target),
      })),
    )}`,
  ).toHaveLength(0);
}
