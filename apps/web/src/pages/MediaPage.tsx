import { MediaLibraryPanel } from "../components/MediaLibraryPanel";

export function MediaPage() {
  return (
    <div className="max-w-content mx-auto p-6 lg:p-10 flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-display font-semibold text-ink">Media library</h1>
        <p className="text-body text-ink-muted">
          Upload and manage images, videos, audio clips, and captions for your courses.
        </p>
      </header>

      <MediaLibraryPanel mode="library" />
    </div>
  );
}
