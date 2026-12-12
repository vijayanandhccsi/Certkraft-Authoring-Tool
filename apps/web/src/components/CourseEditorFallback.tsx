import { AlertCircle, ArrowLeft, Loader2 } from "lucide-react";

interface CourseEditorFallbackProps {
  isLoading: boolean;
  notFound: boolean;
  loadError: string | null;
  onBackHome: () => void;
}

export function CourseEditorFallback({
  isLoading,
  notFound,
  loadError,
  onBackHome,
}: CourseEditorFallbackProps) {
  if (isLoading) {
    return (
      <main
        role="status"
        className="min-h-screen bg-bg text-ink-muted font-sans flex items-center justify-center p-6 gap-2"
      >
        <Loader2 size={16} strokeWidth={1.75} className="animate-spin" aria-hidden="true" />
        <span className="text-body">Loading course editor...</span>
      </main>
    );
  }

  if (notFound) {
    return (
      <main className="min-h-screen bg-bg text-ink font-sans flex items-center justify-center p-6">
        <section className="max-w-auth bg-surface border border-border rounded-card shadow-card p-8 flex flex-col gap-4">
          <h1 className="text-h2 font-semibold text-ink">Course not found</h1>
          <p className="text-body text-ink-muted">
            This course does not exist or you do not have access to it.
          </p>
          <a
            href="/"
            onClick={(event) => {
              event.preventDefault();
              onBackHome();
            }}
            className="w-fit h-control px-4 rounded-control bg-primary hover:bg-primary-hover text-sidebar-ink text-small font-medium inline-flex items-center gap-2"
          >
            <ArrowLeft size={16} strokeWidth={1.75} aria-hidden="true" />
            <span>Back to Home</span>
          </a>
        </section>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-bg text-ink font-sans flex items-center justify-center p-6">
      <section
        role="alert"
        className="max-w-auth bg-surface border border-border rounded-card shadow-card p-8 flex flex-col gap-4"
      >
        <div className="flex items-center gap-2 text-danger">
          <AlertCircle size={18} strokeWidth={1.75} aria-hidden="true" />
          <h1 className="text-h3 font-semibold">{loadError ?? "Could not load course."}</h1>
        </div>
        <a
          href="/"
          onClick={(event) => {
            event.preventDefault();
            onBackHome();
          }}
          className="w-fit h-control px-4 rounded-control border border-border bg-surface hover:bg-bg text-small font-medium text-ink inline-flex items-center gap-2"
        >
          <ArrowLeft size={16} strokeWidth={1.75} aria-hidden="true" />
          <span>Back to Home</span>
        </a>
      </section>
    </main>
  );
}
