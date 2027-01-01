import { afterEach, describe, expect, it } from 'vitest';
import { computeAutoLayout } from '@/engine/autoLayout';
import { applyConstraintsOnParentResize } from '@/engine/constraints';
import { computeDistanceLines, computeSmartTidyPositions, alignNodes } from '@/engine/geometry';
import { generateHandoffSpec } from '@/engine/handoff';
import { NodeSpatialIndex } from '@/engine/spatialIndex';
import { serializeNodesToSvg } from '@/engine/svgExport';
import { DEFAULT_AUTO_LAYOUT, DEFAULT_CONSTRAINTS, type DesignNode } from '@/types/editor';
import { closeDatabase, openDatabase, type DatabaseContext } from '../electron/main/db/connection';
import { ensureDefaultWorkspace } from '../electron/main/db/repositories/workspaces';
import { createFile } from '../electron/main/db/repositories/files';
import { listSharedLibraries, publishSharedLibrary } from '../electron/main/db/repositories/libraries';

let dbCtx: DatabaseContext | null = null;
afterEach(() => {
  closeDatabase(dbCtx);
  dbCtx = null;
});

function mkNode(overrides: Partial<DesignNode>): DesignNode {
  return {
    id: overrides.id ?? 'n1',
    pageId: 'p1',
    parentId: null,
    childrenIds: [],
    type: 'rect',
    name: 'Node',
    x: 0,
    y: 0,
    width: 100,
    height: 40,
    rotation: 0,
    opacity: 1,
    visible: true,
    locked: false,
    fill: '#2563EB',
    fillOpacity: 1,
    stroke: 'transparent',
    strokeWidth: 0,
    cornerRadius: 8,
    clipContent: false,
    effects: [],
    text: '',
    fontFamily: 'Inter',
    fontSize: 16,
    fontWeight: 500,
    lineHeight: 1.4,
    letterSpacing: 0,
    textAlign: 'left',
    constraints: { ...DEFAULT_CONSTRAINTS },
    autoLayout: { ...DEFAULT_AUTO_LAYOUT },
    layoutGrids: [],
    absolutePosition: false,
    tokenBindings: {},
    exportPresets: [],
    ...overrides
  };
}

describe('Design Editor Engine', () => {
  it('computes horizontal auto layout with padding, gap, and hug sizing', () => {
    const c1 = mkNode({ id: 'c1', parentId: 'f1', width: 80, height: 40 });
    const c2 = mkNode({ id: 'c2', parentId: 'f1', width: 100, height: 60 });
    const frame = mkNode({
      id: 'f1',
      type: 'frame',
      width: 100,
      height: 100,
      childrenIds: ['c1', 'c2'],
      autoLayout: {
        ...DEFAULT_AUTO_LAYOUT,
        enabled: true,
        direction: 'horizontal',
        gap: 16,
        paddingTop: 12,
        paddingRight: 12,
        paddingBottom: 12,
        paddingLeft: 12,
        sizingH: 'hug',
        sizingV: 'hug'
      }
    });
    const map = { f1: frame, c1, c2 };
    const patches = computeAutoLayout(frame, map);
    const pc1 = patches.find((p) => p.id === 'c1')!;
    const pc2 = patches.find((p) => p.id === 'c2')!;
    const pf = patches.find((p) => p.id === 'f1')!;
    expect(pc1.x).toBe(12);
    expect(pc2.x).toBe(108); // 12 + 80 + 16
    expect(pf.width).toBe(220); // 12 + 80 + 16 + 100 + 12
    expect(pf.height).toBe(84); // 12 + 60 + 12
  });

  it('applies right & left-right constraints on parent resize', () => {
    const rightBtn = mkNode({
      id: 'btn',
      parentId: 'f',
      x: 280,
      y: 20,
      width: 80,
      height: 40,
      constraints: { horizontal: 'right', vertical: 'top' }
    });
    const stretch = mkNode({
      id: 'bar',
      parentId: 'f',
      x: 20,
      y: 80,
      width: 360,
      height: 40,
      constraints: { horizontal: 'left-right', vertical: 'bottom' }
    });
    const parent = mkNode({ id: 'f', type: 'frame', width: 400, height: 600, childrenIds: ['btn', 'bar'] });
    const patches = applyConstraintsOnParentResize(parent, 400, 600, 500, 700, {
      f: parent,
      btn: rightBtn,
      bar: stretch
    });
    expect(patches.find((p) => p.id === 'btn')?.x).toBe(380);
    expect(patches.find((p) => p.id === 'bar')?.width).toBe(460);
    expect(patches.find((p) => p.id === 'bar')?.y).toBe(180);
  });

  it('computes alignment, smart tidy-up, and distance measurements', () => {
    const a = mkNode({ id: 'a', x: 0, y: 0, width: 100, height: 50 });
    const b = mkNode({ id: 'b', x: 140, y: 12, width: 100, height: 50 });
    const aligned = alignNodes([a, b], 'top');
    expect(aligned.every((p) => p.y === 0)).toBe(true);

    const tidy = computeSmartTidyPositions([a, b], 16);
    expect(tidy[1].x).toBe(116);

    const lines = computeDistanceLines(
      { x: 0, y: 0, width: 100, height: 50 },
      { x: 140, y: 0, width: 100, height: 50 }
    );
    expect(lines.some((l) => l.distance === 40)).toBe(true);
  });

  it('indexes and culls 1,500 layers smoothly with rbush', () => {
    const map: Record<string, DesignNode> = {};
    for (let i = 0; i < 1500; i++) {
      const col = i % 50;
      const row = Math.floor(i / 50);
      map[`n_${i}`] = mkNode({ id: `n_${i}`, x: col * 200, y: row * 200, width: 120, height: 80 });
    }
    const idx = new NodeSpatialIndex();
    const start = performance.now();
    idx.rebuild(map, 'p1');
    const visible = idx.queryViewport(0, 0, 1440, 900, 100);
    const elapsed = performance.now() - start;
    expect(visible.size).toBeGreaterThan(10);
    expect(visible.size).toBeLessThan(200);
    expect(elapsed).toBeLessThan(150);
  });

  it('generates SVG markup and CSS/Tailwind handoff with variable mode resolution', () => {
    const node = mkNode({
      id: 'card',
      type: 'rect',
      x: 10,
      y: 20,
      width: 240,
      height: 120,
      cornerRadius: 12,
      tokenBindings: { fill: 'v1' }
    });
    const vars = [
      {
        id: 'v1',
        collection: 'Surface',
        name: 'card',
        type: 'color' as const,
        valuesByMode: { light: '#FFFFFF', dark: '#1E293B' }
      }
    ];
    const svg = serializeNodesToSvg([node], { card: node }, vars, 'dark');
    expect(svg).toContain('#1E293B');
    const spec = generateHandoffSpec(node, vars, 'dark');
    expect(spec.css).toContain('background-color: #1E293B;');
    expect(spec.tokenSummary[0].tokenName).toBe('Surface/card');
  });

  it('publishes and lists shared workspace libraries in SQLite', () => {
    dbCtx = openDatabase(':memory:');
    const ws = ensureDefaultWorkspace(dbCtx.db);
    const file = createFile(dbCtx.db, {
      workspaceId: ws.id,
      folderId: null,
      type: 'design',
      title: 'Core UI Kit'
    });
    const comp = mkNode({ id: 'cmp_root', type: 'component', name: 'Primary Button' });
    publishSharedLibrary(dbCtx.db, {
      workspaceId: ws.id,
      sourceFileId: file.id,
      name: 'Core UI Kit',
      payload: {
        components: [{ componentId: 'cmp_1', name: 'Primary Button', rootNode: comp, descendants: [] }],
        colorStyles: [{ id: 'cs_1', name: 'Brand', color: '#2563EB', opacity: 1 }],
        textStyles: [],
        variables: [],
        modes: [{ id: 'light', name: 'Light' }]
      }
    });
    const libs = listSharedLibraries(dbCtx.db, ws.id);
    expect(libs).toHaveLength(1);
    expect(libs[0].components[0].name).toBe('Primary Button');
  });
});
