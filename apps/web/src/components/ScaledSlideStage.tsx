import { renderSlideObject, STAGE_HEIGHT, STAGE_WIDTH, type Slide } from "@certkraft/slides";

interface ScaledSlideStageProps {
  slide: Slide;
  width: number;
  asThumbnail?: boolean;
  className?: string;
}

export function ScaledSlideStage({
  slide,
  width,
  asThumbnail = false,
  className = "",
}: ScaledSlideStageProps) {
  const scale = width / STAGE_WIDTH;
  const height = Math.round(STAGE_HEIGHT * scale);

  return (
    <div
      style={{ width: `${width}px`, height: `${height}px` }}
      className={`relative overflow-hidden bg-surface select-none ${className}`}
    >
      <div
        style={{
          width: `${STAGE_WIDTH}px`,
          height: `${STAGE_HEIGHT}px`,
          transform: `scale(${scale})`,
          transformOrigin: "top left",
          backgroundColor: slide.background.kind === "color" ? slide.background.value : undefined,
        }}
        className="relative overflow-hidden"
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
          return (
            <div
              key={obj.id}
              style={{
                left: `${obj.x}px`,
                top: `${obj.y}px`,
                width: `${obj.width}px`,
                height: `${obj.height}px`,
                opacity: obj.opacity,
                transform: obj.rotation !== 0 ? `rotate(${obj.rotation}deg)` : undefined,
              }}
              className="absolute"
            >
              {renderSlideObject({ object: obj, asStaticDisplay: asThumbnail })}
            </div>
          );
        })}
      </div>
    </div>
  );
}
