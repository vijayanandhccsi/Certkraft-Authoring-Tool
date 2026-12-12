import { useState, type KeyboardEvent } from "react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Image as ImageIcon,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { z } from "zod";
import {
  createBlockUuid,
  type BlockDefinition,
  type BlockEditorFormProps,
  type BlockRenderProps,
} from "../types.js";

export const carouselSlideSchema = z.object({
  mediaId: z.string().uuid("mediaId must be a valid media ID").optional(),
  title: z.string().trim().max(120, "title must be 120 characters or less").optional(),
  text: z.string().trim().min(1, "text is required"),
});

export const carouselBlockSchema = z.object({
  id: z.string().uuid(),
  type: z.literal("carousel"),
  slides: z.array(carouselSlideSchema).min(1, "carousel requires at least 1 slide"),
});

export type CarouselBlock = z.infer<typeof carouselBlockSchema>;

export function createDefaultCarouselBlock(): CarouselBlock {
  return {
    id: createBlockUuid(),
    type: "carousel",
    slides: [
      {
        title: "Slide 1",
        text: "Walk learners through the first visual or idea.",
      },
      {
        title: "Slide 2",
        text: "Move manually between slides using buttons, dots, or arrow keys.",
      },
    ],
  };
}

export function CarouselBlockRender({ block }: BlockRenderProps<CarouselBlock>) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const count = block.slides.length;
  const safeIndex = count > 0 ? Math.min(currentIndex, count - 1) : 0;
  const currentSlide = block.slides[safeIndex];

  function goPrev() {
    if (count <= 1) {
      return;
    }
    setCurrentIndex((prev) => (prev - 1 + count) % count);
  }

  function goNext() {
    if (count <= 1) {
      return;
    }
    setCurrentIndex((prev) => (prev + 1) % count);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      goPrev();
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      goNext();
    }
  }

  return (
    <div className="@container">
      <div
        role="region"
        aria-roledescription="carousel"
        aria-label="Slide carousel"
        tabIndex={0}
        onKeyDown={handleKeyDown}
        className="rounded-card border border-border bg-surface overflow-hidden flex flex-col"
      >
        {currentSlide ? (
          <div className="p-4 @sm:p-5 flex flex-col gap-3">
            {currentSlide.mediaId ? (
              <img
                src={`/media/${encodeURIComponent(currentSlide.mediaId)}/file`}
                alt={currentSlide.title ?? `Slide ${safeIndex + 1}`}
                loading="lazy"
                className="w-full max-h-72 object-contain rounded-control border border-border bg-bg"
              />
            ) : null}
            {currentSlide.title && currentSlide.title.trim().length > 0 ? (
              <h4 className="text-h3 font-semibold text-ink">{currentSlide.title}</h4>
            ) : null}
            <p className="text-body text-ink whitespace-pre-wrap">{currentSlide.text}</p>
          </div>
        ) : null}

        <div className="px-3 py-2.5 @sm:px-4 border-t border-border bg-bg flex flex-wrap @sm:flex-nowrap items-center justify-between gap-2 @sm:gap-3">
          <button
            type="button"
            aria-label="Previous slide"
            disabled={count <= 1}
            onClick={goPrev}
            className="h-control-sm px-2.5 @sm:px-3 rounded-control border border-border bg-surface hover:bg-bg text-small font-medium text-ink inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <ArrowLeft size={14} strokeWidth={1.75} aria-hidden="true" />
            <span>Previous</span>
          </button>

          <div className="flex flex-col items-center gap-1">
            <div className="flex items-center gap-1.5" aria-label="Slide pagination">
              {block.slides.map((_, idx) => (
                <button
                  key={`${block.id}-dot-${idx}`}
                  type="button"
                  aria-label={`Go to slide ${idx + 1}`}
                  aria-current={idx === safeIndex ? "true" : undefined}
                  onClick={() => {
                    setCurrentIndex(idx);
                  }}
                  className={`h-2.5 w-2.5 rounded-pill cursor-pointer ${
                    idx === safeIndex ? "bg-primary" : "bg-border hover:bg-ink-muted"
                  }`}
                />
              ))}
            </div>
            <span className="text-caption text-ink-muted">
              Slide {safeIndex + 1} of {count}
            </span>
          </div>

          <button
            type="button"
            aria-label="Next slide"
            disabled={count <= 1}
            onClick={goNext}
            className="h-control-sm px-2.5 @sm:px-3 rounded-control border border-border bg-surface hover:bg-bg text-small font-medium text-ink inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <span>Next</span>
            <ArrowRight size={14} strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}

export function CarouselBlockEditorForm({
  block,
  onChange,
  onPickMedia,
}: BlockEditorFormProps<CarouselBlock>) {
  function updateSlide(
    index: number,
    patch: { mediaId?: string | undefined; title?: string | undefined; text?: string },
  ) {
    const next = block.slides.map((slide, idx) => (idx === index ? { ...slide, ...patch } : slide));
    onChange({ ...block, slides: next });
  }

  function addSlide() {
    onChange({
      ...block,
      slides: [
        ...block.slides,
        {
          title: `Slide ${block.slides.length + 1}`,
          text: "Describe this slide.",
        },
      ],
    });
  }

  function removeSlide(index: number) {
    if (block.slides.length <= 1) {
      return;
    }
    onChange({ ...block, slides: block.slides.filter((_, idx) => idx !== index) });
  }

  function moveSlide(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= block.slides.length) {
      return;
    }
    const next = [...block.slides];
    const current = next[index];
    const swap = next[target];
    if (!current || !swap) {
      return;
    }
    next[index] = swap;
    next[target] = current;
    onChange({ ...block, slides: next });
  }

  return (
    <div className="flex flex-col gap-3">
      <span className="text-small font-medium text-ink">Slides</span>
      {block.slides.map((slide, index) => (
        <div
          key={`${block.id}-slideform-${index}`}
          className="rounded-card border border-border bg-bg p-3 flex flex-col gap-2"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-caption font-semibold text-ink-muted">Slide {index + 1}</span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label={`Move slide ${index + 1} up`}
                disabled={index === 0}
                onClick={() => {
                  moveSlide(index, -1);
                }}
                className="h-7 w-7 rounded-control border border-border bg-surface text-ink-muted hover:text-ink disabled:opacity-40 inline-flex items-center justify-center cursor-pointer disabled:cursor-not-allowed"
              >
                <ArrowUp size={14} strokeWidth={1.75} aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label={`Move slide ${index + 1} down`}
                disabled={index === block.slides.length - 1}
                onClick={() => {
                  moveSlide(index, 1);
                }}
                className="h-7 w-7 rounded-control border border-border bg-surface text-ink-muted hover:text-ink disabled:opacity-40 inline-flex items-center justify-center cursor-pointer disabled:cursor-not-allowed"
              >
                <ArrowDown size={14} strokeWidth={1.75} aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label={`Remove slide ${index + 1}`}
                disabled={block.slides.length <= 1}
                onClick={() => {
                  removeSlide(index);
                }}
                className="h-7 w-7 rounded-control border border-border bg-surface text-danger hover:bg-danger-tint disabled:opacity-40 inline-flex items-center justify-center cursor-pointer disabled:cursor-not-allowed"
              >
                <Trash2 size={14} strokeWidth={1.75} aria-hidden="true" />
              </button>
            </div>
          </div>

          {onPickMedia ? (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  onPickMedia({
                    kind: "image",
                    onPicked: (media) => {
                      updateSlide(index, { mediaId: media.id });
                    },
                  });
                }}
                className="flex-1 h-control-sm px-2.5 rounded-control border border-border bg-surface hover:bg-bg text-caption font-medium text-ink inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <ImageIcon size={13} strokeWidth={1.75} aria-hidden="true" />
                <span>{slide.mediaId ? "Change slide image" : "Add slide image (optional)"}</span>
              </button>
              {slide.mediaId ? (
                <button
                  type="button"
                  aria-label={`Remove image from slide ${index + 1}`}
                  onClick={() => {
                    updateSlide(index, { mediaId: undefined });
                  }}
                  className="h-control-sm w-control-sm rounded-control border border-border bg-surface text-ink-muted hover:text-ink inline-flex items-center justify-center cursor-pointer"
                >
                  <X size={13} strokeWidth={1.75} aria-hidden="true" />
                </button>
              ) : null}
            </div>
          ) : null}

          <input
            type="text"
            aria-label={`Slide ${index + 1} title`}
            maxLength={120}
            value={slide.title ?? ""}
            placeholder="Title (optional)"
            onChange={(event) => {
              const next = event.target.value;
              updateSlide(index, { title: next.trim().length > 0 ? next : undefined });
            }}
            className="h-control-sm rounded-control border border-border bg-surface px-2.5 text-small text-ink"
          />

          <textarea
            aria-label={`Slide ${index + 1} text`}
            rows={2}
            value={slide.text}
            onChange={(event) => {
              updateSlide(index, { text: event.target.value });
            }}
            className="w-full rounded-control border border-border bg-surface p-2 text-small text-ink resize-y"
          />
        </div>
      ))}

      <button
        type="button"
        onClick={addSlide}
        className="h-control-sm px-3 rounded-control border border-border bg-surface hover:bg-bg text-small font-medium text-ink inline-flex items-center justify-center gap-1.5 cursor-pointer"
      >
        <Plus size={14} strokeWidth={1.75} aria-hidden="true" />
        <span>Add slide</span>
      </button>
    </div>
  );
}

export const carouselBlockDefinition: BlockDefinition<"carousel", CarouselBlock> = {
  type: "carousel",
  label: "Carousel",
  description: "Manual slide deck with Previous/Next, dots, and keyboard navigation.",
  category: "Interactive",
  schema: carouselBlockSchema,
  createDefault: createDefaultCarouselBlock,
  Render: CarouselBlockRender,
  EditorForm: CarouselBlockEditorForm,
};
