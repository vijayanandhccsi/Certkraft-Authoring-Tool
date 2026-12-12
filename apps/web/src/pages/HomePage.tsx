import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  BookOpen,
  FileText,
  FileUp,
  GitBranch,
  LayoutGrid,
  List,
  PackageOpen,
  Plus,
  PlusCircle,
  Search,
  type LucideIcon,
} from "lucide-react";
import {
  formatCourseMeta,
  getCourseInitials,
  getGreeting,
  isCoursesListResponse,
  type CourseSummary,
  type StartWithOption,
} from "../lib/course-format";
import { useRouter } from "../lib/router-utils";

type ViewMode = "grid" | "list";

const VIEW_MODE_STORAGE_KEY = "ck_home_view_mode";

interface HomePageProps {
  onOpenNewCourse: (startWith: StartWithOption) => void;
}

interface StartCardDef {
  id: string;
  title: string;
  description: string;
  icon: LucideIcon;
  startWith?: StartWithOption;
  comingSoon: boolean;
}

const START_CARDS: StartCardDef[] = [
  {
    id: "interactive-scenario",
    title: "Interactive scenario",
    description: "Branching slides with layers, states, and triggers.",
    icon: GitBranch,
    comingSoon: true,
  },
  {
    id: "content-lesson",
    title: "Content lesson",
    description: "Scrolling reading page built with learning blocks.",
    icon: FileText,
    startWith: "content",
    comingSoon: false,
  },
  {
    id: "blank-course",
    title: "Blank course",
    description: "Start fresh and combine slides and reading pages.",
    icon: PlusCircle,
    startWith: "blank",
    comingSoon: false,
  },
  {
    id: "from-document",
    title: "From PowerPoint, Word or PDF",
    description: "Import a storyboard or document into lessons.",
    icon: FileUp,
    comingSoon: true,
  },
  {
    id: "open-package",
    title: "Open a package",
    description: "Open an existing CertKraft course archive.",
    icon: PackageOpen,
    comingSoon: true,
  },
];

function getInitialViewMode(): ViewMode {
  try {
    const saved = window.localStorage.getItem(VIEW_MODE_STORAGE_KEY);
    return saved === "list" ? "list" : "grid";
  } catch {
    return "grid";
  }
}

export function HomePage({ onOpenNewCourse }: HomePageProps) {
  const { navigate } = useRouter();
  const [viewMode, setViewMode] = useState<ViewMode>(getInitialViewMode);
  const [searchInput, setSearchInput] = useState("");
  const [activeQuery, setActiveQuery] = useState("");
  const [courses, setCourses] = useState<CourseSummary[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);
  const isFirstSearchEffect = useRef(true);

  useEffect(() => {
    if (isFirstSearchEffect.current) {
      isFirstSearchEffect.current = false;
      return;
    }
    const timer = window.setTimeout(() => {
      setActiveQuery(searchInput.trim());
    }, 250);
    return () => {
      window.clearTimeout(timer);
    };
  }, [searchInput]);

  useEffect(() => {
    const controller = new AbortController();

    async function loadCourses() {
      setIsLoading(true);
      setErrorMessage(null);

      try {
        const querySuffix = activeQuery ? `?search=${encodeURIComponent(activeQuery)}` : "";
        const response = await fetch(`/api/courses${querySuffix}`, {
          credentials: "include",
          signal: controller.signal,
        });

        if (!response.ok) {
          throw new Error("Could not load your courses. Please try again.");
        }

        const data: unknown = await response.json();
        if (!isCoursesListResponse(data)) {
          throw new Error("Received an unexpected course list from the server.");
        }

        if (!controller.signal.aborted) {
          setCourses(data.courses);
        }
      } catch (error) {
        if (controller.signal.aborted) {
          return;
        }
        setErrorMessage(
          error instanceof Error ? error.message : "Could not load your courses. Please try again.",
        );
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    }

    void loadCourses();
    return () => {
      controller.abort();
    };
  }, [activeQuery, reloadNonce]);

  const handleViewModeChange = useCallback((mode: ViewMode) => {
    setViewMode(mode);
    try {
      window.localStorage.setItem(VIEW_MODE_STORAGE_KEY, mode);
    } catch {
      // Ignore storage failures
    }
  }, []);

  const skeletonItems = ["s1", "s2", "s3", "s4"];

  return (
    <main className="max-w-home mx-auto p-6 lg:p-10 flex flex-col gap-10">
      <header className="flex flex-col gap-1">
        <h1 className="text-display font-semibold text-ink">{getGreeting()}</h1>
        <p className="text-body text-ink-muted">
          Create interactive slide courses and block-based lessons from one place.
        </p>
      </header>

      <section aria-labelledby="start-heading" className="flex flex-col gap-4">
        <h2 id="start-heading" className="text-h2 font-semibold text-ink">
          Start something new
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-4">
          {START_CARDS.map((card) => {
            const Icon = card.icon;
            return (
              <button
                key={card.id}
                type="button"
                aria-disabled={card.comingSoon ? "true" : undefined}
                onClick={(event) => {
                  if (card.comingSoon || !card.startWith) {
                    event.preventDefault();
                    return;
                  }
                  onOpenNewCourse(card.startWith);
                }}
                className={`min-h-start-card-h w-full xl:max-w-start-card-w bg-surface border border-border rounded-card overflow-hidden flex flex-col text-left ${
                  card.comingSoon
                    ? "opacity-80 cursor-not-allowed"
                    : "hover:bg-primary-tint hover:border-primary hover:shadow-card cursor-pointer"
                }`}
              >
                <div className="h-start-illu-h w-full bg-bg flex items-center justify-center relative border-b border-border">
                  <div className="p-3 rounded-card bg-surface border border-border text-primary">
                    <Icon size={32} strokeWidth={1.75} aria-hidden="true" />
                  </div>
                  {card.comingSoon ? (
                    <span className="absolute top-2 right-2 rounded-pill bg-primary-tint text-primary px-2 py-0.5 text-caption font-medium">
                      Coming soon
                    </span>
                  ) : null}
                </div>

                <div className="p-4 flex flex-col gap-1 flex-1">
                  <span className="text-h3 font-semibold text-ink">{card.title}</span>
                  <span className="text-small text-ink-muted">{card.description}</span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      <section aria-labelledby="recent-heading" className="flex flex-col gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-3">
            <h2 id="recent-heading" className="text-h2 font-semibold text-ink">
              Recent
            </h2>
            <span
              aria-label={`${courses.length} courses`}
              className="rounded-pill bg-primary-tint text-primary px-3 py-0.5 text-caption font-semibold"
            >
              {courses.length}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <div className="relative w-full sm:w-search">
              <Search
                size={16}
                strokeWidth={1.75}
                className="text-ink-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                aria-label="Search courses"
                placeholder="Search courses..."
                value={searchInput}
                onChange={(event) => {
                  setSearchInput(event.target.value);
                }}
                className="w-full h-control rounded-control border border-border bg-surface pl-9 pr-3 text-body text-ink placeholder:text-ink-muted"
              />
            </div>

            <div
              role="group"
              aria-label="View mode"
              className="inline-flex rounded-control border border-border bg-surface overflow-hidden shrink-0"
            >
              <button
                type="button"
                aria-label="Grid view"
                aria-pressed={viewMode === "grid"}
                onClick={() => {
                  handleViewModeChange("grid");
                }}
                className={`h-control px-3 inline-flex items-center justify-center cursor-pointer ${
                  viewMode === "grid"
                    ? "bg-primary-tint text-primary"
                    : "text-ink-muted hover:text-ink"
                }`}
              >
                <LayoutGrid size={16} strokeWidth={1.75} aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label="List view"
                aria-pressed={viewMode === "list"}
                onClick={() => {
                  handleViewModeChange("list");
                }}
                className={`h-control px-3 inline-flex items-center justify-center border-l border-border cursor-pointer ${
                  viewMode === "list"
                    ? "bg-primary-tint text-primary"
                    : "text-ink-muted hover:text-ink"
                }`}
              >
                <List size={16} strokeWidth={1.75} aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>

        {isLoading ? (
          <div
            role="status"
            aria-label="Loading courses"
            className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5"
          >
            {skeletonItems.map((key) => (
              <div
                key={key}
                className="w-full sm:w-course-card-w bg-surface border border-border rounded-card overflow-hidden animate-pulse"
              >
                <div className="h-course-band-h bg-canvas-bg" />
                <div className="p-4 flex flex-col gap-2">
                  <div className="h-4 w-3/4 rounded-control bg-bg" />
                  <div className="h-3 w-1/2 rounded-control bg-bg" />
                </div>
              </div>
            ))}
          </div>
        ) : errorMessage ? (
          <div
            role="alert"
            className="bg-danger-tint border border-danger rounded-card p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
          >
            <div className="flex items-center gap-3 text-danger">
              <AlertCircle size={20} strokeWidth={1.75} className="shrink-0" aria-hidden="true" />
              <span className="text-body font-medium">{errorMessage}</span>
            </div>
            <button
              type="button"
              onClick={() => {
                setReloadNonce((n) => n + 1);
              }}
              className="h-control px-4 rounded-control bg-surface border border-border text-small font-medium text-ink hover:bg-bg cursor-pointer shrink-0"
            >
              Try again
            </button>
          </div>
        ) : courses.length === 0 ? (
          activeQuery ? (
            <div className="bg-surface border border-border rounded-card p-10 flex flex-col items-center justify-center text-center gap-3">
              <Search size={32} strokeWidth={1.75} className="text-ink-muted" aria-hidden="true" />
              <p className="text-body text-ink-muted">
                No course matches &ldquo;{activeQuery}&rdquo;.
              </p>
            </div>
          ) : (
            <div className="bg-surface border border-border rounded-card p-10 flex flex-col items-center justify-center text-center gap-4">
              <BookOpen
                size={32}
                strokeWidth={1.75}
                className="text-ink-muted"
                aria-hidden="true"
              />
              <p className="text-body text-ink-muted">No courses yet. Start one above.</p>
              <button
                type="button"
                onClick={() => {
                  onOpenNewCourse("content");
                }}
                className="h-control px-4 rounded-control bg-primary hover:bg-primary-hover text-sidebar-ink text-small font-medium inline-flex items-center gap-2 cursor-pointer"
              >
                <Plus size={16} strokeWidth={1.75} aria-hidden="true" />
                <span>New course</span>
              </button>
            </div>
          )
        ) : viewMode === "grid" ? (
          <div className="flex flex-wrap gap-5">
            {courses.map((course) => (
              <a
                key={course.id}
                href={`/courses/${course.id}`}
                onClick={(event) => {
                  event.preventDefault();
                  navigate(`/courses/${course.id}`);
                }}
                className="w-full sm:w-course-card-w bg-surface border border-border rounded-card overflow-hidden hover:border-primary hover:shadow-card flex flex-col"
              >
                <div
                  className="h-course-band-h flex items-center justify-center"
                  style={{ backgroundColor: course.themeColor }}
                >
                  <span className="text-display font-semibold text-sidebar-ink">
                    {getCourseInitials(course.title)}
                  </span>
                </div>
                <div className="p-4 flex flex-col gap-1">
                  <h3 className="text-h3 font-semibold text-ink truncate">{course.title}</h3>
                  <p className="text-caption text-ink-muted">
                    {formatCourseMeta(course.lessonCount, course.updatedAt, course.lastOpenedAt)}
                  </p>
                </div>
              </a>
            ))}
          </div>
        ) : (
          <div className="bg-surface border border-border rounded-card divide-y divide-border overflow-hidden">
            {courses.map((course) => (
              <a
                key={course.id}
                href={`/courses/${course.id}`}
                onClick={(event) => {
                  event.preventDefault();
                  navigate(`/courses/${course.id}`);
                }}
                className="flex items-center gap-4 px-4 py-3 hover:bg-primary-tint"
              >
                <div
                  className="h-course-thumb w-course-thumb rounded-control shrink-0 flex items-center justify-center text-small font-semibold text-sidebar-ink"
                  style={{ backgroundColor: course.themeColor }}
                >
                  {getCourseInitials(course.title)}
                </div>
                <span className="text-h3 font-semibold text-ink truncate flex-1">
                  {course.title}
                </span>
                <span className="text-caption text-ink-muted shrink-0">
                  {formatCourseMeta(course.lessonCount, course.updatedAt, course.lastOpenedAt)}
                </span>
              </a>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
