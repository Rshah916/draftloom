import type { Box, MeasureLine } from './geometry';

export interface Point2D {
  x: number;
  y: number;
}

/**
 * Exact screen-to-world conversion at any zoom (e.g. 25%, 100%, 400%).
 */
export function screenToWorld(
  clientX: number,
  clientY: number,
  rectLeft: number,
  rectTop: number,
  panX: number,
  panY: number,
  zoom: number
): Point2D {
  const safeZoom = Math.max(0.05, zoom);
  return {
    x: (clientX - rectLeft - panX) / safeZoom,
    y: (clientY - rectTop - panY) / safeZoom
  };
}

/**
 * Computes an exact axis-aligned box from start and current world points,
 * working identically in any drag direction (SE, SW, NE, NW) and at any zoom.
 * - shift: constrains to a square (1:1 aspect ratio)
 * - alt: draws symmetrically from start center point
 */
export function computeBoxFromDrag(
  start: Point2D,
  current: Point2D,
  opts: { shift?: boolean; alt?: boolean } = {}
): Box {
  let dx = current.x - start.x;
  let dy = current.y - start.y;

  if (opts.shift) {
    const side = Math.max(Math.abs(dx), Math.abs(dy));
    dx = dx === 0 ? side : Math.sign(dx) * side;
    dy = dy === 0 ? side : Math.sign(dy) * side;
  }

  if (opts.alt) {
    const hw = Math.abs(dx);
    const hh = Math.abs(dy);
    return {
      x: start.x - hw,
      y: start.y - hh,
      width: hw * 2,
      height: hh * 2
    };
  }

  return {
    x: dx >= 0 ? start.x : start.x + dx,
    y: dy >= 0 ? start.y : start.y + dy,
    width: Math.abs(dx),
    height: Math.abs(dy)
  };
}

/**
 * Finalizes a box on mouse up: a single click (< 4 screen px movement at current zoom)
 * creates an exact default 100x100 box (or custom defaultW x defaultH for frames/sections).
 */
export function finalizeBoxFromDrag(
  start: Point2D,
  current: Point2D,
  zoom: number,
  opts: { shift?: boolean; alt?: boolean; defaultW?: number; defaultH?: number } = {}
): Box {
  const screenDist = Math.hypot(current.x - start.x, current.y - start.y) * Math.max(0.05, zoom);
  if (screenDist < 4) {
    const dw = opts.defaultW ?? 100;
    const dh = opts.defaultH ?? 100;
    return {
      x: Math.round(opts.alt ? start.x - dw / 2 : start.x),
      y: Math.round(opts.alt ? start.y - dh / 2 : start.y),
      width: dw,
      height: dh
    };
  }
  const box = computeBoxFromDrag(start, current, opts);
  return {
    x: Math.round(box.x),
    y: Math.round(box.y),
    width: Math.max(2, Math.round(box.width)),
    height: Math.max(2, Math.round(box.height))
  };
}

/**
 * Returns the 9 snap anchor points of a box: 4 corners, 4 edge midpoints, and center.
 */
export function getBoxSnapAnchors(box: Box): Point2D[] {
  const mx = box.x + box.width / 2;
  const my = box.y + box.height / 2;
  const rx = box.x + box.width;
  const by = box.y + box.height;
  return [
    { x: box.x, y: box.y },
    { x: mx, y: box.y },
    { x: rx, y: box.y },
    { x: box.x, y: my },
    { x: mx, y: my },
    { x: rx, y: my },
    { x: box.x, y: by },
    { x: mx, y: by },
    { x: rx, y: by }
  ];
}

/**
 * Snaps a point to the nearest shape edge midpoint, corner, or center within threshold.
 */
export function snapPointToShapes(
  pt: Point2D,
  boxes: Box[],
  threshold: number
): { x: number; y: number; snapped: boolean } {
  // Pass 1: Magnetic priority for corners, edge midpoints, and centers
  let bestAnchorDist = threshold + 0.001;
  let bestAnchor: Point2D | null = null;
  for (const b of boxes) {
    for (const c of getBoxSnapAnchors(b)) {
      const d = Math.hypot(c.x - pt.x, c.y - pt.y);
      if (d <= threshold && d < bestAnchorDist) {
        bestAnchorDist = d;
        bestAnchor = c;
      }
    }
  }
  if (bestAnchor) return { x: bestAnchor.x, y: bestAnchor.y, snapped: true };

  // Pass 2: Fall back to nearest point along any edge
  let bestEdgeDist = threshold + 0.001;
  let bestEdge: Point2D | null = null;
  for (const b of boxes) {
    const clampedX = Math.max(b.x, Math.min(b.x + b.width, pt.x));
    const clampedY = Math.max(b.y, Math.min(b.y + b.height, pt.y));
    const edgePts: Point2D[] = [
      { x: clampedX, y: b.y },
      { x: clampedX, y: b.y + b.height },
      { x: b.x, y: clampedY },
      { x: b.x + b.width, y: clampedY }
    ];
    for (const c of edgePts) {
      const d = Math.hypot(c.x - pt.x, c.y - pt.y);
      if (d <= threshold && d < bestEdgeDist) {
        bestEdgeDist = d;
        bestEdge = c;
      }
    }
  }
  return bestEdge ? { x: bestEdge.x, y: bestEdge.y, snapped: true } : { x: pt.x, y: pt.y, snapped: false };
}

/**
 * Computes a line endpoint with optional 45-degree Shift snapping and shape edge/center snapping.
 */
export function computeLineEndpoint(
  start: Point2D,
  rawEnd: Point2D,
  opts: { shift?: boolean; snapBoxes?: Box[]; snapThreshold?: number } = {}
): { x: number; y: number; snapped: boolean } {
  let ex = rawEnd.x;
  let ey = rawEnd.y;
  let snapped = false;

  if (opts.snapBoxes && opts.snapBoxes.length > 0 && opts.snapThreshold) {
    const s = snapPointToShapes(rawEnd, opts.snapBoxes, opts.snapThreshold);
    if (s.snapped) {
      ex = s.x;
      ey = s.y;
      snapped = true;
    }
  }

  if (opts.shift) {
    const dx = ex - start.x;
    const dy = ey - start.y;
    const len = Math.hypot(dx, dy);
    if (len > 0) {
      const angle = Math.atan2(dy, dx);
      const step = Math.PI / 4; // 45 degrees
      const snappedAngle = Math.round(angle / step) * step;
      ex = start.x + Math.cos(snappedAngle) * len;
      ey = start.y + Math.sin(snappedAngle) * len;
    }
  }

  return { x: ex, y: ey, snapped };
}

/**
 * Builds normalized regular polygon vertices inside a (width x height) box.
 */
export function getPolygonPoints(width: number, height: number, sides = 6): number[] {
  const n = Math.max(3, Math.round(sides));
  const cx = width / 2;
  const cy = height / 2;
  const rx = width / 2;
  const ry = height / 2;
  const pts: number[] = [];
  for (let i = 0; i < n; i++) {
    const theta = (Math.PI * 2 * i) / n - Math.PI / 2;
    pts.push(cx + rx * Math.cos(theta), cy + ry * Math.sin(theta));
  }
  return pts;
}

/**
 * Returns Konva dash array for strokeDash style.
 */
export function getStrokeDashArray(
  dash: 'solid' | 'dashed' | 'dotted' | undefined,
  strokeWidth: number
): number[] | undefined {
  const w = Math.max(1, strokeWidth);
  if (dash === 'dashed') return [w * 4, w * 2.5];
  if (dash === 'dotted') return [w, w * 2];
  return undefined;
}

/**
 * Finds nearest horizontal and vertical spacing measurements between a moving box
 * and visible neighboring shapes so spacing values appear automatically while dragging.
 */
export function computeDragSpacingLines(moving: Box, siblings: Box[]): MeasureLine[] {
  const lines: MeasureLine[] = [];
  let bestH: MeasureLine | null = null;
  let bestV: MeasureLine | null = null;

  for (const s of siblings) {
    const yOverlap = moving.y < s.y + s.height && moving.y + moving.height > s.y;
    if (yOverlap) {
      const midY = (Math.max(moving.y, s.y) + Math.min(moving.y + moving.height, s.y + s.height)) / 2;
      if (moving.x >= s.x + s.width) {
        const d = Math.round(moving.x - (s.x + s.width));
        if (d > 0 && d <= 400 && (!bestH || d < bestH.distance)) {
          bestH = { x1: s.x + s.width, y1: midY, x2: moving.x, y2: midY, distance: d };
        }
      } else if (s.x >= moving.x + moving.width) {
        const d = Math.round(s.x - (moving.x + moving.width));
        if (d > 0 && d <= 400 && (!bestH || d < bestH.distance)) {
          bestH = { x1: moving.x + moving.width, y1: midY, x2: s.x, y2: midY, distance: d };
        }
      }
    }

    const xOverlap = moving.x < s.x + s.width && moving.x + moving.width > s.x;
    if (xOverlap) {
      const midX = (Math.max(moving.x, s.x) + Math.min(moving.x + moving.width, s.x + s.width)) / 2;
      if (moving.y >= s.y + s.height) {
        const d = Math.round(moving.y - (s.y + s.height));
        if (d > 0 && d <= 400 && (!bestV || d < bestV.distance)) {
          bestV = { x1: midX, y1: s.y + s.height, x2: midX, y2: moving.y, distance: d };
        }
      } else if (s.y >= moving.y + moving.height) {
        const d = Math.round(s.y - (moving.y + moving.height));
        if (d > 0 && d <= 400 && (!bestV || d < bestV.distance)) {
          bestV = { x1: midX, y1: moving.y + moving.height, x2: midX, y2: s.y, distance: d };
        }
      }
    }
  }

  if (bestH) lines.push(bestH);
  if (bestV) lines.push(bestV);
  return lines;
}
