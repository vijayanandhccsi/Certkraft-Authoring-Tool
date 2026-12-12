import { useCallback, useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { AuthProvider } from "./auth/AuthContext";
import { useAuth } from "./auth/auth-context";
import { AppLayout } from "./components/AppLayout";
import { NewCourseDialog } from "./components/NewCourseDialog";
import type { StartWithOption } from "./lib/course-format";
import { RouterProvider } from "./lib/router";
import { getSafeNextPath, useRouter } from "./lib/router-utils";
import { CourseEditorPage } from "./pages/CourseEditorPage";
import { HomePage } from "./pages/HomePage";
import { LoginPage } from "./pages/LoginPage";
import { MediaPage } from "./pages/MediaPage";

function matchCourseEditorRoute(pathname: string): { courseId: string; lessonId?: string } | null {
  const withLesson = /^\/courses\/([^/]+)\/lessons\/([^/]+)$/.exec(pathname);
  if (withLesson?.[1] && withLesson?.[2]) {
    return {
      courseId: decodeURIComponent(withLesson[1]),
      lessonId: decodeURIComponent(withLesson[2]),
    };
  }
  const courseOnly = /^\/courses\/([^/]+)$/.exec(pathname);
  if (courseOnly?.[1]) {
    return {
      courseId: decodeURIComponent(courseOnly[1]),
    };
  }
  return null;
}

function AppShell() {
  const { status } = useAuth();
  const { pathname, search, navigate } = useRouter();
  const [dialogState, setDialogState] = useState<{
    isOpen: boolean;
    initialStartWith: StartWithOption;
  }>({
    isOpen: false,
    initialStartWith: "content",
  });

  const handleOpenNewCourse = useCallback((startWith: StartWithOption) => {
    setDialogState({
      isOpen: true,
      initialStartWith: startWith,
    });
  }, []);

  const handleCloseNewCourse = useCallback(() => {
    setDialogState((prev) => ({
      ...prev,
      isOpen: false,
    }));
  }, []);

  const handleCourseCreated = useCallback(
    (courseId: string) => {
      setDialogState((prev) => ({
        ...prev,
        isOpen: false,
      }));
      navigate(`/courses/${courseId}`);
    },
    [navigate],
  );

  useEffect(() => {
    if (status === "unauthenticated" && pathname !== "/login") {
      const target = `${pathname}${search}`;
      navigate(`/login?next=${encodeURIComponent(target)}`, { replace: true });
      return;
    }

    if (status === "authenticated" && pathname === "/login") {
      navigate(getSafeNextPath(search), { replace: true });
    }
  }, [status, pathname, search, navigate]);

  if (status === "loading") {
    return (
      <main
        role="status"
        className="min-h-screen bg-bg text-ink-muted font-sans flex items-center justify-center p-6 gap-2"
      >
        <Loader2 size={16} strokeWidth={1.75} className="animate-spin" aria-hidden="true" />
        <span className="text-body">Checking session...</span>
      </main>
    );
  }

  if (status === "unauthenticated") {
    return <LoginPage />;
  }

  const editorMatch = matchCourseEditorRoute(pathname);

  return (
    <>
      {editorMatch ? (
        <CourseEditorPage
          courseId={editorMatch.courseId}
          lessonId={editorMatch.lessonId}
          onOpenNewCourse={handleOpenNewCourse}
        />
      ) : pathname === "/media" ? (
        <AppLayout onOpenNewCourse={handleOpenNewCourse}>
          <MediaPage />
        </AppLayout>
      ) : (
        <AppLayout onOpenNewCourse={handleOpenNewCourse}>
          <HomePage onOpenNewCourse={handleOpenNewCourse} />
        </AppLayout>
      )}

      <NewCourseDialog
        isOpen={dialogState.isOpen}
        initialStartWith={dialogState.initialStartWith}
        onClose={handleCloseNewCourse}
        onCreated={handleCourseCreated}
      />
    </>
  );
}

export function App() {
  return (
    <RouterProvider>
      <AuthProvider>
        <AppShell />
      </AuthProvider>
    </RouterProvider>
  );
}
