import { z } from "zod";

export const COURSE_TITLE_MAX_LENGTH = 120;
export const AUTHOR_NOTES_MAX_LENGTH = 10000;
export const HEX_COLOR_REGEX = /^#[0-9A-Fa-f]{6}$/;

export const COURSE_THEME_SWATCHES = [
  { name: "Ocean", color: "#0E5A8A" },
  { name: "Blue", color: "#2563EB" },
  { name: "Indigo", color: "#4F46E5" },
  { name: "Violet", color: "#7C3AED" },
  { name: "Pink", color: "#DB2777" },
  { name: "Red", color: "#DC2626" },
  { name: "Orange", color: "#EA580C" },
  { name: "Green", color: "#16A34A" },
  { name: "Teal", color: "#0F766E" },
  { name: "Slate", color: "#334155" },
] as const;

export const ALLOWED_THEME_COLORS: ReadonlySet<string> = new Set(
  COURSE_THEME_SWATCHES.map((swatch) => swatch.color),
);

export const lessonTypeSchema = z.enum(["content", "slides"]);
export const lessonNextButtonSchema = z.enum([
  "course_default",
  "always",
  "after_all_blocks",
  "hidden",
]);

export const startWithSchema = z.enum(["content", "blank"], {
  error: "Start option must be content or blank.",
});

export const listCoursesQuerySchema = z.object({
  search: z
    .string({ error: "Search query must be a string." })
    .trim()
    .max(
      COURSE_TITLE_MAX_LENGTH,
      `Search query must be ${COURSE_TITLE_MAX_LENGTH} characters or fewer.`,
    )
    .optional(),
});

export const createCourseBodySchema = z.object({
  title: z
    .string({ error: "Give the course a title." })
    .trim()
    .min(1, "Give the course a title.")
    .max(
      COURSE_TITLE_MAX_LENGTH,
      `Course title must be ${COURSE_TITLE_MAX_LENGTH} characters or fewer.`,
    ),
  startWith: startWithSchema,
  themeColor: z
    .string({ error: "Select a theme colour." })
    .trim()
    .transform((value) => value.toUpperCase())
    .refine((value) => ALLOWED_THEME_COLORS.has(value), {
      message: "Theme colour must be one of the 10 palette swatches.",
    }),
});

export const patchCourseBodySchema = z
  .object({
    title: z
      .string({ error: "Give the course a title." })
      .trim()
      .min(1, "Give the course a title.")
      .max(
        COURSE_TITLE_MAX_LENGTH,
        `Course title must be ${COURSE_TITLE_MAX_LENGTH} characters or fewer.`,
      )
      .optional(),
    themeColor: z
      .string({ error: "Select a theme colour." })
      .trim()
      .transform((value) => value.toUpperCase())
      .refine((value) => ALLOWED_THEME_COLORS.has(value), {
        message: "Theme colour must be one of the 10 palette swatches.",
      })
      .optional(),
  })
  .refine((data) => data.title !== undefined || data.themeColor !== undefined, {
    message: "Provide a course title or theme colour to update.",
  });

export const createLessonBodySchema = z.object({
  title: z
    .string({ error: "Lesson title must be a string." })
    .trim()
    .min(1, "Lesson title cannot be empty.")
    .max(
      COURSE_TITLE_MAX_LENGTH,
      `Lesson title must be ${COURSE_TITLE_MAX_LENGTH} characters or fewer.`,
    )
    .optional(),
  type: lessonTypeSchema.default("content"),
});

export const patchLessonBodySchema = z
  .object({
    title: z
      .string({ error: "Lesson title must be a string." })
      .trim()
      .min(1, "Lesson title cannot be empty.")
      .max(
        COURSE_TITLE_MAX_LENGTH,
        `Lesson title must be ${COURSE_TITLE_MAX_LENGTH} characters or fewer.`,
      )
      .optional(),
    authorNotes: z
      .string({ error: "Author notes must be a string." })
      .max(
        AUTHOR_NOTES_MAX_LENGTH,
        `Author notes must be ${AUTHOR_NOTES_MAX_LENGTH} characters or fewer.`,
      )
      .nullable()
      .optional(),
    hidden: z.boolean({ error: "Hidden must be true or false." }).optional(),
    nextButton: lessonNextButtonSchema.optional(),
  })
  .refine(
    (data) =>
      data.title !== undefined ||
      data.authorNotes !== undefined ||
      data.hidden !== undefined ||
      data.nextButton !== undefined,
    { message: "Provide at least one lesson field to update." },
  );

export const reorderLessonsBodySchema = z.object({
  lessonIds: z.array(z.string().min(1, "Invalid lesson ID."), {
    error: "lessonIds must be an array of lesson IDs.",
  }),
});

export const courseSummarySchema = z.object({
  id: z.string().uuid(),
  title: z.string().max(COURSE_TITLE_MAX_LENGTH),
  themeColor: z.string().regex(HEX_COLOR_REGEX),
  lessonCount: z.number().int().nonnegative(),
  updatedAt: z.string(),
  lastOpenedAt: z.string().nullable(),
});

export const listCoursesResponseSchema = z.object({
  courses: z.array(courseSummarySchema),
});

export const lessonSummarySchema = z.object({
  id: z.string().uuid(),
  title: z.string().max(COURSE_TITLE_MAX_LENGTH),
  type: lessonTypeSchema,
  orderNo: z.number().int().positive(),
  authorNotes: z.string().nullable(),
  hidden: z.boolean(),
  nextButton: lessonNextButtonSchema,
});

export const createCourseResponseSchema = z.object({
  course: z.object({
    id: z.string().uuid(),
    title: z.string().max(COURSE_TITLE_MAX_LENGTH),
    themeColor: z.string().regex(HEX_COLOR_REGEX),
    lessonCount: z.number().int().nonnegative(),
  }),
  firstLessonId: z.string().uuid().nullable(),
});

export const courseDetailResponseSchema = z.object({
  course: courseSummarySchema,
  lessons: z.array(lessonSummarySchema),
});

export type ListCoursesQuery = z.infer<typeof listCoursesQuerySchema>;
export type CreateCourseBody = z.infer<typeof createCourseBodySchema>;
export type PatchCourseBody = z.infer<typeof patchCourseBodySchema>;
export type CreateLessonBody = z.infer<typeof createLessonBodySchema>;
export type PatchLessonBody = z.infer<typeof patchLessonBodySchema>;
export type ReorderLessonsBody = z.infer<typeof reorderLessonsBodySchema>;
export type CourseSummary = z.infer<typeof courseSummarySchema>;
export type LessonSummary = z.infer<typeof lessonSummarySchema>;
export type LessonNextButton = z.infer<typeof lessonNextButtonSchema>;
export type CreateCourseResponse = z.infer<typeof createCourseResponseSchema>;
export type CourseDetailResponse = z.infer<typeof courseDetailResponseSchema>;
