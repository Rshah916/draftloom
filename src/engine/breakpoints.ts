import {
  DEFAULT_AUTO_LAYOUT,
  DEFAULT_CONSTRAINTS,
  type DesignNode
} from '@/types/editor';

export type BreakpointRole = 'desktop' | 'tablet' | 'phone';

export interface BreakpointSpec {
  role: BreakpointRole;
  label: string;
  width: number;
  height: number;
  x: number;
  y: number;
}

export const BREAKPOINT_SPECS: Record<BreakpointRole, BreakpointSpec> = {
  desktop: { role: 'desktop', label: 'Desktop', width: 1440, height: 900, x: 0, y: 0 },
  tablet: { role: 'tablet', label: 'Tablet', width: 768, height: 1024, x: 1520, y: 0 },
  phone: { role: 'phone', label: 'Phone', width: 390, height: 844, x: 2368, y: 0 }
};

/**
 * Node properties that automatically cascade from Desktop to linked Tablet/Phone
 * layers unless explicitly overridden on the target breakpoint node.
 */
export const INHERITABLE_BREAKPOINT_PROPS: ReadonlyArray<keyof DesignNode> = [
  'fill',
  'fillOpacity',
  'stroke',
  'strokeWidth',
  'cornerRadius',
  'opacity',
  'visible',
  'text',
  'fontFamily',
  'fontSize',
  'fontWeight',
  'lineHeight',
  'letterSpacing',
  'textAlign',
  'x',
  'y',
  'width',
  'height',
  'effects'
];

const INHERITABLE_SET = new Set<string>(INHERITABLE_BREAKPOINT_PROPS);

export function isBreakpointFrame(node: DesignNode | undefined): boolean {
  return Boolean(node && node.type === 'frame' && node.breakpointRole && node.breakpointGroupId);
}

/**
 * Applies a patch to a target node AND:
 * - If editing a Desktop-linked master node: cascades every inheritable changed key
 *   to all Tablet/Phone linked children that do NOT list that key in `overrides`.
 * - If editing a Tablet/Phone linked child node: records changed inheritable keys
 *   inside `overrides` so future Desktop updates leave those overrides untouched.
 */
export function applyPatchWithBreakpoints(
  nodesById: Record<string, DesignNode>,
  nodeId: string,
  patch: Partial<DesignNode>
): Record<string, DesignNode> {
  const target = nodesById[nodeId];
  if (!target) return {};

  const updated: Record<string, DesignNode> = {};
  const nextOverrides = new Set<string>(target.overrides ?? []);
  const changedInheritableKeys: Array<keyof DesignNode> = [];

  for (const key of Object.keys(patch) as Array<keyof DesignNode>) {
    if (key === 'overrides' || key === 'id' || key === 'parentId' || key === 'childrenIds') continue;
    if (INHERITABLE_SET.has(key) && JSON.stringify(target[key]) !== JSON.stringify(patch[key])) {
      changedInheritableKeys.push(key);
      if (target.sourceNodeId) {
        nextOverrides.add(key);
      }
    }
  }

  const nextTarget: DesignNode = {
    ...target,
    ...patch,
    ...(target.sourceNodeId ? { overrides: Array.from(nextOverrides) } : {})
  };
  updated[nodeId] = nextTarget;

  // Cascade from Desktop master node down to Tablet/Phone linked nodes
  if (!target.sourceNodeId && changedInheritableKeys.length > 0) {
    for (const candidate of Object.values(nodesById)) {
      if (candidate.sourceNodeId !== target.id) continue;
      const locked = new Set<string>(candidate.overrides ?? []);
      let mutated = false;
      const cascaded: DesignNode = { ...candidate };
      for (const k of changedInheritableKeys) {
        if (locked.has(k)) continue;
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (cascaded as any)[k] = patch[k];
        mutated = true;
      }
      if (mutated) {
        updated[candidate.id] = cascaded;
      }
    }
  }

  return updated;
}

/**
 * Resets one or all overridden properties on a Tablet/Phone child node back to
 * its Desktop master node values.
 */
export function resetBreakpointOverride(
  nodesById: Record<string, DesignNode>,
  nodeId: string,
  prop?: keyof DesignNode
): DesignNode | null {
  const child = nodesById[nodeId];
  if (!child || !child.sourceNodeId) return null;
  const master = nodesById[child.sourceNodeId];
  if (!master) return null;

  const existing = child.overrides ?? [];
  const keysToReset = prop ? [prop] : (existing as Array<keyof DesignNode>);
  const next: DesignNode = { ...child };
  for (const k of keysToReset) {
    if (!INHERITABLE_SET.has(k)) continue;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (next as any)[k] = master[k];
  }
  next.overrides = prop ? existing.filter((k) => k !== prop) : [];
  return next;
}

function makeBaseNode(
  id: string,
  pageId: string,
  partial: Partial<DesignNode> & { type: DesignNode['type']; name: string }
): DesignNode {
  return {
    id,
    pageId,
    parentId: partial.parentId ?? null,
    childrenIds: partial.childrenIds ?? [],
    type: partial.type,
    name: partial.name,
    x: partial.x ?? 0,
    y: partial.y ?? 0,
    width: partial.width ?? 120,
    height: partial.height ?? 48,
    rotation: partial.rotation ?? 0,
    opacity: partial.opacity ?? 1,
    visible: partial.visible ?? true,
    locked: partial.locked ?? false,
    fill: partial.fill ?? '#FFFFFF',
    fillOpacity: partial.fillOpacity ?? 1,
    stroke: partial.stroke ?? 'transparent',
    strokeWidth: partial.strokeWidth ?? 0,
    cornerRadius: partial.cornerRadius ?? 0,
    clipContent: partial.clipContent ?? partial.type === 'frame',
    effects: partial.effects ?? [],
    text: partial.text ?? '',
    fontFamily: partial.fontFamily ?? 'Inter',
    fontSize: partial.fontSize ?? 16,
    fontWeight: partial.fontWeight ?? 500,
    lineHeight: partial.lineHeight ?? 1.4,
    letterSpacing: partial.letterSpacing ?? 0,
    textAlign: partial.textAlign ?? 'left',
    constraints: partial.constraints ?? { ...DEFAULT_CONSTRAINTS },
    autoLayout: partial.autoLayout ?? { ...DEFAULT_AUTO_LAYOUT },
    layoutGrids: partial.layoutGrids ?? [],
    absolutePosition: partial.absolutePosition ?? false,
    isReadyForDev: partial.isReadyForDev ?? false,
    tokenBindings: partial.tokenBindings ?? {},
    exportPresets: partial.exportPresets ?? [],
    breakpointRole: partial.breakpointRole,
    breakpointGroupId: partial.breakpointGroupId,
    sourceNodeId: partial.sourceNodeId,
    overrides: partial.overrides
  };
}

/**
 * Generates side-by-side Desktop (1440), Tablet (768), and Phone (390) frames
 * with linked starter layers so edits on Desktop cascade down automatically.
 */
export function buildResponsiveBreakpointSet(
  pageId: string,
  makeId: (prefix: string) => string,
  options?: { originX?: number; originY?: number }
): DesignNode[] {
  const ox = options?.originX ?? 0;
  const oy = options?.originY ?? 0;
  const groupId = makeId('bpg');

  const deskFrameId = makeId('nd');
  const tabFrameId = makeId('nd');
  const phoneFrameId = makeId('nd');

  const dBrandId = makeId('nd');
  const dTitleId = makeId('nd');
  const dSubId = makeId('nd');
  const dCtaId = makeId('nd');
  const dCtaTxtId = makeId('nd');
  const dCard1Id = makeId('nd');
  const dCard2Id = makeId('nd');
  const dCard3Id = makeId('nd');

  const desktopFrame = makeBaseNode(deskFrameId, pageId, {
    type: 'frame',
    name: 'Desktop',
    x: ox + BREAKPOINT_SPECS.desktop.x,
    y: oy + BREAKPOINT_SPECS.desktop.y,
    width: BREAKPOINT_SPECS.desktop.width,
    height: BREAKPOINT_SPECS.desktop.height,
    fill: '#FFFFFF',
    stroke: '#E2E8F0',
    strokeWidth: 1,
    cornerRadius: 12,
    clipContent: true,
    breakpointRole: 'desktop',
    breakpointGroupId: groupId,
    childrenIds: [dBrandId, dTitleId, dSubId, dCtaId, dCtaTxtId, dCard1Id, dCard2Id, dCard3Id]
  });

  const dBrand = makeBaseNode(dBrandId, pageId, {
    type: 'text',
    parentId: deskFrameId,
    name: 'Nav Brand',
    x: 80,
    y: 44,
    width: 240,
    height: 32,
    text: 'Draftloom Studio',
    fontSize: 18,
    fontWeight: 700,
    fill: '#0F172A'
  });

  const dTitle = makeBaseNode(dTitleId, pageId, {
    type: 'text',
    parentId: deskFrameId,
    name: 'Hero Headline',
    x: 80,
    y: 168,
    width: 920,
    height: 152,
    text: 'Design responsive screens\nonce, refine per device.',
    fontSize: 56,
    fontWeight: 700,
    lineHeight: 1.15,
    letterSpacing: -1.2,
    fill: '#0F172A'
  });

  const dSub = makeBaseNode(dSubId, pageId, {
    type: 'text',
    parentId: deskFrameId,
    name: 'Hero Subtitle',
    x: 80,
    y: 332,
    width: 680,
    height: 64,
    text: 'Edits on Desktop automatically carry down to Tablet and Phone unless you override a property directly on that breakpoint.',
    fontSize: 20,
    fontWeight: 400,
    lineHeight: 1.5,
    fill: '#475569'
  });

  const dCta = makeBaseNode(dCtaId, pageId, {
    type: 'rect',
    parentId: deskFrameId,
    name: 'Primary Button',
    x: 80,
    y: 428,
    width: 196,
    height: 52,
    fill: '#2563EB',
    cornerRadius: 10
  });

  const dCtaTxt = makeBaseNode(dCtaTxtId, pageId, {
    type: 'text',
    parentId: deskFrameId,
    name: 'Button Label',
    x: 80,
    y: 442,
    width: 196,
    height: 24,
    text: 'Get started',
    fontSize: 16,
    fontWeight: 600,
    textAlign: 'center',
    fill: '#FFFFFF'
  });

  const dCard1 = makeBaseNode(dCard1Id, pageId, {
    type: 'rect',
    parentId: deskFrameId,
    name: 'Feature Card 1',
    x: 80,
    y: 548,
    width: 408,
    height: 240,
    fill: '#F8FAFC',
    stroke: '#E2E8F0',
    strokeWidth: 1,
    cornerRadius: 16
  });

  const dCard2 = makeBaseNode(dCard2Id, pageId, {
    type: 'rect',
    parentId: deskFrameId,
    name: 'Feature Card 2',
    x: 516,
    y: 548,
    width: 408,
    height: 240,
    fill: '#EFF6FF',
    stroke: '#BFDBFE',
    strokeWidth: 1,
    cornerRadius: 16
  });

  const dCard3 = makeBaseNode(dCard3Id, pageId, {
    type: 'rect',
    parentId: deskFrameId,
    name: 'Feature Card 3',
    x: 952,
    y: 548,
    width: 408,
    height: 240,
    fill: '#F8FAFC',
    stroke: '#E2E8F0',
    strokeWidth: 1,
    cornerRadius: 16
  });

  const desktopChildren = [dBrand, dTitle, dSub, dCta, dCtaTxt, dCard1, dCard2, dCard3];

  const cloneForBreakpoint = (
    role: 'tablet' | 'phone',
    frameId: string,
    layoutOverrides: Record<string, Partial<DesignNode>>
  ): { frame: DesignNode; children: DesignNode[] } => {
    const spec = BREAKPOINT_SPECS[role];
    const children = desktopChildren.map((src) => {
      const ov = layoutOverrides[src.id] ?? {};
      const ovKeys = Object.keys(ov);
      return makeBaseNode(makeId('nd'), pageId, {
        ...src,
        ...ov,
        parentId: frameId,
        sourceNodeId: src.id,
        overrides: ovKeys
      });
    });
    const frame = makeBaseNode(frameId, pageId, {
      type: 'frame',
      name: spec.label,
      x: ox + spec.x,
      y: oy + spec.y,
      width: spec.width,
      height: spec.height,
      fill: '#FFFFFF',
      stroke: '#E2E8F0',
      strokeWidth: 1,
      cornerRadius: role === 'phone' ? 28 : 16,
      clipContent: true,
      breakpointRole: role,
      breakpointGroupId: groupId,
      sourceNodeId: deskFrameId,
      overrides: ['x', 'y', 'width', 'height', 'cornerRadius'],
      childrenIds: children.map((c) => c.id)
    });
    return { frame, children };
  };

  const tablet = cloneForBreakpoint('tablet', tabFrameId, {
    [dBrandId]: { x: 48, y: 40 },
    [dTitleId]: { x: 48, y: 140, width: 672, height: 120, fontSize: 42 },
    [dSubId]: { x: 48, y: 274, width: 600, fontSize: 18 },
    [dCtaId]: { x: 48, y: 368 },
    [dCtaTxtId]: { x: 48, y: 382 },
    [dCard1Id]: { x: 48, y: 468, width: 324, height: 220 },
    [dCard2Id]: { x: 396, y: 468, width: 324, height: 220 },
    [dCard3Id]: { x: 48, y: 716, width: 672, height: 210 }
  });

  const phone = cloneForBreakpoint('phone', phoneFrameId, {
    [dBrandId]: { x: 24, y: 32, fontSize: 16 },
    [dTitleId]: { x: 24, y: 100, width: 342, height: 112, fontSize: 26, letterSpacing: -0.5 },
    [dSubId]: { x: 24, y: 204, width: 342, height: 84, fontSize: 14 },
    [dCtaId]: { x: 24, y: 322, width: 342, height: 48 },
    [dCtaTxtId]: { x: 24, y: 336, width: 342, fontSize: 15 },
    [dCard1Id]: { x: 24, y: 408, width: 342, height: 120 },
    [dCard2Id]: { x: 24, y: 544, width: 342, height: 120 },
    [dCard3Id]: { x: 24, y: 680, width: 342, height: 120 }
  });

  return [desktopFrame, ...desktopChildren, tablet.frame, ...tablet.children, phone.frame, ...phone.children];
}
