import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import { LessonType, PrismaClient } from "@prisma/client";

const currentDir = dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: resolve(currentDir, "../../../../.env") });

interface SeedCourseDef {
  title: string;
  themeColor: string;
  hoursAgo: number;
  opened: boolean;
  lessons: Array<{
    title: string;
    type: LessonType;
  }>;
}

const SAMPLE_COURSES: SeedCourseDef[] = [
  {
    title: "Spotting Phishing Emails",
    themeColor: "#DC2626",
    hoursAgo: 3,
    opened: true,
    lessons: [
      { title: "Anatomy of a Phishing Email", type: LessonType.content },
      { title: "Inspecting Sender Headers", type: LessonType.slides },
      { title: "Incident Response Checklist", type: LessonType.content },
    ],
  },
  {
    title: "AWS VPC Subnets & Routing",
    themeColor: "#0E5A8A",
    hoursAgo: 18,
    opened: true,
    lessons: [
      { title: "CIDR Planning & IPv4 Addressing", type: LessonType.slides },
      { title: "Public vs Private Route Tables", type: LessonType.content },
      { title: "NAT Gateways in Practice", type: LessonType.slides },
    ],
  },
  {
    title: "Linux File Permissions",
    themeColor: "#16A34A",
    hoursAgo: 36,
    opened: true,
    lessons: [
      { title: "Understanding rwx & Octal Modes", type: LessonType.content },
      { title: "Special Bits: SUID, SGID & Sticky", type: LessonType.slides },
    ],
  },
  {
    title: "Docker Container Networking",
    themeColor: "#2563EB",
    hoursAgo: 60,
    opened: false,
    lessons: [
      { title: "Bridge vs Host Networks", type: LessonType.slides },
      { title: "DNS Discovery Across Compose Services", type: LessonType.content },
    ],
  },
  {
    title: "Zero Trust Architecture",
    themeColor: "#4F46E5",
    hoursAgo: 96,
    opened: true,
    lessons: [{ title: "Core Principles & Identity Perimeters", type: LessonType.content }],
  },
  {
    title: "Kubernetes Pod Troubleshooting",
    themeColor: "#0F766E",
    hoursAgo: 144,
    opened: true,
    lessons: [
      { title: "Debugging CrashLoopBackOff", type: LessonType.slides },
      { title: "Liveness vs Readiness Probes", type: LessonType.content },
      { title: "Inspecting Events and Logs", type: LessonType.slides },
    ],
  },
];

async function main(): Promise<void> {
  if (process.env.NODE_ENV === "production") {
    console.error("Error: db:seed is dev-only and cannot run when NODE_ENV=production.");
    process.exit(1);
  }

  const prisma = new PrismaClient();
  try {
    const admin = await prisma.user.findFirst({
      where: { role: "admin" },
      orderBy: { createdAt: "asc" },
    });

    if (!admin) {
      console.error(
        'Error: No admin user found. Run "pnpm create-user" to create an admin user first.',
      );
      process.exit(1);
    }

    const existingCourses = await prisma.course.findMany({
      where: { ownerId: admin.id },
      select: { title: true },
    });
    const existingTitles = new Set(existingCourses.map((c) => c.title));

    const nowMs = Date.now();
    let createdCount = 0;

    for (const sample of SAMPLE_COURSES) {
      if (existingTitles.has(sample.title)) {
        continue;
      }

      const activityDate = new Date(nowMs - sample.hoursAgo * 60 * 60 * 1000);
      await prisma.course.create({
        data: {
          ownerId: admin.id,
          title: sample.title,
          themeColor: sample.themeColor,
          lastOpenedAt: sample.opened ? activityDate : null,
          updatedAt: activityDate,
          lessons: {
            create: sample.lessons.map((lesson, idx) => ({
              title: lesson.title,
              type: lesson.type,
              orderNo: idx + 1,
            })),
          },
        },
      });
      createdCount += 1;
    }

    console.log(
      `Seeded ${createdCount} course(s) for admin ${admin.email} (${SAMPLE_COURSES.length} total sample courses configured).`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
