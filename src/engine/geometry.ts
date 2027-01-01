import type { DesignNode } from '@/types/editor';

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface SnapGuide {
  orientation: 'vertical' | 'horizontal';
  position: number;
  start: number;
  end: number;
}

export interface MeasureLine {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  distance: number;
}

export function getWorldPosition(
  node: DesignNode,
  nodesById: Record<string, DesignNode>
): { x: number; y: number } {
  let x = node.x;
  let y = node.y;
  let pid = node.parentId;
  const seen = new Set<string>([node.id]);
  while (pid && !seen.has(pid)) {
    seen.add(pid);
    const parent = nodesById[pid];
    if (!parent) break;
    x += parent.x;
    y += parent.y;
    pid = parent.parentId;
  }
  return { x, y };
}

export function getWorldBox(node: DesignNode, nodesById: Record<string, DesignNode>): Box {
  const pos = getWorldPosition(node, nodesById);
  return { x: pos.x, y: pos.y, width: node.width, height: node.height };
}

export function getSelectionBounds(nodes: DesignNode[], nodesById: Record<string, DesignNode>): Box | null {
  if (nodes.length === 0) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const n of nodes) {
    const b = getWorldBox(n, nodesById);
    minX = Math.min(minX, b.x);
    minY = Math.min(minY, b.y);
    maxX = Math.max(maxX, b.x + b.width);
    maxY = Math.max(maxY, b.y + b.height);
  }
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
}

export function snapToGrid(value: number, gridSize: number): number {
  if (gridSize <= 1) return value;
  return Math.round(value / gridSize) * gridSize;
}

export function computeSnapGuides(
  movingBox: Box,
  candidates: Box[],
  threshold = 5
): { dx: number; dy: number; guides: SnapGuide[] } {
  const guides: SnapGuide[] = [];
  let bestDx = threshold + 1;
  let bestDy = threshold + 1;
  let snapX: { target: number; minY: number; maxY: number } | null = null;
  let snapY: { target: number; minX: number; maxX: number } | null = null;

  const mx = [movingBox.x, movingBox.x + movingBox.width / 2, movingBox.x + movingBox.width];
  const my = [movingBox.y, movingBox.y + movingBox.height / 2, movingBox.y + movingBox.height];

  for (const c of candidates) {
    const cx = [c.x, c.x + c.width / 2, c.x + c.width];
    const cy = [c.y, c.y + c.height / 2, c.y + c.height];

    for (const mv of mx) {
      for (const cv of cx) {
        const diff = cv - mv;
        if (Math.abs(diff) <= threshold && Math.abs(diff) < Math.abs(bestDx)) {
          bestDx = diff;
          snapX = {
            target: cv,
            minY: Math.min(movingBox.y, c.y),
            maxY: Math.max(movingBox.y + movingBox.height, c.y + c.height)
          };
        }
      }
    }

    for (const mv of my) {
      for (const cv of cy) {
        const diff = cv - mv;
        if (Math.abs(diff) <= threshold && Math.abs(diff) < Math.abs(bestDy)) {
          bestDy = diff;
          snapY = {
            target: cv,
            minX: Math.min(movingBox.x, c.x),
            maxX: Math.max(movingBox.x + movingBox.width, c.x + c.width)
          };
        }
      }
    }
  }

  const dx = Math.abs(bestDx) <= threshold ? bestDx : 0;
  const dy = Math.abs(bestDy) <= threshold ? bestDy : 0;
  if (dx !== 0 && snapX) {
    guides.push({ orientation: 'vertical', position: snapX.target, start: snapX.minY, end: snapX.maxY });
  }
  if (dy !== 0 && snapY) {
    guides.push({ orientation: 'horizontal', position: snapY.target, start: snapY.minX, end: snapY.maxX });
  }
  return { dx, dy, guides };
}

/**
 * Alt-hover distance measurement between a selected box and a target sibling or parent box.
 */
export function computeDistanceLines(source: Box, target: Box): MeasureLine[] {
  const lines: MeasureLine[] = [];
  const srcMidX = source.x + source.width / 2;
  const srcMidY = source.y + source.height / 2;

  const targetContainsSource =
    target.x <= source.x &&
    target.y <= source.y &&
    target.x + target.width >= source.x + source.width &&
    target.y + target.height >= source.y + source.height;

  if (targetContainsSource) {
    const left = Math.round(source.x - target.x);
    const right = Math.round(target.x + target.width - (source.x + source.width));
    const top = Math.round(source.y - target.y);
    const bottom = Math.round(target.y + target.height - (source.y + source.height));
    if (left > 0) lines.push({ x1: target.x, y1: srcMidY, x2: source.x, y2: srcMidY, distance: left });
    if (right > 0) lines.push({ x1: source.x + source.width, y1: srcMidY, x2: target.x + target.width, y2: srcMidY, distance: right });
    if (top > 0) lines.push({ x1: srcMidX, y1: target.y, x2: srcMidX, y2: source.y, distance: top });
    if (bottom > 0) lines.push({ x1: srcMidX, y1: source.y + source.height, x2: srcMidX, y2: target.y + target.height, distance: bottom });
    return lines;
  }

  // Horizontal gap
  if (source.x + source.width < target.x) {
    const d = Math.round(target.x - (source.x + source.width));
    lines.push({ x1: source.x + source.width, y1: srcMidY, x2: target.x, y2: srcMidY, distance: d });
  } else if (target.x + target.width < source.x) {
    const d = Math.round(source.x - (target.x + target.width));
    lines.push({ x1: target.x + target.width, y1: srcMidY, x2: source.x, y2: srcMidY, distance: d });
  }

  // Vertical gap
  if (source.y + source.height < target.y) {
    const d = Math.round(target.y - (source.y + source.height));
    lines.push({ x1: srcMidX, y1: source.y + source.height, x2: srcMidX, y2: target.y, distance: d });
  } else if (target.y + target.height < source.y) {
    const d = Math.round(source.y - (target.y + target.height));
    lines.push({ x1: srcMidX, y1: target.y + target.height, x2: srcMidX, y2: source.y, distance: d });
  }

  return lines;
}

/**
 * Smart Selection "Tidy Up": arranges selected nodes into a clean row/grid with uniform 8pt spacing.
 */
export function computeSmartTidyPositions(
  nodes: DesignNode[],
  gap = 16
): Array<{ id: string; x: number; y: number }> {
  if (nodes.length < 2) return [];
  const sorted = [...nodes].sort((a, b) => (Math.abs(a.y - b.y) < 24 ? a.x - b.x : a.y - b.y));
  const minX = Math.min(...nodes.map((n) => n.x));
  const minY = Math.min(...nodes.map((n) => n.y));
  const avgW = nodes.reduce((s, n) => s + n.width, 0) / nodes.length;
  const maxSpan = Math.max(...nodes.map((n) => n.x + n.width)) - minX;
  const cols = maxSpan > avgW * 1.8 ? Math.max(2, Math.round(Math.sqrt(nodes.length))) : nodes.length;

  const updates: Array<{ id: string; x: number; y: number }> = [];
  let cursorX = minX;
  let cursorY = minY;
  let rowMaxH = 0;

  sorted.forEach((n, idx) => {
    const col = idx % cols;
    if (col === 0 && idx > 0) {
      cursorX = minX;
      cursorY += rowMaxH + gap;
      rowMaxH = 0;
    }
    updates.push({ id: n.id, x: Math.round(cursorX), y: Math.round(cursorY) });
    cursorX += n.width + gap;
    rowMaxH = Math.max(rowMaxH, n.height);
  });

  return updates;
}

export function alignNodes(
  nodes: DesignNode[],
  mode: 'left' | 'center-h' | 'right' | 'top' | 'center-v' | 'bottom'
): Array<{ id: string; x: number; y: number }> {
  if (nodes.length < 2) return [];
  const minX = Math.min(...nodes.map((n) => n.x));
  const maxX = Math.max(...nodes.map((n) => n.x + n.width));
  const minY = Math.min(...nodes.map((n) => n.y));
  const maxY = Math.max(...nodes.map((n) => n.y + n.height));
  const midX = (minX + maxX) / 2;
  const midY = (minY + maxY) / 2;

  return nodes.map((n) => {
    switch (mode) {
      case 'left':
        return { id: n.id, x: minX, y: n.y };
      case 'center-h':
        return { id: n.id, x: midX - n.width / 2, y: n.y };
      case 'right':
        return { id: n.id, x: maxX - n.width, y: n.y };
      case 'top':
        return { id: n.id, x: n.x, y: minY };
      case 'center-v':
        return { id: n.id, x: n.x, y: midY - n.height / 2 };
      case 'bottom':
        return { id: n.id, x: n.x, y: maxY - n.height };
    }
  });
}

export function distributeNodes(
  nodes: DesignNode[],
  axis: 'horizontal' | 'vertical'
): Array<{ id: string; x: number; y: number }> {
  if (nodes.length < 3) return [];
  if (axis === 'horizontal') {
    const sorted = [...nodes].sort((a, b) => a.x - b.x);
    const first = sorted[0];
    const last = sorted[sorted.length - 1];
    const totalW = sorted.reduce((s, n) => s + n.width, 0);
    const span = last.x + last.width - first.x;
    const gap = (span - totalW) / (sorted.length - 1);
    let cursor = first.x;
    return sorted.map((n) => {
      const x = Math.round(cursor);
      cursor += n.width + gap;
      return { id: n.id, x, y: n.y };
    });
  }
  const sorted = [...nodes].sort((a, b) => a.y - b.y);
  const first = sorted[0];
  const last = sorted[sorted.length - 1];
  const totalH = sorted.reduce((s, n) => s + n.height, 0);
  const span = last.y + last.height - first.y;
  const gap = (span - totalH) / (sorted.length - 1);
  let cursor = first.y;
  return sorted.map((n) => {
    const y = Math.round(cursor);
    cursor += n.height + gap;
    return { id: n.id, x: n.x, y };
  });
}
