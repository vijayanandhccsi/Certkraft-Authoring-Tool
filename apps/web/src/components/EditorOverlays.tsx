import { ALL_BLOCK_DEFINITIONS, type ContentBlock, type MediaKindType } from "@certkraft/blocks";
import type { Slide } from "@certkraft/slides";
import type { CourseLessonSummary, CourseSummary, LessonStoredContent } from "../lib/course-format";
import type { MediaItem } from "../lib/media-api";
import { ConfirmDeleteBlockDialog } from "./ConfirmDeleteBlockDialog";
import { ConfirmDeleteLessonDialog } from "./ConfirmDeleteLessonDialog";
import { ConfirmDeleteSlideDialog } from "./ConfirmDeleteSlideDialog";
import { CourseDetailsDialog } from "./CourseDetailsDialog";
import type { PreviewDeviceWidth } from "./EditorRibbon";
import { MediaPickerDialog } from "./MediaPickerDialog";
import { PreviewOverlay, type PreviewMode } from "./PreviewOverlay";

interface EditorOverlaysProps {
  course: CourseSummary;
  lessons: CourseLessonSummary[];
  selectedLesson: CourseLessonSummary | null;
  initialSlideId?: string | null;
  lessonContents: Record<string, LessonStoredContent>;
  isDetailsOpen: boolean;
  lessonToDelete: CourseLessonSummary | null;
  isDeletingLesson: boolean;
  blockToDelete: ContentBlock | null;
  slideToDelete?: Slide | null;
  mediaPickerKind: MediaKindType | null;
  previewMode: PreviewMode | null;
  previewDevice: PreviewDeviceWidth;
  onCloseDetails: () => void;
  onCourseUpdated: (updated: CourseSummary) => void;
  onCancelDeleteLesson: () => void;
  onConfirmDeleteLesson: (lessonId: string) => void;
  onCancelDeleteBlock: () => void;
  onConfirmDeleteBlock: () => void;
  onCancelDeleteSlide?: () => void;
  onConfirmDeleteSlide?: () => void;
  onSelectMedia: (item: MediaItem) => void;
  onCloseMediaPicker: () => void;
  onPreviewDeviceChange: (device: PreviewDeviceWidth) => void;
  onClosePreview: () => void;
}

export function EditorOverlays({
  course,
  lessons,
  selectedLesson,
  initialSlideId = null,
  lessonContents,
  isDetailsOpen,
  lessonToDelete,
  isDeletingLesson,
  blockToDelete,
  slideToDelete = null,
  mediaPickerKind,
  previewMode,
  previewDevice,
  onCloseDetails,
  onCourseUpdated,
  onCancelDeleteLesson,
  onConfirmDeleteLesson,
  onCancelDeleteBlock,
  onConfirmDeleteBlock,
  onCancelDeleteSlide,
  onConfirmDeleteSlide,
  onSelectMedia,
  onCloseMediaPicker,
  onPreviewDeviceChange,
  onClosePreview,
}: EditorOverlaysProps) {
  return (
    <>
      <CourseDetailsDialog
        isOpen={isDetailsOpen}
        course={course}
        onClose={onCloseDetails}
        onUpdated={onCourseUpdated}
      />

      <ConfirmDeleteLessonDialog
        lesson={lessonToDelete}
        isDeleting={isDeletingLesson}
        onCancel={onCancelDeleteLesson}
        onConfirm={onConfirmDeleteLesson}
      />

      <ConfirmDeleteBlockDialog
        blockLabel={blockToDelete ? ALL_BLOCK_DEFINITIONS[blockToDelete.type].label : null}
        onCancel={onCancelDeleteBlock}
        onConfirm={onConfirmDeleteBlock}
      />

      <ConfirmDeleteSlideDialog
        slide={slideToDelete}
        onCancel={() => {
          onCancelDeleteSlide?.();
        }}
        onConfirm={() => {
          onConfirmDeleteSlide?.();
        }}
      />

      <MediaPickerDialog
        isOpen={mediaPickerKind !== null}
        kind={mediaPickerKind ?? "image"}
        onSelect={onSelectMedia}
        onClose={onCloseMediaPicker}
      />

      {previewMode ? (
        <PreviewOverlay
          isOpen={true}
          mode={previewMode}
          course={course}
          lessons={lessons}
          initialLessonId={selectedLesson?.id ?? null}
          initialSlideId={initialSlideId}
          lessonContents={lessonContents}
          deviceWidth={previewDevice}
          onDeviceWidthChange={onPreviewDeviceChange}
          onClose={onClosePreview}
        />
      ) : null}
    </>
  );
}
