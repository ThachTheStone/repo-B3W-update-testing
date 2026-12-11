"use client";

import * as React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

import { cn } from "@/lib/utils";
import { useLanguage } from "../../context/LanguageContext";

const useIsoLayoutEffect =
  typeof window !== "undefined" ? React.useLayoutEffect : React.useEffect;

export interface CoverflowSlide {
  src?: string;
  alt: string;
  title?: string;
  subtitle?: string;
  badge?: React.ReactNode;
  statusBadge?: React.ReactNode;
  meta?: { label: string; value: string }[];
  unitData?: any;
}

export interface CoverflowCarouselProps {
  slides: CoverflowSlide[];
  /** Degrees the first neighbour tilts. */
  rotate?: number;
  /** How far the first neighbour recedes, as a fraction of card width. */
  depth?: number;
  /** Viewer distance as a multiple of card width — smaller is a wider lens. */
  perspective?: number;
  /** Exponent on distance. Below 1 the rake eases off as cards travel out. */
  falloff?: number;
  /** Opacity lost per step from the centre. */
  fade?: number;
  /** Any CSS length. Everything else is derived from it, so the rake scales. */
  cardWidth?: string;
  /** Space between cards, as a fraction of card width. */
  gap?: number;
  /** Number of neighbouring cards kept mounted on each side of the active card. */
  renderRadius?: number;
  loop?: boolean;
  showCaption?: boolean;
  /** Shows the title and metadata in the caption, independently of its action. */
  showCaptionDetails?: boolean;
  showPagination?: boolean;
  showNavigation?: boolean;
  /** Names the carousel for assistive tech. */
  label?: string;
  className?: string;
  cardClassName?: string;
  onSelectSlide?: (slide: CoverflowSlide, index: number) => void;
  /** Fires whenever navigation changes the centered slide. */
  onActiveSlideChange?: (slide: CoverflowSlide, index: number) => void;
  bookNowText?: string;
}

export function CoverflowCarousel({
  slides,
  rotate = 30,
  depth = 0.35,
  perspective = 4,
  falloff = 0.56,
  fade = 0.1,
  cardWidth = "clamp(240px, 30vw, 360px)",
  gap = 0.08,
  renderRadius = 2,
  loop = true,
  showCaption = false,
  showCaptionDetails = true,
  showPagination = false,
  showNavigation = false,
  label = "Cover carousel",
  bookNowText = "Book this unit now",
  className,
  cardClassName,
  onSelectSlide,
  onActiveSlideChange,
}: CoverflowCarouselProps) {
  const { lang } = useLanguage();
  const missingImageText = lang === "vi" ? "Chưa có ảnh" : "Image unavailable";
  const count = slides.length;
  const frameRef = React.useRef<HTMLDivElement>(null);
  const cardRefs = React.useRef<(HTMLDivElement | null)[]>([]);
  /** Fractional card index at the centre. The single source of truth. */
  const posRef = React.useRef(0);
  /** Where the current settle is headed. Stepping off `pos` instead would
      swallow a keypress that lands mid-flight, before the round-off moves. */
  const targetRef = React.useRef(0);
  const widthRef = React.useRef(0);
  const rafRef = React.useRef<number | null>(null);
  const dragRef = React.useRef<{
    id: number;
    x: number;
    pos: number;
    v: number;
    t: number;
  } | null>(null);

  const [selected, setSelected] = React.useState(0);
  const activeChangeRef = React.useRef(onActiveSlideChange);

  const renderedIndexes = React.useMemo(() => {
    if (count <= renderRadius * 2 + 1) {
      return new Set(slides.map((_, index) => index));
    }

    const indexes = new Set<number>();
    const isLooping = loop && count > 2;
    for (let offset = -renderRadius; offset <= renderRadius; offset += 1) {
      const index = isLooping
        ? ((selected + offset) % count + count) % count
        : selected + offset;
      if (index >= 0 && index < count) indexes.add(index);
    }
    return indexes;
  }, [count, loop, renderRadius, selected, slides]);

  React.useEffect(() => {
    activeChangeRef.current = onActiveSlideChange;
  }, [onActiveSlideChange]);

  /** Nearest whole card, folded back into 0..count-1. */
  const indexAt = React.useCallback(
    (pos: number) => {
      if (!count) return 0;
      return ((Math.round(pos) % count) + count) % count;
    },
    [count],
  );

  // Paint straight to the DOM. Sixty state updates a second would re-render
  // every card for numbers React never needs to see.
  const paint = React.useCallback(() => {
    const width = widthRef.current;
    if (!width || !count) return;
    const pitch = width * (1 + gap);
    const pos = posRef.current;

    cardRefs.current.forEach((card, index) => {
      if (!card) return;

      // Fold the distance into the shorter way round the ring. This is the
      // whole looping mechanism — no cloned nodes, no shuffling the DOM.
      const isLooping = loop && count > 2;
      let offset = index - pos;
      if (isLooping) {
        offset = ((offset % count) + count) % count;
        if (offset > count / 2) offset -= count;
      }

      const distance = Math.abs(offset);
      if (distance > renderRadius) {
        card.style.display = "none";
        return;
      }
      card.style.display = "block";
      // Both the tilt and the recession ease off as cards travel out —
      // doubling the distance adds only about half again as much of each.
      // A linear ramp folds the second card shut; this keeps it readable.
      const ramp = Math.pow(distance, falloff);
      // Capped short of edge-on so a far card never turns its back.
      const tilt = Math.min(rotate * ramp, 82) * Math.sign(offset);

      card.style.transform =
        `translateX(calc(-50% + ${offset * pitch}px)) ` +
        `translateZ(${-depth * width * ramp}px) rotateY(${-tilt}deg)`;

      // When centered (distance < 0.05), opacity MUST be exactly 1 (no milky/faded overlay).
      // Only fade distant cards or back of the ring.
      const edge = isLooping ? Math.min(1, Math.max(0, (count / 2 - distance) * 2)) : 1;
      const baseOpacity = Math.max(0, 1 - fade * distance);
      card.style.opacity = distance < 0.05 ? "1" : String(Math.max(0.2, baseOpacity * edge));
      card.style.zIndex = String(100 - Math.round(distance));
    });
  }, [count, depth, fade, falloff, gap, loop, renderRadius, rotate]);

  const settle = React.useCallback(
    (target: number) => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      targetRef.current = target;
      const idx = indexAt(target);
      setSelected(idx);
      if (slides[idx]) activeChangeRef.current?.(slides[idx], idx);

      const step = () => {
        const remaining = target - posRef.current;
        if (Math.abs(remaining) < 0.0004) {
          posRef.current = target;
          paint();
          rafRef.current = null;
          return;
        }
        // ponytail: exponential ease-out, not a spring. Swap in a spring only
        // if the settle needs overshoot.
        posRef.current += remaining * 0.16;
        paint();
        rafRef.current = requestAnimationFrame(step);
      };
      rafRef.current = requestAnimationFrame(step);
    },
    [indexAt, paint, slides],
  );

  const clamp = React.useCallback(
    (pos: number) => (loop && count > 2 ? pos : Math.max(0, Math.min(count - 1, pos))),
    [count, loop],
  );

  const goTo = React.useCallback(
    (index: number) => {
      if (!count) return;
      // Take the shorter way round rather than unwinding the whole ring.
      const target = loop && count > 2
        ? index + Math.round((targetRef.current - index) / count) * count
        : index;
      settle(clamp(target));
    },
    [clamp, count, loop, settle],
  );

  const nudge = React.useCallback(
    (by: number) => settle(clamp(Math.round(targetRef.current) + by)),
    [clamp, settle],
  );

  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    event.currentTarget.setPointerCapture(event.pointerId);
    targetRef.current = posRef.current;
    dragRef.current = {
      id: event.pointerId,
      x: event.clientX,
      pos: posRef.current,
      v: 0,
      t: performance.now(),
    };
  };

  const onPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.id !== event.pointerId) return;

    const pitch = widthRef.current * (1 + gap);
    if (!pitch) return;

    const now = performance.now();
    const previous = posRef.current;
    posRef.current = clamp(drag.pos - (event.clientX - drag.x) / pitch);
    // Cards per second, for the throw.
    drag.v = ((posRef.current - previous) / Math.max(now - drag.t, 1)) * 1000;
    drag.t = now;

    const index = indexAt(posRef.current);
    if (index !== selected) setSelected(index);
    paint();
  };

  const endDrag = (event: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.id !== event.pointerId) return;
    dragRef.current = null;
    // Let a flick carry, but never more than two cards.
    const carried = Math.max(-2, Math.min(2, drag.v * 0.18));
    settle(clamp(Math.round(posRef.current + carried)));
  };

  // Card width drives pitch, depth and perspective, so it is the only thing
  // worth measuring — and only when the box actually changes.
  useIsoLayoutEffect(() => {
    const frame = frameRef.current;
    if (!frame) return;

    const measure = () => {
      const card = cardRefs.current.find(Boolean);
      if (!card) return;
      widthRef.current = card.offsetWidth;
      paint();
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(frame);
    return () => observer.disconnect();
  }, [paint, slides.length]);

  React.useEffect(
    () => () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    },
    [],
  );

  if (!slides || slides.length === 0) return null;

  const active = slides[selected];

  return (
    <div
      className={cn("w-full select-none", className)}
      style={{ ["--cf-card" as string]: cardWidth }}
      role="region"
      aria-roledescription="carousel"
      aria-label={label}
    >
      <div className="relative">
        <div
          ref={frameRef}
          tabIndex={0}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onKeyDown={(event) => {
            if (event.key === "ArrowLeft") {
              event.preventDefault();
              nudge(-1);
            } else if (event.key === "ArrowRight") {
              event.preventDefault();
              nudge(1);
            }
          }}
          className="cursor-grab overflow-hidden py-10 outline-none ring-ring focus-visible:ring-2 active:cursor-grabbing"
          style={{
            perspective: `calc(var(--cf-card) * ${perspective})`,
            // Horizontal drag is ours; the page keeps vertical scrolling.
            touchAction: "pan-y",
          }}
        >
          <div
            className="relative select-none"
            style={{
              height: "calc(var(--cf-card) * 1.3)",
              transformStyle: "preserve-3d",
            }}
          >
            {slides.map((slide, index) => {
              if (!renderedIndexes.has(index)) return null;

              return (
              <div
                key={index}
                ref={(node) => {
                  cardRefs.current[index] = node;
                }}
                role="group"
                aria-roledescription="slide"
                aria-label={`${index + 1} of ${count}`}
                onClick={() => {
                  if (selected === index && onSelectSlide) {
                    onSelectSlide(slide, index);
                  } else {
                    goTo(index);
                  }
                }}
                className={cn(
                  "absolute left-1/2 top-0 aspect-[4/5] cursor-pointer overflow-hidden rounded-[22px] border border-white/20 bg-white shadow-[0_10px_24px_rgba(0,0,0,0.12)] will-change-transform",
                  cardClassName,
                )}
                style={{ width: "var(--cf-card)", contain: "layout paint style" }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <div className="relative h-full w-full overflow-hidden">
                  {slide.src ? <img
                    src={slide.src}
                    alt={slide.alt}
                    draggable={false}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full select-none object-cover transition-transform duration-500 hover:scale-105"
                  /> : <div className="g5-photo-pending" role="img" aria-label={`${slide.alt}: ${missingImageText}`}>{missingImageText}</div>}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent" />

                  {slide.badge && (
                    <div className="absolute top-3.5 left-3.5 z-10">
                      {typeof slide.badge === "string" ? (
                        <span className="rounded-lg border border-white/20 bg-black/60 px-2.5 py-1 text-[11px] font-mono font-bold text-white shadow-xs backdrop-blur-xs">
                          {slide.badge}
                        </span>
                      ) : (
                        slide.badge
                      )}
                    </div>
                  )}

                  {slide.statusBadge && (
                    <div className="absolute top-3.5 right-3.5 z-10">
                      {slide.statusBadge}
                    </div>
                  )}

                  {slide.title && (
                    <div className="absolute bottom-4 left-4 right-4 text-white">
                      <h3 className="text-[18px] font-black leading-tight drop-shadow-md">
                        {slide.title}
                      </h3>
                      {slide.subtitle && <p className="g5-slide-location">{slide.subtitle}</p>}
                      {slide.meta && slide.meta.length > 0 && (
                        <div className="mt-2.5 flex flex-wrap gap-2 text-[11px] font-semibold text-white/90">
                          {slide.meta.slice(0, 2).map((m, i) => (
                            <span key={i} className="rounded bg-black/60 px-2 py-0.5">
                              {m.label}: <strong className="text-white">{m.value}</strong>
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
              );
            })}
          </div>
        </div>

        {showNavigation && (
          <>
            <button
              type="button"
              aria-label="Previous slide"
              onClick={() => nudge(-1)}
              className="absolute left-4 top-1/2 z-[200] -translate-y-1/2 rounded-full border border-[#dfe7f5] bg-white/90 p-2.5 text-[#0b1c30] shadow-lg backdrop-blur transition hover:bg-white hover:scale-110 active:scale-95"
            >
              <ChevronLeft className="size-5" />
            </button>
            <button
              type="button"
              aria-label="Next slide"
              onClick={() => nudge(1)}
              className="absolute right-4 top-1/2 z-[200] -translate-y-1/2 rounded-full border border-[#dfe7f5] bg-white/90 p-2.5 text-[#0b1c30] shadow-lg backdrop-blur transition hover:bg-white hover:scale-110 active:scale-95"
            >
              <ChevronRight className="size-5" />
            </button>
          </>
        )}
      </div>

      {showCaption && active?.title && (
        <div
          key={selected}
          className="mt-4 flex flex-col items-center px-6 text-center duration-300 animate-in fade-in"
        >
          {showCaptionDetails && <p className="text-[22px] font-black tracking-tight text-[#0b1c30]">
            {active.title}
          </p>}
          {showCaptionDetails && active.meta && active.meta.length > 0 && (
            <div className="mt-3 flex flex-wrap items-center justify-center gap-2 max-w-md">
              {active.meta.map((row, i) => (
                <div
                  key={i}
                  className="rounded-[10px] border border-[#dfe7f5] bg-white px-3 py-1.5 text-[12px] shadow-sm"
                >
                  <span className="text-[#8996a9] font-medium">{row.label}: </span>
                  <span className="font-bold text-[#0b1c30]">{row.value}</span>
                </div>
              ))}
            </div>
          )}
          {active.unitData && onSelectSlide && (
            <button
              type="button"
              onClick={() => onSelectSlide(active, selected)}
              className="mt-5 flex items-center gap-2 rounded-[14px] bg-zinc-900 text-white px-7 py-3 text-[14px] font-extrabold text-white shadow-[0_10px_25px_rgba(29,95,229,0.3)] transition hover:bg-zinc-800 hover:scale-105 active:scale-95"
            >
              <span>{bookNowText}</span>
              <ChevronRight className="size-4" />
            </button>
          )}
        </div>
      )}

      {showPagination && (
        <div className="mt-6 flex items-center justify-center gap-2">
          {slides.map((_, index) => (
            <button
              key={index}
              type="button"
              aria-label={`Go to slide ${index + 1}`}
              aria-current={index === selected}
              onClick={() => goTo(index)}
              className={cn(
                "h-2 rounded-full transition-all duration-300",
                index === selected ? "w-6 bg-zinc-900 text-white" : "w-2 bg-[#cbd5e1] hover:bg-[#94a3b8]",
              )}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export default CoverflowCarousel;
