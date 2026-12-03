// Dot Cursor — Originkit

"use client";

import * as React from "react";
import { useEffect, useRef } from "react";

export type DotCursorProps = {
  label?: boolean;
  labelText?: string;
  labelColor?: string;
  labelFont?: React.CSSProperties;
  headColor?: string;
  trailColor?: string;
  size?: number;
  trailLength?: number;
  trailThickness?: number;
  style?: React.CSSProperties;
};

const DEFAULT_LABEL_FONT: React.CSSProperties = {
  fontFamily: "Inter, sans-serif",
  fontWeight: 400,
  fontSize: "48px",
  lineHeight: "1.5em",
  letterSpacing: "0em",
  textAlign: "left",
};

const FOLLOW_TAU = 0.01;
const SNAPPINESS = 10;
const BORDER_WIDTH = 2;
const HOVER_SCALE = 3.3;

const DEFAULTS = {
  label: false,
  labelText: "",
  labelColor: "#FFFFFF",
  headColor: "#FFFFFF",
  trailColor: "#FF2D8D",
  size: 16,
  trailLength: 8,
  trailThickness: 10,
};

function withAlpha(input: string, alpha: number) {
  const a = Math.max(0, Math.min(1, alpha));
  if (typeof input !== "string") return `rgba(0,0,0,${a})`;
  const s = input.trim();

  const hex = s.match(/^#([0-9a-f]{3,8})$/i);
  if (hex) {
    let h = hex[1];
    if (h.length === 3 || h.length === 4) {
      h = h
        .split("")
        .map((c) => c + c)
        .join("");
    }
    const n = parseInt(h.slice(0, 6), 16);
    if (!Number.isFinite(n)) return `rgba(0,0,0,${a})`;
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
  }

  const rgb = s.match(/^rgba?\(([^)]+)\)/i);
  if (rgb) {
    const parts = rgb[1].split(",").map((v) => parseFloat(v));
    if (parts.length >= 3 && parts.slice(0, 3).every(Number.isFinite)) {
      return `rgba(${parts[0]},${parts[1]},${parts[2]},${a})`;
    }
  }
  return `rgba(0,0,0,${a})`;
}

const HIDE_SELECTOR = '[aria-label~="trail{hide}"],[data-framer-name~="trail{hide}"]';
const LINK_SELECTOR = '[aria-label~="trail{link}"],[data-framer-name~="trail{link}"]';
const RING_SELECTOR = 'a,button,[role="button"],input,textarea,select';

function OriginkitBaseDotCursor(props: DotCursorProps) {
  const {
    headColor = DEFAULTS.headColor,
    trailColor = DEFAULTS.trailColor,
    size = DEFAULTS.size,
    trailLength = DEFAULTS.trailLength,
    trailThickness = DEFAULTS.trailThickness,
    label = DEFAULTS.label,
    labelText = DEFAULTS.labelText,
    labelColor = DEFAULTS.labelColor,
    style,
  } = props;

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);

  const live = useRef({
    headColor,
    trailColor,
    size,
    trailLength,
    trailThickness,
  });

  const wakeRef = useRef<() => void>(() => {});

  useEffect(() => {
    live.current = {
      headColor,
      trailColor,
      size,
      trailLength,
      trailThickness,
    };
    wakeRef.current();
  }, [headColor, trailColor, size, trailLength, trailThickness]);

  const labelFont = { ...DEFAULT_LABEL_FONT, ...props.labelFont };

  useEffect(() => {
    const canvas = canvasRef.current;
    const host = frameRef.current;
    if (!canvas || !host) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let w = 1;
    let h = 1;
    let cachedRect: DOMRect | null = null;
    let cachedSx = 1;
    let cachedSy = 1;
    let rectDirty = true;
    let disposed = false;

    const refreshHostRect = () => {
      const rect = host.getBoundingClientRect();
      cachedRect = rect;
      cachedSx = rect.width > 0 ? host.clientWidth / rect.width : 1;
      cachedSy = rect.height > 0 ? host.clientHeight / rect.height : 1;
      rectDirty = false;
    };

    const localize = (clientX: number, clientY: number) => {
      if (rectDirty || !cachedRect) refreshHostRect();
      const rect = cachedRect!;
      return {
        x: (clientX - rect.left) * cachedSx,
        y: (clientY - rect.top) * cachedSy,
        over:
          clientX >= rect.left &&
          clientX <= rect.right &&
          clientY >= rect.top &&
          clientY <= rect.bottom,
      };
    };

    const previousCursor = document.documentElement.style.cursor;
    let cursorHidden = false;
    const hideNativeCursor = (hide: boolean) => {
      if (hide === cursorHidden) return;
      cursorHidden = hide;
      document.documentElement.style.cursor = hide ? "none" : previousCursor;
    };

    let ballX = 0;
    let ballY = 0;
    let targetX = 0;
    let targetY = 0;

    let radius = live.current.size / 2;
    let fillOpacity = 1;
    let strokeOpacity = 0;
    let lineOpacity = 0;
    let lineWidth = 0;
    let lineTargetWidth = 0;

    type Point = { x: number; y: number; age: number };
    let points: Point[] = [];

    let hitDirty = true;
    let overHide = false;
    let overRing = false;
    let linkEl: Element | null = null;
    let seeded = false;
    let inside = false;
    let hitX = 0;
    let hitY = 0;
    let hasInkOnCanvas = false;

    let raf = 0;
    let last = performance.now();

    const startLoop = () => {
      if (disposed || raf !== 0) return;
      if (typeof document !== "undefined" && document.hidden) return;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    };

    const stopLoop = () => {
      if (raf !== 0) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = Math.max(1, host.clientWidth);
      h = Math.max(1, host.clientHeight);
      canvas.width = Math.max(1, Math.floor(w * dpr));
      canvas.height = Math.max(1, Math.floor(h * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      rectDirty = true;
      hasInkOnCanvas = true;
      if (seeded) startLoop();
    };
    resize();

    wakeRef.current = () => {
      if (seeded) startLoop();
    };

    const seedAt = (x: number, y: number) => {
      seeded = true;
      targetX = x;
      targetY = y;
      ballX = x;
      ballY = y;
      canvas.style.opacity = "1";
      points = [];
    };

    const exitTo = (x: number, y: number) => {
      if (seeded && inside) {
        const gapX = x - ballX;
        const gapY = y - ballY;
        const gap = Math.hypot(gapX, gapY);
        if (gap > 1) {
          const steps = Math.min(32, Math.ceil(gap / 8));
          for (let i = 1; i <= steps; i++) {
            const t = i / steps;
            points.push({
              x: ballX + gapX * t,
              y: ballY + gapY * t,
              age: 0,
            });
          }
        }
        ballX = x;
        ballY = y;
        targetX = x;
        targetY = y;
      }
      inside = false;
      hitDirty = false;
      hideNativeCursor(false);
      if (seeded) startLoop();
    };

    const onMove = (e: PointerEvent) => {
      const pt = localize(e.clientX, e.clientY);
      if (!pt.over) {
        if (inside) exitTo(pt.x, pt.y);
        return;
      }
      if (!seeded || !inside) seedAt(pt.x, pt.y);
      targetX = pt.x;
      targetY = pt.y;
      hitX = e.clientX;
      hitY = e.clientY;
      inside = true;
      hitDirty = true;
      hideNativeCursor(true);
      startLoop();
    };

    const onWindowLeave = () => {
      if (inside) exitTo(targetX, targetY);
    };

    const onScroll = () => {
      rectDirty = true;
      if (seeded && inside) {
        hitDirty = true;
        startLoop();
      }
    };

    const onVisibility = () => {
      if (document.hidden) {
        stopLoop();
      } else if (seeded && (inside || points.length > 0)) {
        startLoop();
      }
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true, capture: true });
    document.documentElement.addEventListener("pointerleave", onWindowLeave);
    document.addEventListener("visibilitychange", onVisibility);

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(resize);
      ro.observe(host);
    }
    window.addEventListener("resize", resize);

    const frame = (now: number) => {
      raf = 0;
      if (disposed || document.hidden || !seeded) {
        return;
      }

      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;
      const p = live.current;

      if (hasInkOnCanvas) {
        ctx.clearRect(0, 0, w, h);
        hasInkOnCanvas = false;
      }

      const followEase = 1 - Math.exp(-dt / FOLLOW_TAU);
      ballX += (targetX - ballX) * followEase;
      ballY += (targetY - ballY) * followEase;

      if (hitDirty) {
        const el = document.elementFromPoint(hitX, hitY);
        overHide = !!el?.closest(HIDE_SELECTOR);
        linkEl = el?.closest(LINK_SELECTOR) ?? null;
        overRing = !!el?.closest(RING_SELECTOR);
        hitDirty = false;
      }

      if (overHide) {
        points = [];
        return;
      }

      const isLink = !!linkEl;
      const trailMs = p.trailLength * 40;

      if (!isLink) {
        if (inside) points.push({ x: ballX, y: ballY, age: 0 });
        for (const pt of points) pt.age += dt * 1000;
        points = points.filter((pt) => pt.age < trailMs);

        const n = points.length;
        if (n > 1) {
          const maxHalf = Math.max(0.5, ((p.trailThickness / 20) * p.size) / 2);

          const lx: number[] = [];
          const ly: number[] = [];
          const rx: number[] = [];
          const ry: number[] = [];

          let nx = 0;
          let ny = 0;
          for (let i = 0; i < n; i++) {
            const prev = points[Math.max(0, i - 1)];
            const next = points[Math.min(n - 1, i + 1)];
            const dx = next.x - prev.x;
            const dy = next.y - prev.y;
            const len = Math.hypot(dx, dy);
            if (len > 0.0001) {
              nx = -dy / len;
              ny = dx / len;
            }
            const t = Math.max(0, Math.min(1, 1 - points[i].age / trailMs));
            const half = maxHalf * t;
            lx.push(points[i].x + nx * half);
            ly.push(points[i].y + ny * half);
            rx.push(points[i].x - nx * half);
            ry.push(points[i].y - ny * half);
          }

          ctx.beginPath();
          ctx.moveTo(lx[0], ly[0]);
          for (let i = 1; i < n; i++) ctx.lineTo(lx[i], ly[i]);
          for (let i = n - 1; i >= 0; i--) ctx.lineTo(rx[i], ry[i]);
          ctx.closePath();
          ctx.fillStyle = p.trailColor;
          ctx.fill();
          hasInkOnCanvas = true;
        }
      } else {
        points = [];
      }

      let link: { left: number; width: number; bottom: number } | null = null;
      if (linkEl) {
        const r = linkEl.getBoundingClientRect();
        const topLeft = localize(r.left, r.top);
        const bottomRight = localize(r.right, r.bottom);
        link = {
          left: topLeft.x,
          width: bottomRight.x - topLeft.x,
          bottom: bottomRight.y,
        };
        ballX = link.left + link.width / 2;
        ballY = link.bottom;
        lineTargetWidth = link.width;
      } else {
        lineTargetWidth = 0;
      }

      const ease = 1 - Math.exp(-dt * (SNAPPINESS * 1.5));
      const targetRadius = overRing || isLink ? (p.size * HOVER_SCALE) / 2 : p.size / 2;
      const targetFill = overRing || isLink ? 0 : 1;
      const targetStroke = overRing && !isLink ? 1 : 0;
      const targetLine = isLink ? 1 : 0;
      radius += (targetRadius - radius) * ease;
      fillOpacity += (targetFill - fillOpacity) * ease;
      strokeOpacity += (targetStroke - strokeOpacity) * ease;
      lineOpacity += (targetLine - lineOpacity) * ease;
      lineWidth += (lineTargetWidth - lineWidth) * ease;

      if (!inside) {
        if (points.length > 0) {
          raf = requestAnimationFrame(frame);
        }
        return;
      }

      if (isLink && link && lineOpacity > 0.01) {
        const y = link.bottom + 1;
        const startX = link.left + (link.width - lineWidth) / 2;
        ctx.beginPath();
        ctx.moveTo(startX, y);
        ctx.lineTo(startX + lineWidth, y);
        ctx.strokeStyle = withAlpha(p.headColor, lineOpacity);
        ctx.lineWidth = BORDER_WIDTH;
        ctx.lineCap = "round";
        ctx.stroke();
        hasInkOnCanvas = true;
      } else {
        ctx.beginPath();
        ctx.arc(ballX, ballY, Math.max(0.5, radius), 0, Math.PI * 2);
        if (strokeOpacity > 0.01) {
          ctx.strokeStyle = withAlpha(p.headColor, strokeOpacity);
          ctx.lineWidth = BORDER_WIDTH;
          ctx.stroke();
          hasInkOnCanvas = true;
        }
        if (fillOpacity > 0.01) {
          ctx.fillStyle = withAlpha(p.headColor, fillOpacity);
          ctx.fill();
          hasInkOnCanvas = true;
        }
      }

      // Pause RAF completely once dot & trail have converged to a static resting state
      const trailSettled = points.length <= 1;
      const atRest =
        trailSettled &&
        Math.abs(targetX - ballX) < 0.01 &&
        Math.abs(targetY - ballY) < 0.01 &&
        Math.abs(targetRadius - radius) < 0.01 &&
        Math.abs(targetFill - fillOpacity) < 0.002 &&
        Math.abs(targetStroke - strokeOpacity) < 0.002 &&
        Math.abs(targetLine - lineOpacity) < 0.002 &&
        Math.abs(lineTargetWidth - lineWidth) < 0.01;

      if (!atRest) {
        raf = requestAnimationFrame(frame);
      } else {
        points = [];
      }
    };

    return () => {
      disposed = true;
      wakeRef.current = () => {};
      stopLoop();
      hideNativeCursor(false);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("scroll", onScroll, { capture: true });
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", onVisibility);
      ro?.disconnect();
      document.documentElement.removeEventListener("pointerleave", onWindowLeave);
    };
  }, []);

  const labelNode =
    label && labelText ? (
      <div
        style={{
          position: "absolute",
          left: "50%",
          top: "50%",
          transform: "translate(-50%, -50%)",
          whiteSpace: "pre",
          pointerEvents: "none",
          userSelect: "none",
          ...labelFont,
          color: labelColor,
        }}
      >
        {labelText}
      </div>
    ) : null;

  return (
    <div
      ref={frameRef}
      aria-hidden="true"
      style={{
        position: "relative",
        width: "100%",
        height: "100%",
        overflow: "hidden",
        pointerEvents: "none",
        ...style,
      }}
    >
      {labelNode}
      <canvas
        ref={canvasRef}
        style={{
          position: "absolute",
          inset: 0,
          width: "100%",
          height: "100%",
          display: "block",
          opacity: 0,
          pointerEvents: "none",
        }}
      />
    </div>
  );
}

const originkitPresetProps: DotCursorProps = {
  headColor: "#FFFFFF",
  trailColor: "#FF2D8D",
  size: 16,
  trailLength: 8,
  trailThickness: 10,
  label: false,
  labelText: "",
  labelColor: "#FFFFFF",
  labelFont: {
    fontFamily: "Inter, sans-serif",
    fontWeight: 400,
    fontSize: "48px",
    lineHeight: "1.5em",
    letterSpacing: "0em",
  },
};

export default function DotCursor(props: DotCursorProps) {
  return <OriginkitBaseDotCursor {...originkitPresetProps} {...props} />;
}
