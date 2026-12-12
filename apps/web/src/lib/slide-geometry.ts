import { STAGE_HEIGHT, STAGE_WIDTH, type SlideObject } from "@certkraft/slides";

export interface StageRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface SnapGuide {
  axis: "x" | "y";
  position: number;
}

export interface SnapResult {
  x: number;
  y: number;
  guides: SnapGuide[];
}

export function getRectFromObject(obj: SlideObject): StageRect {
  return { x: obj.x, y: obj.y, width: obj.width, height: obj.height };
}

export function rectsIntersect(a: StageRect, b: StageRect): boolean {
  return (
    a.x <= b.x + b.width && a.x + a.width >= b.x && a.y <= b.y + b.height && a.y + a.height >= b.y
  );
}

export function computeSnap({
  movingRect,
  otherObjects,
  threshold = 8,
  disabled = false,
}: {
  movingRect: StageRect;
  otherObjects: ReadonlyArray<SlideObject>;
  threshold?: number;
  disabled?: boolean;
}): SnapResult {
  if (disabled) {
    return { x: movingRect.x, y: movingRect.y, guides: [] };
  }

  const xTargets = [0, STAGE_WIDTH / 2, STAGE_WIDTH];
  const yTargets = [0, STAGE_HEIGHT / 2, STAGE_HEIGHT];

  for (const obj of otherObjects) {
    if (obj.hidden) {
      continue;
    }
    xTargets.push(obj.x, obj.x + obj.width / 2, obj.x + obj.width);
    yTargets.push(obj.y, obj.y + obj.height / 2, obj.y + obj.height);
  }

  let bestDx = 0;
  let bestAbsDx = threshold + 1;
  let guideX: number | null = null;

  const movingXEdges = [
    { val: movingRect.x },
    { val: movingRect.x + movingRect.width / 2 },
    { val: movingRect.x + movingRect.width },
  ];

  for (const edge of movingXEdges) {
    for (const target of xTargets) {
      const diff = target - edge.val;
      const absDiff = Math.abs(diff);
      if (absDiff <= threshold && absDiff < bestAbsDx) {
        bestAbsDx = absDiff;
        bestDx = diff;
        guideX = target;
      }
    }
  }

  let bestDy = 0;
  let bestAbsDy = threshold + 1;
  let guideY: number | null = null;

  const movingYEdges = [
    { val: movingRect.y },
    { val: movingRect.y + movingRect.height / 2 },
    { val: movingRect.y + movingRect.height },
  ];

  for (const edge of movingYEdges) {
    for (const target of yTargets) {
      const diff = target - edge.val;
      const absDiff = Math.abs(diff);
      if (absDiff <= threshold && absDiff < bestAbsDy) {
        bestAbsDy = absDiff;
        bestDy = diff;
        guideY = target;
      }
    }
  }

  const guides: SnapGuide[] = [];
  if (guideX !== null) {
    guides.push({ axis: "x", position: guideX });
  }
  if (guideY !== null) {
    guides.push({ axis: "y", position: guideY });
  }

  return {
    x: Math.round(movingRect.x + bestDx),
    y: Math.round(movingRect.y + bestDy),
    guides,
  };
}

export type ResizeHandleDirection = "nw" | "n" | "ne" | "e" | "se" | "s" | "sw" | "w";

export function computeResizedRect({
  initial,
  handle,
  dx,
  dy,
  lockAspectRatio,
  minSize = 10,
}: {
  initial: StageRect;
  handle: ResizeHandleDirection;
  dx: number;
  dy: number;
  lockAspectRatio: boolean;
  minSize?: number;
}): StageRect {
  let { x, y, width, height } = initial;
  const aspect = initial.height > 0 ? initial.width / initial.height : 1;

  const movesLeft = handle.includes("w");
  const movesRight = handle.includes("e");
  const movesTop = handle.includes("n");
  const movesBottom = handle.includes("s");

  if (movesRight) {
    width = Math.max(minSize, initial.width + dx);
  }
  if (movesLeft) {
    const nextWidth = Math.max(minSize, initial.width - dx);
    x = initial.x + (initial.width - nextWidth);
    width = nextWidth;
  }
  if (movesBottom) {
    height = Math.max(minSize, initial.height + dy);
  }
  if (movesTop) {
    const nextHeight = Math.max(minSize, initial.height - dy);
    y = initial.y + (initial.height - nextHeight);
    height = nextHeight;
  }

  if (lockAspectRatio && (movesLeft || movesRight || movesTop || movesBottom)) {
    const widthDriven =
      (movesLeft || movesRight) && (!(movesTop || movesBottom) || Math.abs(dx) >= Math.abs(dy));
    if (widthDriven) {
      const targetHeight = Math.max(minSize, Math.round(width / aspect));
      if (movesTop) {
        y = initial.y + (initial.height - targetHeight);
      }
      height = targetHeight;
    } else {
      const targetWidth = Math.max(minSize, Math.round(height * aspect));
      if (movesLeft) {
        x = initial.x + (initial.width - targetWidth);
      }
      width = targetWidth;
    }
  }

  return {
    x: Math.round(x),
    y: Math.round(y),
    width: Math.round(width),
    height: Math.round(height),
  };
}
