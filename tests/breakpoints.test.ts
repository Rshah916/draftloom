import { describe, expect, it } from 'vitest';
import {
  applyPatchWithBreakpoints,
  buildResponsiveBreakpointSet,
  resetBreakpointOverride
} from '@/engine/breakpoints';
import type { DesignNode } from '@/types/editor';

describe('responsive breakpoints inheritance engine', () => {
  const makeSequencedId = () => {
    let i = 0;
    return (prefix: string) => `${prefix}_${++i}`;
  };

  function setupMap(): Record<string, DesignNode> {
    const nodes = buildResponsiveBreakpointSet('pg_1', makeSequencedId());
    const map: Record<string, DesignNode> = {};
    for (const n of nodes) map[n.id] = n;
    return map;
  }

  it('creates Desktop, Tablet, and Phone frames side by side with linked children', () => {
    const map = setupMap();
    const roots = Object.values(map).filter((n) => n.parentId === null);
    expect(roots).toHaveLength(3);

    const desktop = roots.find((r) => r.breakpointRole === 'desktop')!;
    const tablet = roots.find((r) => r.breakpointRole === 'tablet')!;
    const phone = roots.find((r) => r.breakpointRole === 'phone')!;

    expect(desktop.width).toBe(1440);
    expect(tablet.width).toBe(768);
    expect(phone.width).toBe(390);
    expect(desktop.x).toBeLessThan(tablet.x);
    expect(tablet.x).toBeLessThan(phone.x);
    expect(tablet.sourceNodeId).toBe(desktop.id);
    expect(phone.sourceNodeId).toBe(desktop.id);
  });

  it('cascades Desktop edits down to Tablet and Phone unless overridden', () => {
    const map = setupMap();
    const dTitle = Object.values(map).find((n) => !n.sourceNodeId && n.name === 'Hero Headline')!;
    const linked = Object.values(map).filter((n) => n.sourceNodeId === dTitle.id);
    expect(linked).toHaveLength(2);
    const phoneTitle = linked.find((n) => map[n.parentId!]?.breakpointRole === 'phone')!;
    const tabletTitle = linked.find((n) => map[n.parentId!]?.breakpointRole === 'tablet')!;

    // Override fill on Phone only
    const phonePatch = applyPatchWithBreakpoints(map, phoneTitle.id, { fill: '#DC2626' });
    Object.assign(map, phonePatch);
    expect(map[phoneTitle.id].overrides).toContain('fill');

    // Now edit fill AND text on Desktop
    const deskPatch = applyPatchWithBreakpoints(map, dTitle.id, {
      fill: '#1D4ED8',
      text: 'Updated headline'
    });
    Object.assign(map, deskPatch);

    // Tablet inherits BOTH fill and text
    expect(map[tabletTitle.id].fill).toBe('#1D4ED8');
    expect(map[tabletTitle.id].text).toBe('Updated headline');

    // Phone keeps its overridden fill, yet still inherits text
    expect(map[phoneTitle.id].fill).toBe('#DC2626');
    expect(map[phoneTitle.id].text).toBe('Updated headline');
  });

  it('resets a single overridden property or all overrides back to Desktop master', () => {
    const map = setupMap();
    const dBtn = Object.values(map).find((n) => !n.sourceNodeId && n.name === 'Primary Button')!;
    const phoneBtn = Object.values(map).find(
      (n) => n.sourceNodeId === dBtn.id && map[n.parentId!]?.breakpointRole === 'phone'
    )!;

    Object.assign(map, applyPatchWithBreakpoints(map, phoneBtn.id, { fill: '#059669' }));
    expect(map[phoneBtn.id].fill).toBe('#059669');
    expect(map[phoneBtn.id].overrides).toContain('fill');

    const restoredFill = resetBreakpointOverride(map, phoneBtn.id, 'fill')!;
    expect(restoredFill.fill).toBe(dBtn.fill);
    expect(restoredFill.overrides).not.toContain('fill');

    const restoredAll = resetBreakpointOverride(map, phoneBtn.id)!;
    expect(restoredAll.overrides).toEqual([]);
    expect(restoredAll.width).toBe(dBtn.width);
  });
});
