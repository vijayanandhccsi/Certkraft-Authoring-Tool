import { useState } from "react";
import { BookOpen, Plus } from "lucide-react";
import { ContentLessonView } from "../components/ContentLessonView";
import { CourseEditorFallback } from "../components/CourseEditorFallback";
import { CourseOutlinePanel } from "../components/CourseOutlinePanel";
import { EditorOverlays } from "../components/EditorOverlays";
import { EditorRibbon, type PreviewDeviceWidth } from "../components/EditorRibbon";
import { EditorStatusBar } from "../components/EditorStatusBar";
import { LessonPropertiesPanel } from "../components/LessonPropertiesPanel";
import type { PreviewMode } from "../components/PreviewOverlay";
import { SlideCanvasStage } from "../components/SlideCanvasStage";
import { SlidePropertiesPanel } from "../components/SlidePropertiesPanel";
import { useAutosave } from "../hooks/useAutosave";
import { useCourse } from "../hooks/useCourse";
import { useLessonContent } from "../hooks/useLessonContent";
import { useSlideLesson } from "../hooks/useSlideLesson";
import type { CourseLessonSummary, StartWithOption } from "../lib/course-format";
import { useRouter } from "../lib/router-utils";

interface CourseEditorPageProps {
  courseId: string;
  lessonId?: string;
  onOpenNewCourse: (startWith: StartWithOption) => void;
}

export function CourseEditorPage({ courseId, lessonId, onOpenNewCourse }: CourseEditorPageProps) {
  const { navigate } = useRouter();
  const [isNotesOpen, setIsNotesOpen] = useState(false);
  const [isDetailsOpen, setIsDetailsOpen] = useState(false);
  const [lessonToDelete, setLessonToDelete] = useState<CourseLessonSummary | null>(null);
  const [previewMode, setPreviewMode] = useState<PreviewMode | null>(null);
  const [previewDevice, setPreviewDevice] = useState<PreviewDeviceWidth>("desktop");

  const autosave = useAutosave();
  const isModalOpen = isDetailsOpen || lessonToDelete !== null || previewMode !== null;

  const courseState = useCourse({
    courseId,
    lessonId,
    navigate,
    setSaveStatus: autosave.setSaveStatus,
    showToast: autosave.showToast,
    clearScheduled: autosave.clearScheduled,
    scheduleDebounced: autosave.scheduleDebounced,
    setPendingRetry: autosave.setPendingRetry,
  });

  const contentState = useLessonContent({
    courseId,
    hasCourse: courseState.course !== null,
    selectedLesson: courseState.selectedLesson,
    isModalOpen,
    setSaveStatus: autosave.setSaveStatus,
    showToast: autosave.showToast,
    clearScheduled: autosave.clearScheduled,
    scheduleDebounced: autosave.scheduleDebounced,
    setPendingRetry: autosave.setPendingRetry,
  });

  const slideState = useSlideLesson({
    courseId,
    hasCourse: courseState.course !== null,
    selectedLesson: courseState.selectedLesson,
    isModalOpen,
    setSaveStatus: autosave.setSaveStatus,
    showToast: autosave.showToast,
    clearScheduled: autosave.clearScheduled,
    scheduleDebounced: autosave.scheduleDebounced,
    setPendingRetry: autosave.setPendingRetry,
  });

  if (
    courseState.isLoading ||
    courseState.notFound ||
    courseState.loadError ||
    !courseState.course
  ) {
    return (
      <CourseEditorFallback
        isLoading={courseState.isLoading}
        notFound={courseState.notFound}
        loadError={courseState.loadError}
        onBackHome={() => {
          navigate("/");
        }}
      />
    );
  }

  const { course, lessons, selectedLesson } = courseState;
  const isSlidesLesson = selectedLesson?.type === "slides";
  const activeMediaPicker = contentState.mediaPickerRequest ?? slideState.mediaPickerRequest;

  return (
    <div className="h-screen bg-bg text-ink font-sans flex flex-col overflow-hidden">
      <EditorRibbon
        courseTitle={course.title}
        lessonType={selectedLesson?.type ?? null}
        saveStatus={autosave.saveStatus}
        canInsertBlocks={selectedLesson?.type === "content"}
        canPreviewLesson={selectedLesson !== null}
        canPreviewCourse={lessons.length > 0}
        previewDevice={previewDevice}
        onRetrySave={autosave.retrySave}
        onBackToHome={() => {
          navigate("/");
        }}
        onOpenNewCourse={onOpenNewCourse}
        onOpenCourseDetails={() => {
          setIsDetailsOpen(true);
        }}
        onInsertBlock={(type) => {
          contentState.handleInsertBlock(type);
        }}
        onInsertSlideObject={slideState.handleInsertObject}
        onPreviewLesson={() => {
          setPreviewMode("lesson");
        }}
        onPreviewCourse={() => {
          setPreviewMode("course");
        }}
        onPreviewDeviceChange={setPreviewDevice}
      />

      <div className="flex-1 min-h-0 flex">
        <CourseOutlinePanel
          lessons={lessons}
          selectedLessonId={selectedLesson?.id ?? null}
          isAddingLesson={courseState.isAddingLesson}
          slidesForSelectedLesson={isSlidesLesson ? slideState.activeSlides : []}
          selectedSlideId={slideState.activeSlide.id}
          onSelectLesson={(targetId) => {
            contentState.resetLessonSelection();
            slideState.resetSlideSelection();
            navigate(`/courses/${course.id}/lessons/${targetId}`);
          }}
          onAddContentLesson={() => {
            void courseState.addContentLesson(contentState.initEmptyLessonContent);
          }}
          onAddInteractiveLesson={() => {
            void courseState.addInteractiveLesson(slideState.initEmptySlidesLesson);
          }}
          onRenameLesson={(targetId, newTitle) => {
            courseState.updateLessonOptimistic(targetId, { title: newTitle }, false);
          }}
          onMoveLesson={(targetId, direction) => {
            void courseState.moveLesson(targetId, direction);
          }}
          onRequestDeleteLesson={(target) => {
            setLessonToDelete(target);
          }}
          onSelectSlide={slideState.selectSlide}
          onAddSlide={slideState.addSlide}
          onRenameSlide={slideState.renameSlide}
          onDuplicateSlide={slideState.duplicateSlideById}
          onMoveSlide={slideState.moveSlide}
          onRequestDeleteSlide={(target) => {
            slideState.setSlideToDelete(target);
          }}
        />

        {!selectedLesson ? (
          <main className="flex-1 min-w-0 bg-canvas-bg overflow-y-auto p-6 lg:p-10">
            <section className="max-w-auth mx-auto bg-surface border border-border rounded-card shadow-card p-10 flex flex-col items-center text-center gap-4">
              <BookOpen
                size={32}
                strokeWidth={1.75}
                className="text-ink-muted"
                aria-hidden="true"
              />
              <h1 className="text-h2 font-semibold text-ink">This course has no lessons yet</h1>
              <button
                type="button"
                disabled={courseState.isAddingLesson}
                onClick={() => {
                  void courseState.addContentLesson(contentState.initEmptyLessonContent);
                }}
                className="h-control px-4 rounded-control bg-primary hover:bg-primary-hover text-sidebar-ink text-body font-medium inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
              >
                <Plus size={16} strokeWidth={1.75} aria-hidden="true" />
                <span>Add content lesson</span>
              </button>
            </section>
          </main>
        ) : isSlidesLesson ? (
          <main className="flex-1 min-w-0 bg-canvas-bg flex flex-col overflow-hidden">
            <SlideCanvasStage
              lessonContent={slideState.activeContent}
              slide={slideState.activeSlide}
              selectedObjectIds={slideState.selectedObjectIds}
              editingTextObjectId={slideState.editingTextObjectId}
              zoomMode={slideState.zoomMode}
              canPaste={slideState.clipboardObjects.length > 0}
              onSelectObjects={slideState.selectObjects}
              onSetEditingTextObjectId={slideState.setEditingTextObjectId}
              onUpdateObject={slideState.updateObject}
              onPreviewSlidesLocal={slideState.previewSlidesLocal}
              onCommitDraggedSlides={slideState.commitDraggedSlides}
              onNudgeSelected={slideState.nudgeSelectedObjects}
              onCopy={slideState.copySelectedObjects}
              onCut={slideState.cutSelectedObjects}
              onPaste={slideState.pasteObjects}
              onDuplicate={slideState.duplicateSelectedObjects}
              onDelete={slideState.deleteSelectedObjects}
              onZOrder={slideState.reorderObjectZ}
              onToggleLock={slideState.toggleObjectLock}
              onToggleHidden={slideState.toggleObjectHidden}
            />
          </main>
        ) : (
          <main className="flex-1 min-w-0 bg-canvas-bg overflow-y-auto p-6 lg:p-10">
            <ContentLessonView
              lesson={selectedLesson}
              isNotesOpen={isNotesOpen}
              blocks={contentState.activeBlocks}
              selectedBlockId={contentState.selectedBlockId}
              pickerTargetIndex={contentState.pickerTargetIndex}
              onToggleNotes={() => {
                setIsNotesOpen((prev) => !prev);
              }}
              onChangeAuthorNotes={(notes) => {
                courseState.updateLessonOptimistic(selectedLesson.id, { authorNotes: notes }, true);
              }}
              onSelectBlock={(targetBlockId) => {
                contentState.setSelectedBlockId(targetBlockId);
                contentState.setInspectorTab("block");
              }}
              onUpdateBlock={contentState.handleUpdateBlock}
              onMoveBlock={contentState.handleMoveBlock}
              onDuplicateBlock={contentState.handleDuplicateBlock}
              onRequestDeleteBlock={(targetBlockId) => {
                contentState.setBlockIdToDelete(targetBlockId);
              }}
              onOpenPicker={(insertIndex) => {
                contentState.setPickerTargetIndex(insertIndex);
              }}
              onClosePicker={() => {
                contentState.setPickerTargetIndex(null);
              }}
              onPickBlockType={(type, insertIndex) => {
                contentState.handleInsertBlock(type, insertIndex);
              }}
            />
          </main>
        )}

        {isSlidesLesson ? (
          <SlidePropertiesPanel
            slide={slideState.activeSlide}
            activeTab={slideState.inspectorTab}
            selectedObject={slideState.primarySelectedObject}
            selectedObjectIds={slideState.selectedObjectIds}
            onTabChange={slideState.setInspectorTab}
            onRenameSlide={slideState.renameSlide}
            onUpdateBackground={slideState.updateSlideBackground}
            onApplyBackgroundToAll={slideState.applyBackgroundToAllSlides}
            onUpdateNotes={slideState.updateSlideNotes}
            onSelectObject={(objectId) => {
              slideState.selectObjects([objectId], true);
            }}
            onUpdateObject={slideState.updateObject}
            onToggleLock={slideState.toggleObjectLock}
            onToggleHidden={slideState.toggleObjectHidden}
            onPickMedia={(request) => {
              slideState.setMediaPickerRequest({
                kind: request.kind,
                onPicked: (item) => {
                  request.onPicked({
                    id: item.id,
                    altText: item.altText,
                    originalName: item.originalName,
                  });
                  slideState.setMediaPickerRequest(null);
                },
              });
            }}
          />
        ) : (
          <LessonPropertiesPanel
            lesson={selectedLesson}
            activeTab={contentState.inspectorTab}
            selectedBlock={contentState.selectedBlock}
            onTabChange={contentState.setInspectorTab}
            onTitleChange={(targetId, newTitle) => {
              courseState.updateLessonOptimistic(targetId, { title: newTitle }, true);
            }}
            onRestoreSavedTitle={courseState.restoreSavedLessonTitle}
            onHiddenChange={(targetId, hidden) => {
              courseState.updateLessonOptimistic(targetId, { hidden }, false);
            }}
            onNextButtonChange={(targetId, nextButton) => {
              courseState.updateLessonOptimistic(targetId, { nextButton }, false);
            }}
            onBlockChange={contentState.handleUpdateBlock}
            onPickMedia={(request) => {
              contentState.setMediaPickerRequest({
                kind: request.kind,
                onPicked: (item) => {
                  request.onPicked({ id: item.id, altText: item.altText });
                  contentState.setMediaPickerRequest(null);
                },
              });
            }}
          />
        )}
      </div>

      <EditorStatusBar
        selectedLesson={selectedLesson}
        totalLessons={lessons.length}
        blockCount={contentState.activeBlocks.length}
        slideIndex={slideState.activeSlideIndex}
        slideCount={slideState.activeSlides.length}
        slideObjectCount={slideState.activeSlide.objects.length}
        zoomMode={slideState.zoomMode}
        onZoomChange={slideState.setZoomMode}
        saveStatus={autosave.saveStatus}
        errorToast={autosave.errorToast}
        onRetrySave={autosave.retrySave}
      />

      <EditorOverlays
        course={course}
        lessons={lessons}
        selectedLesson={selectedLesson}
        initialSlideId={isSlidesLesson ? slideState.activeSlide.id : null}
        lessonContents={{ ...contentState.lessonContents, ...slideState.slideLessons }}
        isDetailsOpen={isDetailsOpen}
        lessonToDelete={lessonToDelete}
        isDeletingLesson={courseState.isDeletingLesson}
        blockToDelete={contentState.blockToDelete}
        slideToDelete={slideState.slideToDelete}
        mediaPickerKind={activeMediaPicker?.kind ?? null}
        previewMode={previewMode}
        previewDevice={previewDevice}
        onCloseDetails={() => {
          setIsDetailsOpen(false);
        }}
        onCourseUpdated={(updated) => {
          courseState.setCourse(updated);
        }}
        onCancelDeleteLesson={() => {
          setLessonToDelete(null);
        }}
        onConfirmDeleteLesson={(targetId) => {
          void courseState.deleteLesson(targetId).then((deleted) => {
            if (deleted) {
              setLessonToDelete(null);
            }
          });
        }}
        onCancelDeleteBlock={() => {
          contentState.setBlockIdToDelete(null);
        }}
        onConfirmDeleteBlock={contentState.handleConfirmDeleteBlock}
        onCancelDeleteSlide={() => {
          slideState.setSlideToDelete(null);
        }}
        onConfirmDeleteSlide={slideState.confirmDeleteSlide}
        onSelectMedia={(item) => {
          activeMediaPicker?.onPicked(item);
        }}
        onCloseMediaPicker={() => {
          contentState.setMediaPickerRequest(null);
          slideState.setMediaPickerRequest(null);
        }}
        onPreviewDeviceChange={setPreviewDevice}
        onClosePreview={() => {
          setPreviewMode(null);
        }}
      />
    </div>
  );
}
