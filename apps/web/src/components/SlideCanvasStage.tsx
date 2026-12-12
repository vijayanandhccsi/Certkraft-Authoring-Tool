import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { RotateCw } from "lucide-react";
import {
  renderSlideObject,
  STAGE_HEIGHT,
  STAGE_WIDTH,
  type Slide,
  type SlideObject,
  type SlidesLessonContent,
} from "@certkraft/slides";
import type { SlideZoomMode, SlideZOrderAction } from "../hooks/useSlideLesson";
import {
  computeResizedRect,
  computeSnap,
  getRectFromObject,
  rectsIntersect,
  type ResizeHandleDirection,
  type SnapGuide,
  type StageRect,
} from "../lib/slide-geometry";
import { SlideContextMenu } from "./SlideContextMenu";

interface SlideCanvasStageProps {
  lessonContent: SlidesLessonContent;
  slide: Slide;
  selectedObjectIds: string[];
  editingTextObjectId: string | null;
  zoomMode: SlideZoomMode;
  canPaste: boolean;
  onSelectObjects: (objectIds: string[], openProperties?: boolean) => void;
  onSetEditingTextObjectId: (objectId: string | null) => void;
  onUpdateObject: (updated: SlideObject) => void;
  onPreviewSlidesLocal: (nextContent: SlidesLessonContent) => void;
  onCommitDraggedSlides: (before: SlidesLessonContent, after: SlidesLessonContent) => void;
  onNudgeSelected: (dx: number, dy: number) => void;
  onCopy: () => void;
  onCut: () => void;
  onPaste: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onZOrder: (objectId: string, action: SlideZOrderAction) => void;
  onToggleLock: (objectId: string) => void;
  onToggleHidden: (objectId: string) => void;
}

const RESIZE_HANDLES: Array<{ dir: ResizeHandleDirection; className: string; label: string }> = [
  { dir: "nw", className: "-top-1.5 -left-1.5 cursor-nwse-resize", label: "Resize top-left" },
  {
    dir: "n",
    className: "-top-1.5 left-1/2 -translate-x-1/2 cursor-ns-resize",
    label: "Resize top",
  },
  { dir: "ne", className: "-top-1.5 -right-1.5 cursor-nesw-resize", label: "Resize top-right" },
  {
    dir: "e",
    className: "top-1/2 -right-1.5 -translate-y-1/2 cursor-ew-resize",
    label: "Resize right",
  },
  {
    dir: "se",
    className: "-bottom-1.5 -right-1.5 cursor-nwse-resize",
    label: "Resize bottom-right",
  },
  {
    dir: "s",
    className: "-bottom-1.5 left-1/2 -translate-x-1/2 cursor-ns-resize",
    label: "Resize bottom",
  },
  { dir: "sw", className: "-bottom-1.5 -left-1.5 cursor-nesw-resize", label: "Resize bottom-left" },
  {
    dir: "w",
    className: "top-1/2 -left-1.5 -translate-y-1/2 cursor-ew-resize",
    label: "Resize left",
  },
];

type DragSession =
  | {
      kind: "move";
      startClientX: number;
      startClientY: number;
      shiftKey: boolean;
      beforeContent: SlidesLessonContent;
      primaryId: string;
      initialRects: Record<string, StageRect>;
      movedIds: string[];
    }
  | {
      kind: "resize";
      startClientX: number;
      startClientY: number;
      beforeContent: SlidesLessonContent;
      objectId: string;
      handle: ResizeHandleDirection;
      initialRect: StageRect;
    }
  | {
      kind: "rotate";
      beforeContent: SlidesLessonContent;
      objectId: string;
      centerX: number;
      centerY: number;
    }
  | {
      kind: "marquee";
      startStageX: number;
      startStageY: number;
    };

export function SlideCanvasStage({
  lessonContent,
  slide,
  selectedObjectIds,
  editingTextObjectId,
  zoomMode,
  canPaste,
  onSelectObjects,
  onSetEditingTextObjectId,
  onUpdateObject,
  onPreviewSlidesLocal,
  onCommitDraggedSlides,
  onNudgeSelected,
  onCopy,
  onCut,
  onPaste,
  onDuplicate,
  onDelete,
  onZOrder,
  onToggleLock,
  onToggleHidden,
}: SlideCanvasStageProps) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);

  const [viewportSize, setViewportSize] = useState<{ width: number; height: number }>({
    width: 900,
    height: 540,
  });
  const [snapGuides, setSnapGuides] = useState<SnapGuide[]>([]);
  const [marqueeRect, setMarqueeRect] = useState<StageRect | null>(null);
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; objectId: string } | null>(
    null,
  );

  const dragSessionRef = useRef<DragSession | null>(null);
  const latestContentRef = useRef<SlidesLessonContent>(lessonContent);
  latestContentRef.current = lessonContent;

  useEffect(() => {
    const el = viewportRef.current;
    if (!el || typeof ResizeObserver === "undefined") {
      return;
    }
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) {
        return;
      }
      const { width, height } = entry.contentRect;
      if (width > 100 && height > 100) {
        setViewportSize({ width, height });
      }
    });
    observer.observe(el);
    return () => {
      observer.disconnect();
    };
  }, []);

  const scale = useMemo(() => {
    if (zoomMode === "50") return 0.5;
    if (zoomMode === "100") return 1;
    if (zoomMode === "150") return 1.5;
    const availW = Math.max(320, viewportSize.width - 48);
    const availH = Math.max(200, viewportSize.height - 48);
    return Math.min(availW / STAGE_WIDTH, availH / STAGE_HEIGHT, 1);
  }, [viewportSize.height, viewportSize.width, zoomMode]);

  const stagePixelWidth = Math.round(STAGE_WIDTH * scale);
  const stagePixelHeight = Math.round(STAGE_HEIGHT * scale);

  function clientToStageCoords(clientX: number, clientY: number): { x: number; y: number } {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect) {
      return { x: clientX / scale, y: clientY / scale };
    }
    return {
      x: (clientX - rect.left) / scale,
      y: (clientY - rect.top) / scale,
    };
  }

  useEffect(() => {
    function handleWindowPointerMove(event: PointerEvent) {
      const session = dragSessionRef.current;
      if (!session) {
        return;
      }

      if (session.kind === "marquee") {
        const current = clientToStageCoords(event.clientX, event.clientY);
        const nextBox: StageRect = {
          x: Math.min(session.startStageX, current.x),
          y: Math.min(session.startStageY, current.y),
          width: Math.abs(current.x - session.startStageX),
          height: Math.abs(current.y - session.startStageY),
        };
        setMarqueeRect(nextBox);
        return;
      }

      const currentSlide = session.beforeContent.slides.find((s) => s.id === slide.id);
      if (!currentSlide) {
        return;
      }

      if (session.kind === "move") {
        const dx = (event.clientX - session.startClientX) / scale;
        const dy = (event.clientY - session.startClientY) / scale;
        const primaryInitial = session.initialRects[session.primaryId];
        if (!primaryInitial) {
          return;
        }
        const rawPrimary: StageRect = {
          ...primaryInitial,
          x: primaryInitial.x + dx,
          y: primaryInitial.y + dy,
        };
        const movedSet = new Set(session.movedIds);
        const snap = computeSnap({
          movingRect: rawPrimary,
          otherObjects: currentSlide.objects.filter((o) => !movedSet.has(o.id)),
          disabled: event.altKey,
        });
        setSnapGuides(snap.guides);

        const appliedDx = snap.x - primaryInitial.x;
        const appliedDy = snap.y - primaryInitial.y;

        const nextSlides = session.beforeContent.slides.map((s) => {
          if (s.id !== slide.id) return s;
          return {
            ...s,
            objects: s.objects.map((obj) => {
              const initRect = session.initialRects[obj.id];
              if (!initRect || !movedSet.has(obj.id)) return obj;
              return {
                ...obj,
                x: Math.round(initRect.x + appliedDx),
                y: Math.round(initRect.y + appliedDy),
              };
            }),
          };
        });
        const nextContent = { slides: nextSlides };
        latestContentRef.current = nextContent;
        onPreviewSlidesLocal(nextContent);
        return;
      }

      if (session.kind === "resize") {
        const dx = (event.clientX - session.startClientX) / scale;
        const dy = (event.clientY - session.startClientY) / scale;
        const resized = computeResizedRect({
          initial: session.initialRect,
          handle: session.handle,
          dx,
          dy,
          lockAspectRatio: event.shiftKey,
        });

        const nextSlides = session.beforeContent.slides.map((s) => {
          if (s.id !== slide.id) return s;
          return {
            ...s,
            objects: s.objects.map((obj) =>
              obj.id === session.objectId ? { ...obj, ...resized } : obj,
            ),
          };
        });
        const nextContent = { slides: nextSlides };
        latestContentRef.current = nextContent;
        onPreviewSlidesLocal(nextContent);
        return;
      }

      if (session.kind === "rotate") {
        const point = clientToStageCoords(event.clientX, event.clientY);
        const radians = Math.atan2(point.y - session.centerY, point.x - session.centerX);
        let degrees = Math.round((radians * 180) / Math.PI + 90);
        if (degrees > 180) degrees -= 360;
        if (degrees < -180) degrees += 360;
        if (event.shiftKey) {
          degrees = Math.round(degrees / 15) * 15;
        }

        const nextSlides = session.beforeContent.slides.map((s) => {
          if (s.id !== slide.id) return s;
          return {
            ...s,
            objects: s.objects.map((obj) =>
              obj.id === session.objectId ? { ...obj, rotation: degrees } : obj,
            ),
          };
        });
        const nextContent = { slides: nextSlides };
        latestContentRef.current = nextContent;
        onPreviewSlidesLocal(nextContent);
      }
    }

    function handleWindowPointerUp(event: PointerEvent) {
      const session = dragSessionRef.current;
      if (!session) {
        return;
      }
      dragSessionRef.current = null;
      setSnapGuides([]);

      if (session.kind === "marquee") {
        const end = clientToStageCoords(event.clientX, event.clientY);
        const box: StageRect = {
          x: Math.min(session.startStageX, end.x),
          y: Math.min(session.startStageY, end.y),
          width: Math.abs(end.x - session.startStageX),
          height: Math.abs(end.y - session.startStageY),
        };
        setMarqueeRect(null);
        if (box.width > 4 || box.height > 4) {
          const hits = slide.objects
            .filter((obj) => !obj.hidden && rectsIntersect(box, getRectFromObject(obj)))
            .map((obj) => obj.id);
          onSelectObjects(hits);
        } else {
          onSelectObjects([]);
        }
        return;
      }

      const afterContent = latestContentRef.current;
      const didChange = JSON.stringify(afterContent) !== JSON.stringify(session.beforeContent);
      if (didChange) {
        onCommitDraggedSlides(session.beforeContent, afterContent);
      } else if (session.kind === "move" && !session.shiftKey && selectedObjectIds.length > 1) {
        onSelectObjects([session.primaryId]);
      }
    }

    window.addEventListener("pointermove", handleWindowPointerMove);
    window.addEventListener("pointerup", handleWindowPointerUp);
    return () => {
      window.removeEventListener("pointermove", handleWindowPointerMove);
      window.removeEventListener("pointerup", handleWindowPointerUp);
    };
  });

  useEffect(() => {
    function handleCloseMenus(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setContextMenu(null);
      }
    }
    function handlePointerDown() {
      setContextMenu(null);
    }
    window.addEventListener("keydown", handleCloseMenus);
    window.addEventListener("pointerdown", handlePointerDown);
    return () => {
      window.removeEventListener("keydown", handleCloseMenus);
      window.removeEventListener("pointerdown", handlePointerDown);
    };
  }, []);

  function handleCanvasKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    const target = event.target as HTMLElement | null;
    const isInput =
      target &&
      (target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.tagName === "SELECT" ||
        target.isContentEditable);
    if (isInput) {
      return;
    }

    const isMod = event.ctrlKey || event.metaKey;
    if (isMod && event.key.toLowerCase() === "c") {
      event.preventDefault();
      onCopy();
      return;
    }
    if (isMod && event.key.toLowerCase() === "x") {
      event.preventDefault();
      onCut();
      return;
    }
    if (isMod && event.key.toLowerCase() === "v") {
      event.preventDefault();
      onPaste();
      return;
    }
    if (isMod && event.key.toLowerCase() === "d") {
      event.preventDefault();
      onDuplicate();
      return;
    }

    if (event.key === "Escape") {
      event.preventDefault();
      setContextMenu(null);
      onSetEditingTextObjectId(null);
      onSelectObjects([]);
      return;
    }

    if ((event.key === "Delete" || event.key === "Backspace") && selectedObjectIds.length > 0) {
      event.preventDefault();
      onDelete();
      return;
    }

    if (event.key === "Enter" && selectedObjectIds.length === 1) {
      const obj = slide.objects.find((o) => o.id === selectedObjectIds[0]);
      if (obj?.type === "text" && !obj.locked) {
        event.preventDefault();
        onSetEditingTextObjectId(obj.id);
      }
      return;
    }

    const step = event.shiftKey ? 10 : 1;
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      onNudgeSelected(-step, 0);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      onNudgeSelected(step, 0);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      onNudgeSelected(0, -step);
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      onNudgeSelected(0, step);
    }
  }

  function startObjectMovePointer(event: ReactPointerEvent<HTMLDivElement>, obj: SlideObject) {
    event.stopPropagation();
    setContextMenu(null);
    if (editingTextObjectId === obj.id) {
      return;
    }

    let nextSelected: string[];
    if (event.shiftKey) {
      nextSelected = selectedObjectIds.includes(obj.id)
        ? selectedObjectIds.filter((id) => id !== obj.id)
        : [...selectedObjectIds, obj.id];
      onSelectObjects(nextSelected);
    } else if (!selectedObjectIds.includes(obj.id)) {
      nextSelected = [obj.id];
      onSelectObjects(nextSelected);
    } else {
      nextSelected = selectedObjectIds;
    }

    if (obj.locked) {
      return;
    }

    const movableIds = slide.objects
      .filter((item) => nextSelected.includes(item.id) && !item.locked)
      .map((item) => item.id);
    if (movableIds.length === 0) {
      return;
    }

    const initialRects: Record<string, StageRect> = {};
    for (const item of slide.objects) {
      if (movableIds.includes(item.id)) {
        initialRects[item.id] = getRectFromObject(item);
      }
    }

    dragSessionRef.current = {
      kind: "move",
      startClientX: event.clientX,
      startClientY: event.clientY,
      shiftKey: event.shiftKey,
      beforeContent: structuredClone(lessonContent),
      primaryId: obj.id,
      initialRects,
      movedIds: movableIds,
    };
  }

  function handleContextMenu(event: ReactMouseEvent<HTMLDivElement>, obj: SlideObject) {
    event.preventDefault();
    event.stopPropagation();
    if (!selectedObjectIds.includes(obj.id)) {
      onSelectObjects([obj.id]);
    }
    setContextMenu({
      x: event.clientX,
      y: event.clientY,
      objectId: obj.id,
    });
  }

  const singleSelected =
    selectedObjectIds.length === 1
      ? (slide.objects.find((o) => o.id === selectedObjectIds[0] && !o.hidden) ?? null)
      : null;

  const contextTarget = contextMenu
    ? (slide.objects.find((o) => o.id === contextMenu.objectId) ?? null)
    : null;

  return (
    <div
      ref={viewportRef}
      data-testid="slide-canvas-viewport"
      onKeyDown={handleCanvasKeyDown}
      className="flex-1 min-w-0 bg-canvas-bg overflow-auto flex items-center justify-center p-6 relative"
    >
      <div
        style={{ width: `${stagePixelWidth}px`, height: `${stagePixelHeight}px` }}
        className="relative shadow-card border border-border bg-surface shrink-0"
      >
        <div
          ref={stageRef}
          data-testid="slide-stage"
          data-scale={String(scale)}
          onPointerDown={(event) => {
            if (event.button !== 0) {
              return;
            }
            setContextMenu(null);
            onSetEditingTextObjectId(null);
            const start = clientToStageCoords(event.clientX, event.clientY);
            dragSessionRef.current = {
              kind: "marquee",
              startStageX: start.x,
              startStageY: start.y,
            };
          }}
          style={{
            width: `${STAGE_WIDTH}px`,
            height: `${STAGE_HEIGHT}px`,
            transform: `scale(${scale})`,
            transformOrigin: "top left",
            backgroundColor: slide.background.kind === "color" ? slide.background.value : undefined,
          }}
          className="relative overflow-hidden select-none"
        >
          {slide.background.kind === "image" ? (
            <img
              src={`/media/${encodeURIComponent(slide.background.mediaId)}/file`}
              alt=""
              style={{ objectFit: slide.background.fit }}
              className="absolute inset-0 w-full h-full pointer-events-none"
            />
          ) : null}

          {slide.objects.map((obj) => {
            if (obj.hidden) {
              return null;
            }
            const isSelected = selectedObjectIds.includes(obj.id);
            const isEditingText = editingTextObjectId === obj.id;

            return (
              <div
                key={obj.id}
                role="group"
                tabIndex={0}
                aria-label={`${obj.name} (${obj.type})`}
                data-object-id={obj.id}
                data-selected={isSelected ? "true" : "false"}
                data-locked={obj.locked ? "true" : "false"}
                onFocus={() => {
                  if (!selectedObjectIds.includes(obj.id)) {
                    onSelectObjects([obj.id], false);
                  }
                }}
                onPointerDown={(event) => {
                  if (event.button === 0) {
                    startObjectMovePointer(event, obj);
                  }
                }}
                onDoubleClick={(event) => {
                  event.stopPropagation();
                  if (obj.type === "text" && !obj.locked) {
                    onSelectObjects([obj.id]);
                    onSetEditingTextObjectId(obj.id);
                  }
                }}
                onContextMenu={(event) => {
                  handleContextMenu(event, obj);
                }}
                style={{
                  left: `${obj.x}px`,
                  top: `${obj.y}px`,
                  width: `${obj.width}px`,
                  height: `${obj.height}px`,
                  opacity: obj.opacity,
                  transform: obj.rotation !== 0 ? `rotate(${obj.rotation}deg)` : undefined,
                }}
                className={`absolute ${
                  obj.locked ? "cursor-not-allowed" : "cursor-move"
                } ${isSelected ? "outline-2 outline-selection outline-offset-0" : "hover:outline-1 hover:outline-accent"}`}
              >
                {renderSlideObject({
                  object: obj,
                  isInlineEditing: isEditingText,
                  asStaticDisplay: true,
                  onChange: onUpdateObject,
                  onFinishInlineEdit: () => {
                    onSetEditingTextObjectId(null);
                  },
                })}
              </div>
            );
          })}

          {singleSelected && !singleSelected.locked && editingTextObjectId !== singleSelected.id ? (
            <div
              style={{
                left: `${singleSelected.x}px`,
                top: `${singleSelected.y}px`,
                width: `${singleSelected.width}px`,
                height: `${singleSelected.height}px`,
                transform:
                  singleSelected.rotation !== 0
                    ? `rotate(${singleSelected.rotation}deg)`
                    : undefined,
              }}
              className="absolute pointer-events-none border-2 border-selection"
            >
              <button
                type="button"
                aria-label="Rotate object"
                data-testid="rotate-handle"
                onPointerDown={(event) => {
                  event.stopPropagation();
                  dragSessionRef.current = {
                    kind: "rotate",
                    beforeContent: structuredClone(lessonContent),
                    objectId: singleSelected.id,
                    centerX: singleSelected.x + singleSelected.width / 2,
                    centerY: singleSelected.y + singleSelected.height / 2,
                  };
                }}
                className="pointer-events-auto absolute -top-9 left-1/2 -translate-x-1/2 h-6 w-6 rounded-pill bg-surface border-2 border-selection text-selection flex items-center justify-center shadow-card cursor-grab"
              >
                <RotateCw size={12} strokeWidth={2} aria-hidden="true" />
              </button>

              {RESIZE_HANDLES.map((item) => (
                <button
                  key={item.dir}
                  type="button"
                  aria-label={item.label}
                  data-handle={item.dir}
                  onPointerDown={(event) => {
                    event.stopPropagation();
                    dragSessionRef.current = {
                      kind: "resize",
                      startClientX: event.clientX,
                      startClientY: event.clientY,
                      beforeContent: structuredClone(lessonContent),
                      objectId: singleSelected.id,
                      handle: item.dir,
                      initialRect: getRectFromObject(singleSelected),
                    };
                  }}
                  className={`pointer-events-auto absolute h-3 w-3 rounded-pill bg-surface border-2 border-selection ${item.className}`}
                />
              ))}
            </div>
          ) : null}

          {snapGuides.map((guide, idx) =>
            guide.axis === "x" ? (
              <div
                key={`gx-${idx}`}
                data-testid="snap-guide-x"
                style={{ left: `${guide.position}px` }}
                className="pointer-events-none absolute inset-y-0 w-px bg-swatch-pink z-30"
              />
            ) : (
              <div
                key={`gy-${idx}`}
                data-testid="snap-guide-y"
                style={{ top: `${guide.position}px` }}
                className="pointer-events-none absolute inset-x-0 h-px bg-swatch-pink z-30"
              />
            ),
          )}

          {marqueeRect ? (
            <div
              data-testid="marquee-selection-box"
              style={{
                left: `${marqueeRect.x}px`,
                top: `${marqueeRect.y}px`,
                width: `${marqueeRect.width}px`,
                height: `${marqueeRect.height}px`,
              }}
              className="pointer-events-none absolute border border-selection bg-selection/10 z-40"
            />
          ) : null}
        </div>
      </div>

      {contextMenu && contextTarget ? (
        <SlideContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          isLocked={contextTarget.locked}
          canPaste={canPaste}
          onCut={onCut}
          onCopy={onCopy}
          onPaste={onPaste}
          onDuplicate={onDuplicate}
          onZOrder={(action) => {
            onZOrder(contextTarget.id, action);
          }}
          onToggleLock={() => {
            onToggleLock(contextTarget.id);
          }}
          onHide={() => {
            onToggleHidden(contextTarget.id);
          }}
          onDelete={onDelete}
          onClose={() => {
            setContextMenu(null);
          }}
        />
      ) : null}
    </div>
  );
}
