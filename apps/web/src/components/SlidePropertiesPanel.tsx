import { useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Layers,
  Link2,
  Lock,
  MousePointerClick,
  PaintBucket,
  Pencil,
  Shapes,
  SlidersHorizontal,
  Sparkles,
  Type,
  Unlock,
  Zap,
} from "lucide-react";
import {
  renderSlideObjectEditorForm,
  type Slide,
  type SlideBackground,
  type SlideMediaPickRequest,
  type SlideObject,
  type SlideObjectType,
} from "@certkraft/slides";
import type { SlideInspectorTab } from "../hooks/useSlideLesson";

interface SlidePropertiesPanelProps {
  slide: Slide;
  activeTab: SlideInspectorTab;
  selectedObject: SlideObject | null;
  selectedObjectIds: string[];
  onTabChange: (tab: SlideInspectorTab) => void;
  onRenameSlide: (slideId: string, title: string) => void;
  onUpdateBackground: (bg: SlideBackground) => void;
  onApplyBackgroundToAll: (bg: SlideBackground) => void;
  onUpdateNotes: (notes: string) => void;
  onSelectObject: (objectId: string) => void;
  onUpdateObject: (updated: SlideObject) => void;
  onToggleLock: (objectId: string) => void;
  onToggleHidden: (objectId: string) => void;
  onPickMedia: (request: SlideMediaPickRequest) => void;
}

function SlideObjectTypeIcon({ type }: { type: SlideObjectType }) {
  switch (type) {
    case "text":
      return (
        <Type size={15} strokeWidth={1.75} className="text-primary shrink-0" aria-hidden="true" />
      );
    case "shape":
      return (
        <Shapes size={15} strokeWidth={1.75} className="text-primary shrink-0" aria-hidden="true" />
      );
    case "image":
      return (
        <ImageIcon
          size={15}
          strokeWidth={1.75}
          className="text-primary shrink-0"
          aria-hidden="true"
        />
      );
    case "button":
      return (
        <MousePointerClick
          size={15}
          strokeWidth={1.75}
          className="text-primary shrink-0"
          aria-hidden="true"
        />
      );
  }
}

export function SlidePropertiesPanel({
  slide,
  activeTab,
  selectedObject,
  selectedObjectIds,
  onTabChange,
  onRenameSlide,
  onUpdateBackground,
  onApplyBackgroundToAll,
  onUpdateNotes,
  onSelectObject,
  onUpdateObject,
  onToggleLock,
  onToggleHidden,
  onPickMedia,
}: SlidePropertiesPanelProps) {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [lockAspectRatio, setLockAspectRatio] = useState(false);
  const [renamingObjId, setRenamingObjId] = useState<string | null>(null);
  const [renameObjValue, setRenameObjValue] = useState("");

  if (isCollapsed) {
    return (
      <aside
        aria-label="Slide properties"
        className="bg-surface border-l border-border p-2 flex flex-col items-center shrink-0"
      >
        <button
          type="button"
          aria-label="Expand properties panel"
          aria-expanded="false"
          onClick={() => {
            setIsCollapsed(false);
          }}
          className="h-control-sm w-control-sm rounded-control border border-border bg-surface hover:bg-bg text-ink inline-flex items-center justify-center cursor-pointer"
        >
          <ChevronLeft size={16} strokeWidth={1.75} aria-hidden="true" />
        </button>
      </aside>
    );
  }

  const tabs: Array<{
    id: SlideInspectorTab;
    label: string;
    icon: typeof PaintBucket;
    visible: boolean;
  }> = [
    { id: "background", label: "Background", icon: PaintBucket, visible: true },
    { id: "objects", label: "Objects on the slide", icon: Shapes, visible: true },
    {
      id: "properties",
      label: "Properties",
      icon: SlidersHorizontal,
      visible: selectedObject !== null,
    },
    { id: "animations", label: "Animations & sounds", icon: Sparkles, visible: true },
    { id: "triggers", label: "Triggers", icon: Zap, visible: true },
    { id: "layers", label: "Layers", icon: Layers, visible: true },
  ];

  function commitObjectRename(obj: SlideObject) {
    const trimmed = renameObjValue.trim();
    setRenamingObjId(null);
    if (trimmed && trimmed !== obj.name) {
      onUpdateObject({ ...obj, name: trimmed });
    }
  }

  function handleDimensionChange(axis: "width" | "height", nextVal: number) {
    if (!selectedObject || !Number.isFinite(nextVal) || nextVal < 10) {
      return;
    }
    if (!lockAspectRatio || selectedObject.width <= 0 || selectedObject.height <= 0) {
      onUpdateObject({
        ...selectedObject,
        [axis]: Math.round(nextVal),
      });
      return;
    }
    const ratio = selectedObject.width / selectedObject.height;
    if (axis === "width") {
      onUpdateObject({
        ...selectedObject,
        width: Math.round(nextVal),
        height: Math.max(10, Math.round(nextVal / ratio)),
      });
    } else {
      onUpdateObject({
        ...selectedObject,
        height: Math.round(nextVal),
        width: Math.max(10, Math.round(nextVal * ratio)),
      });
    }
  }

  return (
    <aside
      aria-label="Slide properties"
      className="w-panel bg-surface border-l border-border flex flex-col shrink-0"
    >
      <div className="p-2 border-b border-border flex items-center justify-between gap-2">
        <div
          role="tablist"
          aria-label="Slide inspector tabs"
          className="flex items-center gap-1 overflow-x-auto"
        >
          {tabs
            .filter((t) => t.visible)
            .map((tab) => {
              const Icon = tab.icon;
              const isSelected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-label={tab.label}
                  title={tab.label}
                  aria-selected={isSelected}
                  onClick={() => {
                    onTabChange(tab.id);
                  }}
                  className={`h-control-sm px-2.5 rounded-pill inline-flex items-center gap-1.5 text-caption font-medium shrink-0 cursor-pointer ${
                    isSelected
                      ? "bg-primary-tint text-primary"
                      : "text-ink-muted hover:text-ink hover:bg-bg"
                  }`}
                >
                  <Icon size={16} strokeWidth={1.75} aria-hidden="true" />
                  <span className="hidden xl:inline">{tab.label}</span>
                </button>
              );
            })}
        </div>

        <button
          type="button"
          aria-label="Collapse properties panel"
          aria-expanded="true"
          onClick={() => {
            setIsCollapsed(true);
          }}
          className="h-control-sm w-control-sm rounded-control text-ink-muted hover:text-ink hover:bg-bg inline-flex items-center justify-center cursor-pointer shrink-0"
        >
          <ChevronRight size={16} strokeWidth={1.75} aria-hidden="true" />
        </button>
      </div>

      <div className="px-4 py-2.5 bg-bg border-b border-border flex items-center justify-between gap-2">
        <span className="text-caption font-medium text-ink truncate">
          {activeTab === "properties" && selectedObject
            ? `Editing: ${selectedObject.name} (${selectedObject.type})`
            : `Slide: ${slide.title}`}
        </span>
      </div>

      <div className="flex-1 overflow-y-auto p-4">
        {activeTab === "background" ? (
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-1">
              <label htmlFor={`slide-name-${slide.id}`} className="text-small font-medium text-ink">
                Slide name
              </label>
              <input
                id={`slide-name-${slide.id}`}
                type="text"
                maxLength={120}
                value={slide.title}
                onChange={(event) => {
                  onRenameSlide(slide.id, event.target.value);
                }}
                className="h-control rounded-control border border-border bg-surface px-3 text-body text-ink"
              />
            </div>

            <div className="flex flex-col gap-2">
              <span className="text-small font-medium text-ink">Background</span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  aria-pressed={slide.background.kind === "color"}
                  onClick={() => {
                    onUpdateBackground({
                      kind: "color",
                      value: slide.background.kind === "color" ? slide.background.value : "#FFFFFF",
                    });
                  }}
                  className={`h-control-sm px-3 rounded-control border text-small font-medium cursor-pointer ${
                    slide.background.kind === "color"
                      ? "border-primary bg-primary-tint text-primary"
                      : "border-border bg-surface text-ink hover:bg-bg"
                  }`}
                >
                  Solid colour
                </button>
                <button
                  type="button"
                  aria-pressed={slide.background.kind === "image"}
                  onClick={() => {
                    onPickMedia({
                      kind: "image",
                      onPicked: (picked) => {
                        onUpdateBackground({
                          kind: "image",
                          mediaId: picked.id,
                          fit: "cover",
                        });
                      },
                    });
                  }}
                  className={`h-control-sm px-3 rounded-control border text-small font-medium cursor-pointer ${
                    slide.background.kind === "image"
                      ? "border-primary bg-primary-tint text-primary"
                      : "border-border bg-surface text-ink hover:bg-bg"
                  }`}
                >
                  Picture
                </button>
              </div>
            </div>

            {slide.background.kind === "color" ? (
              <div className="flex flex-col gap-1">
                <label
                  htmlFor={`slide-bg-color-${slide.id}`}
                  className="text-small font-medium text-ink"
                >
                  Background colour
                </label>
                <div className="flex items-center gap-2">
                  <input
                    id={`slide-bg-color-${slide.id}`}
                    type="color"
                    value={slide.background.value}
                    onChange={(event) => {
                      onUpdateBackground({
                        kind: "color",
                        value: event.target.value.toUpperCase(),
                      });
                    }}
                    className="h-control w-16 rounded-control border border-border bg-surface p-1 cursor-pointer"
                  />
                  <span className="text-small font-mono text-ink-muted">
                    {slide.background.value}
                  </span>
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                <label
                  htmlFor={`slide-bg-fit-${slide.id}`}
                  className="text-small font-medium text-ink"
                >
                  Picture fit
                </label>
                <select
                  id={`slide-bg-fit-${slide.id}`}
                  value={slide.background.fit}
                  onChange={(event) => {
                    const fit = event.target.value;
                    if (
                      slide.background.kind === "image" &&
                      (fit === "cover" || fit === "contain")
                    ) {
                      onUpdateBackground({ ...slide.background, fit });
                    }
                  }}
                  className="h-control rounded-control border border-border bg-surface px-3 text-small text-ink"
                >
                  <option value="cover">Cover stage</option>
                  <option value="contain">Contain in stage</option>
                </select>
                <button
                  type="button"
                  onClick={() => {
                    onPickMedia({
                      kind: "image",
                      onPicked: (picked) => {
                        onUpdateBackground({
                          kind: "image",
                          mediaId: picked.id,
                          fit: slide.background.kind === "image" ? slide.background.fit : "cover",
                        });
                      },
                    });
                  }}
                  className="h-control-sm px-3 rounded-control border border-border bg-surface hover:bg-bg text-small text-ink cursor-pointer"
                >
                  Change background picture
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                onApplyBackgroundToAll(slide.background);
              }}
              className="h-control px-3 rounded-control border border-border bg-surface hover:bg-bg text-small font-medium text-ink cursor-pointer"
            >
              Use this background on every slide
            </button>

            <div className="flex flex-col gap-1 pt-2 border-t border-border">
              <label
                htmlFor={`slide-notes-${slide.id}`}
                className="text-small font-medium text-ink"
              >
                Author notes (not published)
              </label>
              <textarea
                id={`slide-notes-${slide.id}`}
                rows={4}
                value={slide.notes}
                onChange={(event) => {
                  onUpdateNotes(event.target.value);
                }}
                placeholder="Write narration cues or reviewer notes for this slide..."
                className="rounded-control border border-border bg-surface p-2.5 text-small text-ink placeholder:text-ink-muted"
              />
            </div>
          </div>
        ) : activeTab === "objects" ? (
          <div className="flex flex-col gap-3">
            {slide.objects.length === 0 ? (
              <p className="text-small text-ink-muted py-4 text-center">
                No objects on this slide yet. Use the Insert tab to add text, shapes, pictures, or
                buttons.
              </p>
            ) : (
              <ul aria-label="Objects on the slide" className="flex flex-col gap-1.5">
                {slide.objects.map((obj) => {
                  const isSelected = selectedObjectIds.includes(obj.id);
                  const isRenaming = renamingObjId === obj.id;
                  return (
                    <li
                      key={obj.id}
                      className={`rounded-control border px-2 py-1.5 flex items-center gap-1.5 ${
                        isSelected
                          ? "border-selection bg-primary-tint"
                          : "border-border bg-surface hover:bg-bg"
                      }`}
                    >
                      {isRenaming ? (
                        <input
                          type="text"
                          aria-label={`Rename ${obj.name}`}
                          autoFocus
                          maxLength={120}
                          value={renameObjValue}
                          onChange={(event) => {
                            setRenameObjValue(event.target.value);
                          }}
                          onBlur={() => {
                            commitObjectRename(obj);
                          }}
                          onKeyDown={(event) => {
                            if (event.key === "Enter") {
                              event.preventDefault();
                              commitObjectRename(obj);
                            } else if (event.key === "Escape") {
                              event.preventDefault();
                              setRenamingObjId(null);
                            }
                          }}
                          className="flex-1 min-w-0 h-control-sm rounded-control border border-accent bg-surface px-2 text-small text-ink"
                        />
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            onSelectObject(obj.id);
                          }}
                          className="flex-1 min-w-0 inline-flex items-center gap-2 text-left text-small text-ink cursor-pointer"
                        >
                          <SlideObjectTypeIcon type={obj.type} />
                          <span className="truncate">{obj.name}</span>
                        </button>
                      )}

                      <button
                        type="button"
                        aria-label={`Rename ${obj.name}`}
                        onClick={() => {
                          setRenamingObjId(obj.id);
                          setRenameObjValue(obj.name);
                        }}
                        className="h-control-sm w-control-sm rounded-control text-ink-muted hover:text-ink inline-flex items-center justify-center cursor-pointer"
                      >
                        <Pencil size={14} strokeWidth={1.75} aria-hidden="true" />
                      </button>

                      <button
                        type="button"
                        aria-label={obj.hidden ? `Show ${obj.name}` : `Hide ${obj.name}`}
                        aria-pressed={obj.hidden}
                        onClick={() => {
                          onToggleHidden(obj.id);
                        }}
                        className="h-control-sm w-control-sm rounded-control text-ink-muted hover:text-ink inline-flex items-center justify-center cursor-pointer"
                      >
                        {obj.hidden ? (
                          <EyeOff size={14} strokeWidth={1.75} aria-hidden="true" />
                        ) : (
                          <Eye size={14} strokeWidth={1.75} aria-hidden="true" />
                        )}
                      </button>

                      <button
                        type="button"
                        aria-label={obj.locked ? `Unlock ${obj.name}` : `Lock ${obj.name}`}
                        aria-pressed={obj.locked}
                        onClick={() => {
                          onToggleLock(obj.id);
                        }}
                        className="h-control-sm w-control-sm rounded-control text-ink-muted hover:text-ink inline-flex items-center justify-center cursor-pointer"
                      >
                        {obj.locked ? (
                          <Lock size={14} strokeWidth={1.75} aria-hidden="true" />
                        ) : (
                          <Unlock size={14} strokeWidth={1.75} aria-hidden="true" />
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        ) : activeTab === "properties" && selectedObject ? (
          <div className="flex flex-col gap-4">
            <div className="grid grid-cols-2 gap-2">
              <div className="flex flex-col gap-1">
                <label
                  htmlFor={`obj-x-${selectedObject.id}`}
                  className="text-caption text-ink-muted"
                >
                  Position X
                </label>
                <input
                  id={`obj-x-${selectedObject.id}`}
                  type="number"
                  value={selectedObject.x}
                  onChange={(event) => {
                    const val = Number(event.target.value);
                    if (Number.isFinite(val)) {
                      onUpdateObject({ ...selectedObject, x: Math.round(val) });
                    }
                  }}
                  className="h-control-sm rounded-control border border-border bg-surface px-2 text-small text-ink"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label
                  htmlFor={`obj-y-${selectedObject.id}`}
                  className="text-caption text-ink-muted"
                >
                  Position Y
                </label>
                <input
                  id={`obj-y-${selectedObject.id}`}
                  type="number"
                  value={selectedObject.y}
                  onChange={(event) => {
                    const val = Number(event.target.value);
                    if (Number.isFinite(val)) {
                      onUpdateObject({ ...selectedObject, y: Math.round(val) });
                    }
                  }}
                  className="h-control-sm rounded-control border border-border bg-surface px-2 text-small text-ink"
                />
              </div>
            </div>

            <div className="flex items-end gap-2">
              <div className="flex-1 flex flex-col gap-1">
                <label
                  htmlFor={`obj-w-${selectedObject.id}`}
                  className="text-caption text-ink-muted"
                >
                  Width
                </label>
                <input
                  id={`obj-w-${selectedObject.id}`}
                  type="number"
                  min={10}
                  value={selectedObject.width}
                  onChange={(event) => {
                    handleDimensionChange("width", Number(event.target.value));
                  }}
                  className="h-control-sm w-full rounded-control border border-border bg-surface px-2 text-small text-ink"
                />
              </div>

              <button
                type="button"
                aria-label="Lock aspect ratio"
                aria-pressed={lockAspectRatio}
                title="Lock aspect ratio"
                onClick={() => {
                  setLockAspectRatio((prev) => !prev);
                }}
                className={`h-control-sm w-control-sm rounded-control border inline-flex items-center justify-center shrink-0 cursor-pointer ${
                  lockAspectRatio
                    ? "border-primary bg-primary-tint text-primary"
                    : "border-border bg-surface text-ink-muted hover:text-ink"
                }`}
              >
                <Link2 size={14} strokeWidth={1.75} aria-hidden="true" />
              </button>

              <div className="flex-1 flex flex-col gap-1">
                <label
                  htmlFor={`obj-h-${selectedObject.id}`}
                  className="text-caption text-ink-muted"
                >
                  Height
                </label>
                <input
                  id={`obj-h-${selectedObject.id}`}
                  type="number"
                  min={10}
                  value={selectedObject.height}
                  onChange={(event) => {
                    handleDimensionChange("height", Number(event.target.value));
                  }}
                  className="h-control-sm w-full rounded-control border border-border bg-surface px-2 text-small text-ink"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="flex flex-col gap-1">
                <label
                  htmlFor={`obj-rot-${selectedObject.id}`}
                  className="text-caption text-ink-muted"
                >
                  Rotation (°)
                </label>
                <input
                  id={`obj-rot-${selectedObject.id}`}
                  type="number"
                  min={-360}
                  max={360}
                  value={selectedObject.rotation}
                  onChange={(event) => {
                    const val = Number(event.target.value);
                    if (Number.isFinite(val)) {
                      onUpdateObject({
                        ...selectedObject,
                        rotation: Math.max(-360, Math.min(360, Math.round(val))),
                      });
                    }
                  }}
                  className="h-control-sm rounded-control border border-border bg-surface px-2 text-small text-ink"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label
                  htmlFor={`obj-op-${selectedObject.id}`}
                  className="text-caption text-ink-muted"
                >
                  Opacity (0–1)
                </label>
                <input
                  id={`obj-op-${selectedObject.id}`}
                  type="number"
                  min={0}
                  max={1}
                  step={0.1}
                  value={selectedObject.opacity}
                  onChange={(event) => {
                    const val = Number(event.target.value);
                    if (Number.isFinite(val)) {
                      onUpdateObject({
                        ...selectedObject,
                        opacity: Math.max(0, Math.min(1, Number(val.toFixed(2)))),
                      });
                    }
                  }}
                  className="h-control-sm rounded-control border border-border bg-surface px-2 text-small text-ink"
                />
              </div>
            </div>

            <div className="flex flex-col gap-1">
              <label
                htmlFor={`obj-alt-${selectedObject.id}`}
                className="text-caption text-ink-muted"
              >
                Alt text
              </label>
              <input
                id={`obj-alt-${selectedObject.id}`}
                type="text"
                maxLength={500}
                value={selectedObject.altText}
                onChange={(event) => {
                  onUpdateObject({ ...selectedObject, altText: event.target.value });
                }}
                placeholder="Describe this object for screen readers"
                className="h-control-sm rounded-control border border-border bg-surface px-2.5 text-small text-ink"
              />
            </div>

            <div className="pt-3 border-t border-border">
              {renderSlideObjectEditorForm({
                object: selectedObject,
                onChange: onUpdateObject,
                onPickMedia,
              })}
            </div>
          </div>
        ) : (
          <p className="text-small text-ink-muted py-6 text-center">Coming in a later step</p>
        )}
      </div>
    </aside>
  );
}
