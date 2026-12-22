"use client";

import { motion } from "framer-motion";
import {
  useState,
  useMemo,
  useRef,
  useEffect,
  type CSSProperties,
  type MouseEvent,
} from "react";
import { ChevronLeft, ChevronRight, Loader2 } from "lucide-react";
import { optimizeCloudinaryUrl } from "@/lib/utils";

interface ImageItem {
  id?: string;
  image?: { src?: string; alt?: string } | string;
  focusY?: number;
  text?: string;
}

interface TiltOptions {
  effect: "attract" | "repel";
  tiltLimit: number;
  scale: number;
}

interface ImageFlipProps {
  images: ImageItem[];
  fit: "cover" | "contain";
  rounded: number;
  transition: any;
  tilt: boolean;
  tiltOptions: TiltOptions;
  style?: CSSProperties;
  onClose?: () => void;
}

const DEFAULT_ITEMS: ImageItem[] = [
  {
    image: {
      src: "https://imagedelivery.net/IEUjvl3YUlxY-MrTpOAWDQ/12e8b0be-f114-4134-1ab7-53116bfc2800/w=800",
    },
    focusY: 50,
    text: "A beautiful capture of moments that last forever.",
  },
];

const DEFAULTS = {
  fit: "cover" as const,
  focusY: 50,
  rounded: 16,
  transition: {
    ease: "easeInOut",
    mass: 1,
    type: "tween",
    damping: 60,
    duration: 0.6,
    stiffness: 800,
  },
  tilt: true,
  tiltOptions: { scale: 105, effect: "repel" as const, tiltLimit: 15 },
};

const PERSPECTIVE = 900;

const srcOf = (image: any): string => {
  const raw = typeof image === "string" ? image : image?.src ?? "";
  return optimizeCloudinaryUrl(raw, 1400);
};

const focusOf = (item: ImageItem | undefined) =>
  Math.min(
    100,
    Math.max(
      0,
      typeof item?.focusY === "number" ? item.focusY : DEFAULTS.focusY
    )
  );

function __OriginkitBase_ImageFlip(props: Partial<ImageFlipProps>) {
  const {
    images,
    fit = DEFAULTS.fit,
    rounded = DEFAULTS.rounded,
    transition = DEFAULTS.transition,
    tilt = DEFAULTS.tilt,
    tiltOptions = DEFAULTS.tiltOptions,
    style,
    onClose,
  } = props;

  const items = useMemo(() => {
    const list = (images ?? []).filter((item) => srcOf(item?.image));
    return list.length ? list : DEFAULT_ITEMS;
  }, [images]);

  const tiltRef = useRef<HTMLDivElement | null>(null);
  const rectRef = useRef<DOMRect | null>(null);

  const effect = tiltOptions?.effect ?? DEFAULTS.tiltOptions.effect;
  const tiltLimit = tiltOptions?.tiltLimit ?? DEFAULTS.tiltOptions.tiltLimit;
  const scale = (tiltOptions?.scale ?? DEFAULTS.tiltOptions.scale) / 100;

  const [index, setIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [direction, setDirection] = useState(1);
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [imageLoaded, setImageLoaded] = useState(false);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const touchStartX = useRef<number | null>(null);

  // Touch swipe handling
  const onTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
  };

  const onTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return;
    const diff = e.changedTouches[0].clientX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(diff) > 40) {
      if (diff < 0) nextImage();
      else prevImage();
    }
  };


  const toggleFlip = () => setIsFlipped((prev) => !prev);

  const nextImage = (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (isTransitioning) return;
    setDirection(1);
    setIsTransitioning(true);
    setIsFlipped(false);
    setIndex((prev) => (prev + 1) % items.length);
  };

  const prevImage = (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (isTransitioning) return;
    setDirection(-1);
    setIsTransitioning(true);
    setIsFlipped(false);
    setIndex((prev) => (prev - 1 + items.length) % items.length);
  };

  // Preload adjacent optimized images for instantaneous flipping
  useEffect(() => {
    if (!items.length) return;
    const indicesToPreload = [
      (index + 1) % items.length,
      (index + 2) % items.length,
      (index - 1 + items.length) % items.length,
    ];
    const seen = new Set<string>([srcOf(items[index]?.image)]);
    for (const i of indicesToPreload) {
      const preloadSrc = srcOf(items[i]?.image);
      if (preloadSrc && !seen.has(preloadSrc)) {
        seen.add(preloadSrc);
        const img = new window.Image();
        img.decoding = "async";
        img.src = preloadSrc;
      }
    }
  }, [index, items]);

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        document.activeElement?.tagName === "INPUT" ||
        document.activeElement?.tagName === "TEXTAREA"
      ) {
        return;
      }
      
      if (e.key === "ArrowRight") {
        nextImage();
      } else if (e.key === "ArrowLeft") {
        prevImage();
      } else if (e.key === "Escape" && onClose) {
        onClose();
      }
    };
    
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [items.length, isTransitioning, onClose]);

  const onMouseEnter = () => {
    if (tiltRef.current) {
      rectRef.current = tiltRef.current.getBoundingClientRect();
    }
  };

  const onMove = (e: MouseEvent<HTMLDivElement>) => {
    const el = tiltRef.current;
    if (!tilt || !el) return;
    
    if (!rectRef.current) rectRef.current = el.getBoundingClientRect();
    const { width, height, top, left } = rectRef.current;
    
    const mult = effect === "repel" ? -1 : 1;
    const tiltX = ((e.clientY - top) / height - 0.5) * (tiltLimit * 2) * mult;
    const tiltY = ((e.clientX - left) / width - 0.5) * -(tiltLimit * 2) * mult;
    
    requestAnimationFrame(() => {
      if (tiltRef.current) {
        tiltRef.current.style.transform = `rotateX(${tiltX}deg) rotateY(${tiltY}deg) scale3d(${scale}, ${scale}, ${scale})`;
      }
    });
  };

  const onLeave = () => {
    rectRef.current = null;
    const el = tiltRef.current;
    if (!el) return;
    el.style.transform = `rotateX(0deg) rotateY(0deg) scale3d(1, 1, 1)`;
  };

  const currentItem = items[index];
  const src = srcOf(currentItem.image);
  const text = currentItem.text || "No description provided.";

  // Reset loading state when active image changes (unless already cached)
  useEffect(() => {
    if (imgRef.current?.complete && imgRef.current.naturalWidth > 0) {
      setImageLoaded(true);
    } else {
      setImageLoaded(false);
    }
  }, [src]);

  const faceStyle: CSSProperties = {
    position: "absolute",
    inset: 0,
    width: "100%",
    height: "100%",
    borderRadius: rounded,
    backfaceVisibility: "hidden",
    WebkitBackfaceVisibility: "hidden",
  };

  return (
    <div
      style={{
        ...style,
        position: "relative",
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        perspective: `${PERSPECTIVE}px`,
      }}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
    >

      {/* Progress Dots */}
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-2 z-20">
        {items.map((_, i) => (
          <button
            type="button"
            key={i}
            onClick={(e) => {
              e.stopPropagation();
              setDirection(i > index ? 1 : -1);
              setIndex(i);
              setIsFlipped(false);
            }}
            aria-label={`Go to image ${i + 1}`}
            aria-current={i === index ? "true" : undefined}
            className={`transition-all duration-300 rounded-full ${
              i === index 
                ? "w-1.5 h-1.5 bg-white shadow-[0_0_8px_rgba(255,255,255,0.8)]" 
                : "w-1 h-1 bg-white/40 hover:bg-white/80"
            }`}
          />
        ))}
      </div>

      {/* Navigation Arrows */}
      {items.length > 1 && (
        <>
          <button
            type="button"
            onClick={prevImage}
            data-track="gallery-prev-image"
            data-track-label="Gallery: Previous Image"
            data-track-section="gallery"
            className="absolute left-2 md:left-12 z-20 p-3 md:p-3 rounded-full bg-white/10 hover:bg-white/20 border border-white/10 text-white backdrop-blur-md transition-all active:scale-95 disabled:opacity-50 touch-manipulation min-w-[44px] min-h-[44px] flex items-center justify-center"
            disabled={isTransitioning}
            aria-label="Previous Image"
          >
            <ChevronLeft size={24} aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={nextImage}
            data-track="gallery-next-image"
            data-track-label="Gallery: Next Image"
            data-track-section="gallery"
            className="absolute right-2 md:right-12 z-20 p-3 md:p-3 rounded-full bg-white/10 hover:bg-white/20 border border-white/10 text-white backdrop-blur-md transition-all active:scale-95 disabled:opacity-50 touch-manipulation min-w-[44px] min-h-[44px] flex items-center justify-center"
            disabled={isTransitioning}
            aria-label="Next Image"
          >
            <ChevronRight size={24} aria-hidden="true" />
          </button>
        </>
      )}

      <div
        ref={tiltRef}
        role="button"
        tabIndex={0}
        data-track="gallery-flip-card"
        data-track-label="Gallery: Flip Image Card"
        data-track-section="gallery"
        aria-label={isFlipped ? "Show gallery image" : "Flip card to view caption"}
        aria-pressed={isFlipped}
        onMouseEnter={onMouseEnter}
        onMouseMove={onMove}
        onMouseLeave={onLeave}
        onClick={toggleFlip}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            toggleFlip();
          }
        }}
        style={{
          position: "relative",
          maxWidth: "85vw",
          maxHeight: "80vh",
          display: "flex",
          transformStyle: "preserve-3d",
          transition: "transform 0.2s ease-out",
          willChange: "transform",
          cursor: "pointer",
          zIndex: 10,
        }}
      >
        <motion.div
          animate={{ rotateY: isFlipped ? 180 : 0 }}
          transition={transition}
          style={{
            position: "relative",
            display: "flex",
            transformStyle: "preserve-3d",
          }}
        >
          {/* Front Face (Image) */}
          {!imageLoaded && (
            <div
              aria-hidden="true"
              style={{
                position: "absolute",
                inset: 0,
                minWidth: 260,
                minHeight: 260,
                borderRadius: rounded,
                backgroundColor: "rgba(255,255,255,0.04)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                pointerEvents: "none",
              }}
            >
              <Loader2 className="w-6 h-6 text-white/40 animate-spin" />
            </div>
          )}
          <motion.img
            ref={imgRef}
            key={src}
            initial={{ opacity: 0, scale: 0.97, x: direction > 0 ? 30 : -30 }}
            animate={{ opacity: imageLoaded ? 1 : 0, scale: 1, x: 0 }}
            transition={{ type: "spring", stiffness: 300, damping: 30, opacity: { duration: 0.25 } }}
            onLoad={() => setImageLoaded(true)}
            onError={() => setImageLoaded(true)}
            onAnimationComplete={() => setIsTransitioning(false)}
            src={src}
            alt={(typeof currentItem.image !== "string" && currentItem.image?.alt) || text || "Gallery Image"}
            decoding="async"
            fetchPriority="high"
            draggable={false}
            style={{
              borderRadius: rounded,
              backfaceVisibility: "hidden",
              WebkitBackfaceVisibility: "hidden",
              maxWidth: "100%",
              maxHeight: "80vh",
              minWidth: imageLoaded ? undefined : 260,
              minHeight: imageLoaded ? undefined : 260,
              objectFit: fit,
              objectPosition: fit === "cover" ? `center ${focusOf(currentItem)}%` : "center",
              userSelect: "none",
              boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.5)",
              display: "block",
            }}
          />



          {/* Back Face (Text) */}
          <div
            style={{
              ...faceStyle,
              transform: "rotateY(180deg)",
              backgroundColor: "#111111",
              backgroundImage: "linear-gradient(145deg, #1a1a1a, #0a0a0a)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: "2.5rem",
              textAlign: "center",
              color: "#f5f5f5",
              fontSize: "1.25rem",
              fontWeight: 500,
              lineHeight: 1.6,
              border: "1px solid rgba(255, 255, 255, 0.05)",
              boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.5)",
            }}
          >
            <p className="font-sans tracking-wide whitespace-pre-wrap">{text}</p>
          </div>
        </motion.div>
      </div>
    </div>
  );
}

const __originkitPresetProps = {
  images: [
    {
      image: {
        src: "https://imagedelivery.net/IEUjvl3YUlxY-MrTpOAWDQ/12e8b0be-f114-4134-1ab7-53116bfc2800/w=800",
      },
      focusY: 50,
      text: "A beautiful capture of moments that last forever. Every picture tells a story.",
    },
    {
      image: {
        src: "https://imagedelivery.net/IEUjvl3YUlxY-MrTpOAWDQ/08f4d1ae-43ca-4879-80f4-c1e7969eef00/w=800",
      },
      focusY: 50,
      text: "Sometimes, the simplest things are the most profound.",
    },
  ],
  fit: "contain" as const,
  rounded: 16,
  transition: {
    ease: "easeInOut",
    mass: 1,
    type: "tween",
    damping: 60,
    duration: 0.6,
    stiffness: 800,
  },
  tilt: true,
  tiltOptions: { scale: 105, effect: "repel" as const, tiltLimit: 15 },
};

export default function FlipGallery(props: Record<string, unknown>) {
  return <__OriginkitBase_ImageFlip {...__originkitPresetProps} {...props} />;
}
