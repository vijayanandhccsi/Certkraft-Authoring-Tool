import type { CourseTransactionClient, DatabaseClient, LessonSummaryRow } from "../auth/types.js";
import type { LessonSummary } from "../schemas/course.js";

export const LESSON_SELECT = {
  id: true,
  title: true,
  type: true,
  orderNo: true,
  authorNotes: true,
  hidden: true,
  nextButton: true,
} as const;

export function toLessonSummary(lesson: LessonSummaryRow): LessonSummary {
  return {
    id: lesson.id,
    title: lesson.title,
    type: lesson.type,
    orderNo: lesson.orderNo,
    authorNotes: lesson.authorNotes,
    hidden: lesson.hidden,
    nextButton: lesson.nextButton,
  };
}

export async function findOwnedCourse(
  db: DatabaseClient,
  courseId: string | undefined,
  ownerId: string,
) {
  if (!courseId || courseId.length > 36) {
    return null;
  }
  return db.course.findFirst({
    where: {
      id: courseId,
      ownerId,
    },
    include: {
      lessons: {
        orderBy: { orderNo: "asc" },
        select: LESSON_SELECT,
      },
    },
  });
}

export async function renumberLessonsInTx(
  tx: CourseTransactionClient,
  orderedIds: string[],
): Promise<LessonSummaryRow[]> {
  for (let idx = 0; idx < orderedIds.length; idx += 1) {
    const lessonId = orderedIds[idx];
    if (lessonId) {
      await tx.lesson.update({
        where: { id: lessonId },
        data: { orderNo: -(idx + 1) },
      });
    }
  }

  const updated: LessonSummaryRow[] = [];
  for (let idx = 0; idx < orderedIds.length; idx += 1) {
    const lessonId = orderedIds[idx];
    if (lessonId) {
      const row = await tx.lesson.update({
        where: { id: lessonId },
        data: { orderNo: idx + 1 },
        select: LESSON_SELECT,
      });
      updated.push(row);
    }
  }
  return updated;
}
