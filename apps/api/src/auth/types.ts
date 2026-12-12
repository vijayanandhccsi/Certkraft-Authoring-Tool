export type UserRole = "admin" | "author";
export type LessonType = "content" | "slides";
export type LessonNextButton = "course_default" | "always" | "after_all_blocks" | "hidden";
export type MediaKind = "image" | "video" | "audio" | "captions";

export interface MediaRecord {
  id: string;
  ownerId: string;
  kind: MediaKind;
  originalName: string;
  storedName: string;
  mimeType: string;
  sizeBytes: number;
  width: number | null;
  height: number | null;
  durationSec: number | null;
  altText: string | null;
  createdAt: Date;
}

export interface LessonMediaScanRow {
  id: string;
  title: string;
  content: unknown;
  course: {
    id: string;
    title: string;
  };
}

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
}

export interface UserRecord extends AuthUser {
  passwordHash: string;
}

export interface SessionWithUserRecord {
  id: string;
  userId: string;
  expiresAt: Date;
  user: UserRecord;
}

export interface CourseRecord {
  id: string;
  ownerId: string;
  title: string;
  themeColor: string;
  createdAt: Date;
  updatedAt: Date;
  lastOpenedAt: Date | null;
  _count: {
    lessons: number;
  };
}

export interface CreatedCourseRow {
  id: string;
  ownerId: string;
  title: string;
  themeColor: string;
  createdAt: Date;
  updatedAt: Date;
  lastOpenedAt: Date | null;
}

export interface LessonSummaryRow {
  id: string;
  title: string;
  type: LessonType;
  orderNo: number;
  authorNotes: string | null;
  hidden: boolean;
  nextButton: LessonNextButton;
}

export interface LessonWithCourseRecord extends LessonSummaryRow {
  courseId: string;
  content?: unknown;
  course: {
    id: string;
    ownerId: string;
  };
}

export interface CourseWithLessonsRecord extends CreatedCourseRow {
  lessons: LessonSummaryRow[];
}

export type JsonPrimitive = string | number | boolean | null;
export type JsonValue = JsonPrimitive | JsonValue[] | { [key: string]: JsonValue | undefined };
export type StoredLessonContent = { title: string; blocks: JsonValue[] } | { slides: JsonValue[] };

export interface CourseTransactionClient {
  course: {
    create(args: {
      data: {
        ownerId: string;
        title: string;
        themeColor: string;
      };
    }): Promise<CreatedCourseRow>;
    update(args: {
      where: { id: string };
      data: {
        title?: string;
        themeColor?: string;
        updatedAt?: Date;
      };
    }): Promise<CreatedCourseRow>;
  };
  lesson: {
    create(args: {
      data: {
        courseId: string;
        title: string;
        type: LessonType;
        orderNo: number;
        content: StoredLessonContent;
      };
      select?: {
        id: true;
        title: true;
        type: true;
        orderNo: true;
        authorNotes: true;
        hidden: true;
        nextButton: true;
      };
    }): Promise<LessonSummaryRow>;
    findMany(args: {
      where: { courseId: string };
      orderBy: { orderNo: "asc" };
      select: {
        id: true;
        title: true;
        type: true;
        orderNo: true;
        authorNotes: true;
        hidden: true;
        nextButton: true;
      };
    }): Promise<LessonSummaryRow[]>;
    update(args: {
      where: { id: string };
      data: {
        title?: string;
        authorNotes?: string | null;
        hidden?: boolean;
        nextButton?: LessonNextButton;
        orderNo?: number;
        content?: StoredLessonContent;
      };
      select?: {
        id: true;
        title: true;
        type: true;
        orderNo: true;
        authorNotes: true;
        hidden: true;
        nextButton: true;
      };
    }): Promise<LessonSummaryRow>;
    delete(args: { where: { id: string } }): Promise<unknown>;
  };
}

export interface DatabaseClient {
  $queryRaw(query: TemplateStringsArray): Promise<unknown>;
  $transaction<T>(fn: (tx: CourseTransactionClient) => Promise<T>): Promise<T>;
  user: {
    findUnique(args: { where: { email: string } }): Promise<UserRecord | null>;
  };
  session: {
    create(args: {
      data: {
        id: string;
        userId: string;
        expiresAt: Date;
      };
    }): Promise<unknown>;
    findUnique(args: {
      where: { id: string };
      include: { user: true };
    }): Promise<SessionWithUserRecord | null>;
    update(args: { where: { id: string }; data: { lastUsedAt: Date } }): Promise<unknown>;
    deleteMany(args: {
      where: { id?: string; expiresAt?: { lt: Date } };
    }): Promise<{ count: number }>;
  };
  course: {
    findMany(args: {
      where: {
        ownerId: string;
        title?: { contains: string };
      };
      include: {
        _count: { select: { lessons: true } };
      };
    }): Promise<CourseRecord[]>;
    findFirst(args: {
      where: {
        id: string;
        ownerId: string;
      };
      include: {
        lessons: {
          orderBy: { orderNo: "asc" };
          select: {
            id: true;
            title: true;
            type: true;
            orderNo: true;
            authorNotes: true;
            hidden: true;
            nextButton: true;
          };
        };
      };
    }): Promise<CourseWithLessonsRecord | null>;
    update(args: {
      where: { id: string };
      data: {
        title?: string;
        themeColor?: string;
        lastOpenedAt?: Date;
        updatedAt?: Date;
      };
    }): Promise<CreatedCourseRow>;
  };
  lesson: {
    findFirst(args: {
      where: { id: string; courseId?: string };
      include: {
        course: {
          select: {
            id: true;
            ownerId: true;
          };
        };
      };
    }): Promise<LessonWithCourseRecord | null>;
    findMany(args: {
      where: {
        course: {
          ownerId: string;
        };
      };
      select: {
        id: true;
        title: true;
        content: true;
        course: {
          select: {
            id: true;
            title: true;
          };
        };
      };
    }): Promise<LessonMediaScanRow[]>;
  };
  media: {
    create(args: {
      data: {
        ownerId: string;
        kind: MediaKind;
        originalName: string;
        storedName: string;
        mimeType: string;
        sizeBytes: number;
        width: number | null;
        height: number | null;
        durationSec: number | null;
        altText: string | null;
      };
    }): Promise<MediaRecord>;
    findMany(args: {
      where: {
        ownerId: string;
        kind?: MediaKind;
        originalName?: { contains: string };
        id?: { in: string[] };
      };
      orderBy?: { createdAt: "desc" };
    }): Promise<MediaRecord[]>;
    findFirst(args: {
      where: {
        id: string;
        ownerId: string;
      };
    }): Promise<MediaRecord | null>;
    update(args: {
      where: { id: string };
      data: {
        altText?: string | null;
        originalName?: string;
      };
    }): Promise<MediaRecord>;
    delete(args: { where: { id: string } }): Promise<unknown>;
  };
}
