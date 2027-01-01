import { describe, expect, it } from 'vitest';
import {
  computeBoxFromDrag,
  computeDragSpacingLines,
  computeLineEndpoint,
  finalizeBoxFromDrag,
  getPolygonPoints,
  screenToWorld,
  snapPointToShapes
} from '@/engine/drawing';

describe('drawing math verified at 25%, 100%, and 400% zoom', () => {
  const zooms = [0.25, 1.0, 4.0];

  it('tracks exact box cursor coordinates in all 4 drag directions at every zoom', () => {
    for (const zoom of zooms) {
      const panX = 120;
      const panY = -40;
      const startScreen = { x: 200, y: 200 };
      const startWorld = screenToWorld(startScreen.x, startScreen.y, 0, 0, panX, panY, zoom);

      const deltas = [
        { dx: 120, dy: 80 },   // SE
        { dx: -120, dy: 80 },  // SW
        { dx: 120, dy: -80 },  // NE
        { dx: -120, dy: -80 }  // NW
      ];

      for (const { dx, dy } of deltas) {
        const curWorld = screenToWorld(startScreen.x + dx, startScreen.y + dy, 0, 0, panX, panY, zoom);
        const box = computeBoxFromDrag(startWorld, curWorld);
        expect(box.width).toBeCloseTo(Math.abs(dx) / zoom, 5);
        expect(box.height).toBeCloseTo(Math.abs(dy) / zoom, 5);
        expect(box.x).toBeCloseTo(Math.min(startWorld.x, curWorld.x), 5);
        expect(box.y).toBeCloseTo(Math.min(startWorld.y, curWorld.y), 5);
      }
    }
  });

  it('supports Shift=square and Alt=draw-from-center modifiers cleanly', () => {
    const start = { x: 100, y: 100 };
    const cur = { x: 220, y: 160 };

    const sq = computeBoxFromDrag(start, cur, { shift: true });
    expect(sq.width).toBe(120);
    expect(sq.height).toBe(120);
    expect(sq.x).toBe(100);
    expect(sq.y).toBe(100);

    const centered = computeBoxFromDrag(start, cur, { alt: true });
    expect(centered.x).toBe(-20);
    expect(centered.y).toBe(40);
    expect(centered.width).toBe(240);
    expect(centered.height).toBe(120);

    const sqCentered = computeBoxFromDrag(start, cur, { shift: true, alt: true });
    expect(sqCentered.width).toBe(240);
    expect(sqCentered.height).toBe(240);
    expect(sqCentered.x).toBe(-20);
    expect(sqCentered.y).toBe(-20);
  });

  it('creates an exact 100x100 box on single click at 25%, 100%, and 400% zoom', () => {
    for (const zoom of zooms) {
      const start = { x: 300, y: 200 };
      // Tiny 2 screen-px jitter counts as single click regardless of zoom
      const cur = { x: 300 + 2 / zoom, y: 200 + 1 / zoom };
      const box = finalizeBoxFromDrag(start, cur, zoom);
      expect(box.width).toBe(100);
      expect(box.height).toBe(100);
      expect(box.x).toBe(300);
      expect(box.y).toBe(200);
    }
  });

  it('snaps lines to 45-degree increments with Shift and to shape edges/centers', () => {
    const diag = computeLineEndpoint({ x: 0, y: 0 }, { x: 100, y: 88 }, { shift: true });
    expect(Math.abs(diag.x - diag.y)).toBeLessThan(0.01);

    const targetBox = { x: 100, y: 100, width: 200, height: 100 };
    // Near right edge midpoint (300, 150)
    const snapMid = snapPointToShapes({ x: 297, y: 152 }, [targetBox], 8);
    expect(snapMid.snapped).toBe(true);
    expect(snapMid.x).toBe(300);
    expect(snapMid.y).toBe(150);

    // Near center (200, 150)
    const snapCenter = snapPointToShapes({ x: 203, y: 147 }, [targetBox], 8);
    expect(snapCenter.snapped).toBe(true);
    expect(snapCenter.x).toBe(200);
    expect(snapCenter.y).toBe(150);
  });

  it('generates valid polygon vertices and drag spacing measurements', () => {
    const hex = getPolygonPoints(100, 100, 6);
    expect(hex).toHaveLength(12); // 6 vertices * (x, y)

    const spacing = computeDragSpacingLines(
      { x: 240, y: 100, width: 100, height: 100 },
      [{ x: 100, y: 100, width: 100, height: 100 }]
    );
    expect(spacing).toHaveLength(1);
    expect(spacing[0].distance).toBe(40);
  });
});
