import { Fragment, useRef, useState, type KeyboardEvent } from "react";
import {
  ArrowLeft,
  BookOpenCheck,
  ChevronDown,
  History,
  Image as ImageIcon,
  Loader2,
  Monitor,
  MousePointerClick,
  Play,
  Plus,
  Settings2,
  Shapes,
  Share2,
  Smartphone,
  Tablet,
  Type,
  Upload,
} from "lucide-react";
import { BLOCK_CATALOG, type BlockCategory, type BlockType } from "@certkraft/blocks";
import { SHAPE_VARIANTS, type ShapeVariant, type SlideObjectType } from "@certkraft/slides";
import { BlockIcon } from "./BlockIcon";
import type { StartWithOption } from "../lib/course-format";

export type PreviewDeviceWidth = "mobile" | "tablet" | "desktop";

const INSERT_CATEGORIES: ReadonlyArray<BlockCategory> = [
  "Text",
  "Callouts",
  "Code",
  "Layout",
  "Media",
  "Interactive",
];

export type SaveStatus = "saved" | "saving" | "error";

const RIBBON_TABS = [
  "File",
  "Home",
  "Insert",
  "Design",
  "Preview",
  "Review",
  "View",
  "Help",
] as const;

type RibbonTab = (typeof RIBBON_TABS)[number];

interface EditorRibbonProps {
  courseTitle: string;
  lessonType?: "content" | "slides" | null;
  saveStatus: SaveStatus;
  canInsertBlocks: boolean;
  canPreviewLesson: boolean;
  canPreviewCourse: boolean;
  previewDevice: PreviewDeviceWidth;
  onRetrySave: () => void;
  onBackToHome: () => void;
  onOpenNewCourse: (startWith: StartWithOption) => void;
  onOpenCourseDetails: () => void;
  onInsertBlock: (type: BlockType) => void;
  onInsertSlideObject?: (type: SlideObjectType, options?: { shape?: ShapeVariant }) => void;
  onPreviewLesson: () => void;
  onPreviewCourse: () => void;
  onPreviewDeviceChange: (device: PreviewDeviceWidth) => void;
}

const SHAPE_LABELS: Record<ShapeVariant, string> = {
  rectangle: "Rectangle",
  "rounded-rectangle": "Rounded rectangle",
  ellipse: "Ellipse",
  line: "Line",
  arrow: "Arrow",
};

export function EditorRibbon({
  courseTitle,
  lessonType = "content",
  saveStatus,
  canInsertBlocks,
  canPreviewLesson,
  canPreviewCourse,
  previewDevice,
  onRetrySave,
  onBackToHome,
  onOpenNewCourse,
  onOpenCourseDetails,
  onInsertBlock,
  onInsertSlideObject,
  onPreviewLesson,
  onPreviewCourse,
  onPreviewDeviceChange,
}: EditorRibbonProps) {
  const [activeTab, setActiveTab] = useState<RibbonTab>("File");
  const [isShapeMenuOpen, setIsShapeMenuOpen] = useState(false);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  function handleTabKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let targetIndex: number | null = null;
    if (event.key === "ArrowRight") {
      targetIndex = (index + 1) % RIBBON_TABS.length;
    } else if (event.key === "ArrowLeft") {
      targetIndex = (index - 1 + RIBBON_TABS.length) % RIBBON_TABS.length;
    } else if (event.key === "Home") {
      targetIndex = 0;
    } else if (event.key === "End") {
      targetIndex = RIBBON_TABS.length - 1;
    }

    if (targetIndex !== null) {
      event.preventDefault();
      const nextTab = RIBBON_TABS[targetIndex];
      if (nextTab) {
        setActiveTab(nextTab);
        tabRefs.current[targetIndex]?.focus();
      }
    }
  }

  return (
    <header className="bg-surface border-b border-border flex flex-col shrink-0">
      <div className="px-4 border-b border-border flex items-center justify-between gap-4">
        <div role="tablist" aria-label="Editor ribbon" className="flex items-center gap-1">
          {RIBBON_TABS.map((tab, index) => {
            const isSelected = activeTab === tab;
            return (
              <button
                key={tab}
                ref={(el) => {
                  tabRefs.current[index] = el;
                }}
                type="button"
                role="tab"
                id={`ribbon-tab-${tab}`}
                aria-selected={isSelected}
                aria-controls={`ribbon-panel-${tab}`}
                tabIndex={isSelected ? 0 : -1}
                onClick={() => {
                  setActiveTab(tab);
                }}
                onKeyDown={(event) => {
                  handleTabKeyDown(event, index);
                }}
                className={`h-control px-3 text-small font-medium border-b-2 cursor-pointer ${
                  isSelected
                    ? "border-primary text-primary"
                    : "border-transparent text-ink-muted hover:text-ink"
                }`}
              >
                {tab}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-4 min-w-0">
          <span className="text-small font-semibold text-ink truncate hidden sm:inline">
            {courseTitle}
          </span>

          <div role="status" className="flex items-center gap-2 text-caption shrink-0">
            {saveStatus === "saving" ? (
              <>
                <Loader2
                  size={14}
                  strokeWidth={1.75}
                  className="animate-spin text-primary"
                  aria-hidden="true"
                />
                <span className="text-ink-muted">Saving…</span>
              </>
            ) : saveStatus === "error" ? (
              <div className="flex items-center gap-1 text-danger">
                <span className="h-2 w-2 rounded-pill bg-danger" aria-hidden="true" />
                <span>Couldn&apos;t save —</span>
                <button
                  type="button"
                  onClick={onRetrySave}
                  className="underline font-medium cursor-pointer"
                >
                  Retry
                </button>
              </div>
            ) : (
              <>
                <span className="h-2 w-2 rounded-pill bg-success" aria-hidden="true" />
                <span className="text-ink-muted">All changes saved</span>
              </>
            )}
          </div>
        </div>
      </div>

      <div
        role="tabpanel"
        id={`ribbon-panel-${activeTab}`}
        aria-labelledby={`ribbon-tab-${activeTab}`}
        className={`px-4 py-2 min-h-control flex items-center gap-4 ${
          activeTab === "Insert" && lessonType === "slides" ? "overflow-visible" : "overflow-x-auto"
        }`}
      >
        {activeTab === "File" ? (
          <div className="flex items-stretch gap-4">
            <div className="flex flex-col items-center gap-1">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    onOpenNewCourse("content");
                  }}
                  className="h-control-sm px-3 rounded-control hover:bg-bg text-small text-ink inline-flex items-center gap-2 cursor-pointer"
                >
                  <Plus size={16} strokeWidth={1.75} aria-hidden="true" />
                  <span>New course</span>
                </button>
                <button
                  type="button"
                  onClick={onBackToHome}
                  className="h-control-sm px-3 rounded-control hover:bg-bg text-small text-ink inline-flex items-center gap-2 cursor-pointer"
                >
                  <ArrowLeft size={16} strokeWidth={1.75} aria-hidden="true" />
                  <span>Back to Home</span>
                </button>
              </div>
              <span className="text-caption text-ink-muted">Course</span>
            </div>

            <div className="w-px bg-border" aria-hidden="true" />

            <div className="flex flex-col items-center gap-1">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  aria-disabled="true"
                  title="Coming soon"
                  onClick={(event) => {
                    event.preventDefault();
                  }}
                  className="h-control-sm px-3 rounded-control text-small text-ink-muted opacity-60 cursor-not-allowed inline-flex items-center gap-2"
                >
                  <Upload size={16} strokeWidth={1.75} aria-hidden="true" />
                  <span>Import storyboard</span>
                </button>
              </div>
              <span className="text-caption text-ink-muted">Import</span>
            </div>

            <div className="w-px bg-border" aria-hidden="true" />

            <div className="flex flex-col items-center gap-1">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  aria-disabled="true"
                  title="Coming soon"
                  onClick={(event) => {
                    event.preventDefault();
                  }}
                  className="h-control-sm px-3 rounded-control text-small text-ink-muted opacity-60 cursor-not-allowed inline-flex items-center gap-2"
                >
                  <Share2 size={16} strokeWidth={1.75} aria-hidden="true" />
                  <span>Publish / export</span>
                </button>
              </div>
              <span className="text-caption text-ink-muted">Share</span>
            </div>

            <div className="w-px bg-border" aria-hidden="true" />

            <div className="flex flex-col items-center gap-1">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={onOpenCourseDetails}
                  className="h-control-sm px-3 rounded-control hover:bg-bg text-small text-ink inline-flex items-center gap-2 cursor-pointer"
                >
                  <Settings2 size={16} strokeWidth={1.75} aria-hidden="true" />
                  <span>Course details</span>
                </button>
                <button
                  type="button"
                  aria-disabled="true"
                  title="Coming soon"
                  onClick={(event) => {
                    event.preventDefault();
                  }}
                  className="h-control-sm px-3 rounded-control text-small text-ink-muted opacity-60 cursor-not-allowed inline-flex items-center gap-2"
                >
                  <History size={16} strokeWidth={1.75} aria-hidden="true" />
                  <span>Version history</span>
                </button>
              </div>
              <span className="text-caption text-ink-muted">Info</span>
            </div>
          </div>
        ) : activeTab === "Insert" ? (
          lessonType === "slides" ? (
            <div className="flex items-stretch gap-4">
              <div className="flex flex-col items-center gap-1">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setIsShapeMenuOpen(false);
                      onInsertSlideObject?.("text");
                    }}
                    className="h-control-sm px-3 rounded-control hover:bg-bg text-small text-ink inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Type
                      size={16}
                      strokeWidth={1.75}
                      className="text-primary"
                      aria-hidden="true"
                    />
                    <span>Text box</span>
                  </button>

                  <div className="relative">
                    <button
                      type="button"
                      aria-haspopup="menu"
                      aria-expanded={isShapeMenuOpen}
                      onClick={() => {
                        setIsShapeMenuOpen((prev) => !prev);
                      }}
                      className="h-control-sm px-3 rounded-control hover:bg-bg text-small text-ink inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Shapes
                        size={16}
                        strokeWidth={1.75}
                        className="text-primary"
                        aria-hidden="true"
                      />
                      <span>Shape</span>
                      <ChevronDown size={14} strokeWidth={1.75} aria-hidden="true" />
                    </button>

                    {isShapeMenuOpen ? (
                      <div
                        role="menu"
                        aria-label="Choose shape"
                        className="absolute top-full left-0 mt-1 w-48 rounded-card border border-border bg-surface shadow-dialog p-1 flex flex-col gap-0.5 z-40"
                      >
                        {SHAPE_VARIANTS.map((variant) => (
                          <button
                            key={variant}
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setIsShapeMenuOpen(false);
                              onInsertSlideObject?.("shape", { shape: variant });
                            }}
                            className="h-control-sm px-2.5 rounded-control hover:bg-bg text-small text-ink text-left cursor-pointer"
                          >
                            {SHAPE_LABELS[variant]}
                          </button>
                        ))}
                      </div>
                    ) : null}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setIsShapeMenuOpen(false);
                      onInsertSlideObject?.("image");
                    }}
                    className="h-control-sm px-3 rounded-control hover:bg-bg text-small text-ink inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <ImageIcon
                      size={16}
                      strokeWidth={1.75}
                      className="text-primary"
                      aria-hidden="true"
                    />
                    <span>Picture</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setIsShapeMenuOpen(false);
                      onInsertSlideObject?.("button");
                    }}
                    className="h-control-sm px-3 rounded-control hover:bg-bg text-small text-ink inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <MousePointerClick
                      size={16}
                      strokeWidth={1.75}
                      className="text-primary"
                      aria-hidden="true"
                    />
                    <span>Button</span>
                  </button>
                </div>
                <span className="text-caption text-ink-muted">Slide objects</span>
              </div>
            </div>
          ) : (
            <div className="flex items-stretch gap-4">
              {INSERT_CATEGORIES.map((category, categoryIdx) => {
                const items = BLOCK_CATALOG.filter((item) => item.category === category);
                return (
                  <Fragment key={category}>
                    {categoryIdx > 0 ? <div className="w-px bg-border" aria-hidden="true" /> : null}
                    <div className="flex flex-col items-center gap-1">
                      <div className="flex items-center gap-1">
                        {items.map((item) => (
                          <button
                            key={item.type}
                            type="button"
                            disabled={!canInsertBlocks}
                            title={item.description}
                            onClick={() => {
                              onInsertBlock(item.type);
                            }}
                            className="h-control-sm px-2.5 rounded-control hover:bg-bg text-small text-ink inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            <BlockIcon type={item.type} size={15} className="text-primary" />
                            <span>{item.label}</span>
                          </button>
                        ))}
                      </div>
                      <span className="text-caption text-ink-muted">{category}</span>
                    </div>
                  </Fragment>
                );
              })}
            </div>
          )
        ) : activeTab === "Preview" ? (
          <div className="flex items-stretch gap-4">
            <div className="flex flex-col items-center gap-1">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={!canPreviewLesson}
                  onClick={onPreviewLesson}
                  className="h-control-sm px-3 rounded-control hover:bg-bg text-small text-ink inline-flex items-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <Play size={16} strokeWidth={1.75} className="text-primary" aria-hidden="true" />
                  <span>Preview lesson</span>
                </button>
                <button
                  type="button"
                  disabled={!canPreviewCourse}
                  onClick={onPreviewCourse}
                  className="h-control-sm px-3 rounded-control hover:bg-bg text-small text-ink inline-flex items-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <BookOpenCheck
                    size={16}
                    strokeWidth={1.75}
                    className="text-primary"
                    aria-hidden="true"
                  />
                  <span>Preview course</span>
                </button>
              </div>
              <span className="text-caption text-ink-muted">Preview</span>
            </div>

            <div className="w-px bg-border" aria-hidden="true" />

            <div className="flex flex-col items-center gap-1">
              <div
                role="group"
                aria-label="Preview device width"
                className="flex items-center gap-1"
              >
                <button
                  type="button"
                  aria-pressed={previewDevice === "mobile"}
                  onClick={() => {
                    onPreviewDeviceChange("mobile");
                  }}
                  className={`h-control-sm px-2.5 rounded-control text-small inline-flex items-center gap-1.5 cursor-pointer ${
                    previewDevice === "mobile"
                      ? "bg-primary-tint text-primary font-medium"
                      : "text-ink hover:bg-bg"
                  }`}
                >
                  <Smartphone size={15} strokeWidth={1.75} aria-hidden="true" />
                  <span>Mobile 390</span>
                </button>
                <button
                  type="button"
                  aria-pressed={previewDevice === "tablet"}
                  onClick={() => {
                    onPreviewDeviceChange("tablet");
                  }}
                  className={`h-control-sm px-2.5 rounded-control text-small inline-flex items-center gap-1.5 cursor-pointer ${
                    previewDevice === "tablet"
                      ? "bg-primary-tint text-primary font-medium"
                      : "text-ink hover:bg-bg"
                  }`}
                >
                  <Tablet size={15} strokeWidth={1.75} aria-hidden="true" />
                  <span>Tablet 768</span>
                </button>
                <button
                  type="button"
                  aria-pressed={previewDevice === "desktop"}
                  onClick={() => {
                    onPreviewDeviceChange("desktop");
                  }}
                  className={`h-control-sm px-2.5 rounded-control text-small inline-flex items-center gap-1.5 cursor-pointer ${
                    previewDevice === "desktop"
                      ? "bg-primary-tint text-primary font-medium"
                      : "text-ink hover:bg-bg"
                  }`}
                >
                  <Monitor size={15} strokeWidth={1.75} aria-hidden="true" />
                  <span>Desktop 1280</span>
                </button>
              </div>
              <span className="text-caption text-ink-muted">Device width</span>
            </div>
          </div>
        ) : (
          <p className="text-small text-ink-muted">Coming in a later step</p>
        )}
      </div>
    </header>
  );
}
