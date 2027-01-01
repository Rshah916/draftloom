import type { DesignNode } from '@/types/editor';
import { getWorldBox } from './geometry';
import { getContrastRatio } from '@/lib/colorContrast';

export type ColorBlindnessMode =
  | 'normal'
  | 'protanopia'
  | 'deuteranopia'
  | 'tritanopia'
  | 'achromatopsia';

export const COLOR_BLINDNESS_MODES: Array<{
  id: ColorBlindnessMode;
  label: string;
  description: string;
  /** 4x5 row-major SVG feColorMatrix values */
  matrix: string;
}> = [
  {
    id: 'normal',
    label: 'Normal',
    description: 'Standard trichromatic vision',
    matrix: '1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 1 0'
  },
  {
    id: 'protanopia',
    label: 'Protanopia',
    description: 'Red-blind (L-cone deficiency)',
    matrix: '0.567 0.433 0 0 0  0.558 0.442 0 0 0  0 0.242 0.758 0 0  0 0 0 1 0'
  },
  {
    id: 'deuteranopia',
    label: 'Deuteranopia',
    description: 'Green-blind (M-cone deficiency)',
    matrix: '0.625 0.375 0 0 0  0.700 0.300 0 0 0  0 0.300 0.700 0 0  0 0 0 1 0'
  },
  {
    id: 'tritanopia',
    label: 'Tritanopia',
    description: 'Blue-blind (S-cone deficiency)',
    matrix: '0.950 0.050 0 0 0  0 0.433 0.567 0 0  0 0.475 0.525 0 0  0 0 0 1 0'
  },
  {
    id: 'achromatopsia',
    label: 'Grayscale',
    description: 'Monochromacy (no color perception)',
    matrix: '0.299 0.587 0.114 0 0  0.299 0.587 0.114 0 0  0.299 0.587 0.114 0 0  0 0 0 1 0'
  }
];

export interface ContrastEvaluation {
  ratio: number;
  aaNormal: boolean;
  aaLarge: boolean;
  aaaNormal: boolean;
  aaaLarge: boolean;
  grade: 'AAA' | 'AA' | 'AA Large' | 'Fail';
}

export function evaluateContrastPair(fgHex: string, bgHex: string): ContrastEvaluation {
  const ratio = getContrastRatio(fgHex, bgHex);
  const aaNormal = ratio >= 4.5;
  const aaLarge = ratio >= 3.0;
  const aaaNormal = ratio >= 7.0;
  const aaaLarge = ratio >= 4.5;
  const grade = aaaNormal ? 'AAA' : aaNormal ? 'AA' : aaLarge ? 'AA Large' : 'Fail';
  return { ratio, aaNormal, aaLarge, aaaNormal, aaaLarge, grade };
}

/**
 * Deterministic RGB simulation using the same matrices as the live SVG canvas filter.
 */
export function simulateColorBlindnessHex(hex: string, mode: ColorBlindnessMode): string {
  if (mode === 'normal' || !/^#[0-9a-f]{6}$/i.test(hex)) return hex;
  const entry = COLOR_BLINDNESS_MODES.find((m) => m.id === mode);
  if (!entry) return hex;
  const vals = entry.matrix.trim().split(/\s+/).map(Number);
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  const nr = clamp(vals[0] * r + vals[1] * g + vals[2] * b);
  const ng = clamp(vals[5] * r + vals[6] * g + vals[7] * b);
  const nb = clamp(vals[10] * r + vals[11] * g + vals[12] * b);
  const toHex = (n: number) => n.toString(16).padStart(2, '0').toUpperCase();
  return `#${toHex(nr)}${toHex(ng)}${toHex(nb)}`;
}

export interface AccessibilityIssue {
  id: string;
  nodeId: string;
  nodeName: string;
  kind: 'contrast' | 'touch-target';
  severity: 'error' | 'warning';
  message: string;
  detail: string;
  suggestedFix?: string;
}

export function resolveNodeBackgroundHex(
  node: DesignNode,
  nodesById: Record<string, DesignNode>,
  fallbackBg = '#FFFFFF'
): string {
  // Check if an opaque lower-z sibling shape (e.g. a button rect behind a sibling label) sits beneath node center
  if (node.parentId && nodesById[node.parentId]) {
    const parent = nodesById[node.parentId];
    const cx = node.x + node.width / 2;
    const cy = node.y + node.height / 2;
    const myIdx = parent.childrenIds.indexOf(node.id);
    const limit = myIdx === -1 ? parent.childrenIds.length : myIdx;
    for (let i = limit - 1; i >= 0; i--) {
      const sib = nodesById[parent.childrenIds[i]];
      if (!sib || !sib.visible || sib.type === 'text') continue;
      if (
        /^#[0-9a-f]{6}$/i.test(sib.fill) &&
        sib.fillOpacity > 0.6 &&
        cx >= sib.x &&
        cx <= sib.x + sib.width &&
        cy >= sib.y &&
        cy <= sib.y + sib.height
      ) {
        return sib.fill;
      }
    }
  }

  let pid = node.parentId;
  while (pid && nodesById[pid]) {
    const p = nodesById[pid];
    if (/^#[0-9a-f]{6}$/i.test(p.fill) && p.fillOpacity > 0.4) {
      return p.fill;
    }
    pid = p.parentId;
  }
  return /^#[0-9a-f]{6}$/i.test(fallbackBg) ? fallbackBg : '#FFFFFF';
}

/**
 * 100% offline deterministic WCAG AA/AAA contrast and touch-target audit.
 */
export function runAccessibilityAudit(
  nodesById: Record<string, DesignNode>,
  pageId: string,
  pageBg = '#FFFFFF',
  minTouchTarget = 44
): AccessibilityIssue[] {
  const issues: AccessibilityIssue[] = [];

  for (const node of Object.values(nodesById)) {
    if (node.pageId !== pageId || !node.visible) continue;

    // 1. Text contrast against nearest container fill or page background
    if (node.type === 'text' && /^#[0-9a-f]{6}$/i.test(node.fill)) {
      const bg = resolveNodeBackgroundHex(node, nodesById, pageBg);
      const ratio = getContrastRatio(node.fill, bg);
      const isLarge = node.fontSize >= 24 || (node.fontSize >= 18.66 && node.fontWeight >= 700);
      const minAA = isLarge ? 3.0 : 4.5;
      if (ratio < minAA) {
        const darkRatio = getContrastRatio('#0F172A', bg);
        const lightRatio = getContrastRatio('#FFFFFF', bg);
        const suggestedFix = darkRatio >= lightRatio ? '#0F172A' : '#FFFFFF';
        issues.push({
          id: `a11y_c_${node.id}`,
          nodeId: node.id,
          nodeName: node.name,
          kind: 'contrast',
          severity: 'error',
          message: `Low contrast (${ratio.toFixed(2)}:1 < ${minAA}:1 AA)`,
          detail: `${node.fill} on ${bg}`,
          suggestedFix
        });
      }
    }

    // 2. Touch target size check for interactive / button-like layers
    const isInteractive =
      Boolean(node.interactions?.length) ||
      /btn|button|tab|toggle|icon|close/i.test(node.name);
    if (isInteractive && (node.width < minTouchTarget || node.height < minTouchTarget)) {
      issues.push({
        id: `a11y_t_${node.id}`,
        nodeId: node.id,
        nodeName: node.name,
        kind: 'touch-target',
        severity: 'warning',
        message: `Small touch target (${Math.round(node.width)}×${Math.round(node.height)}px)`,
        detail: `Recommended minimum is ${minTouchTarget}×${minTouchTarget}px for mobile ergonomics.`
      });
    }
  }

  return issues;
}

export interface FocusOrderItem {
  order: number;
  nodeId: string;
  name: string;
  frameId: string | null;
  reason: 'interaction' | 'control' | 'heading/text';
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Computes a logical keyboard Tab/screen-reader focus order across a page:
 * grouped by top-level frame (left-to-right), then reading order (top-to-bottom, left-to-right).
 */
export function computeFocusOrder(
  nodesById: Record<string, DesignNode>,
  pageId: string,
  customOrderIds: string[] = []
): FocusOrderItem[] {
  const candidates: Array<Omit<FocusOrderItem, 'order'>> = [];

  for (const node of Object.values(nodesById)) {
    if (node.pageId !== pageId || !node.visible) continue;
    if (node.type === 'frame' || node.type === 'section' || node.type === 'group') continue;

    let reason: FocusOrderItem['reason'] | null = null;
    if (node.interactions && node.interactions.length > 0) {
      reason = 'interaction';
    } else if (/btn|button|cta|link|input|field|toggle|switch|tab|dropdown|checkbox|radio|nav/i.test(node.name)) {
      reason = 'control';
    } else if (node.type === 'text' && node.fontSize >= 18) {
      reason = 'heading/text';
    }

    if (!reason) continue;

    // Resolve top-level frame owner for clean per-screen reading order
    let frameId: string | null = null;
    let pid = node.parentId;
    while (pid && nodesById[pid]) {
      if (nodesById[pid].parentId === null && nodesById[pid].type === 'frame') {
        frameId = pid;
        break;
      }
      pid = nodesById[pid].parentId;
    }

    const wb = getWorldBox(node, nodesById);
    candidates.push({
      nodeId: node.id,
      name: node.name,
      frameId,
      reason,
      x: wb.x,
      y: wb.y,
      width: wb.width,
      height: wb.height
    });
  }

  // Sort by frame X first, then top-to-bottom (24px row tolerance), then left-to-right
  candidates.sort((a, b) => {
    if (a.frameId !== b.frameId) {
      const fxA = a.frameId ? getWorldBox(nodesById[a.frameId], nodesById).x : 0;
      const fxB = b.frameId ? getWorldBox(nodesById[b.frameId], nodesById).x : 0;
      return fxA - fxB;
    }
    if (Math.abs(a.y - b.y) > 24) return a.y - b.y;
    return a.x - b.x;
  });

  if (customOrderIds.length > 0) {
    const rank = new Map(customOrderIds.map((id, i) => [id, i]));
    candidates.sort((a, b) => {
      const ra = rank.has(a.nodeId) ? rank.get(a.nodeId)! : Number.MAX_SAFE_INTEGER;
      const rb = rank.has(b.nodeId) ? rank.get(b.nodeId)! : Number.MAX_SAFE_INTEGER;
      return ra !== rb ? ra - rb : 0;
    });
  }

  return candidates.map((c, idx) => ({ ...c, order: idx + 1 }));
}

/**
 * Counts visible text layers whose scaled height would likely exceed their box height.
 */
export function countTextOverflowWarnings(
  nodesById: Record<string, DesignNode>,
  pageId: string,
  textScale: number
): string[] {
  if (textScale <= 1) return [];
  const warned: string[] = [];
  for (const node of Object.values(nodesById)) {
    if (node.pageId !== pageId || !node.visible || node.type !== 'text') continue;
    const approxCharsPerLine = Math.max(4, Math.floor(node.width / Math.max(5, node.fontSize * textScale * 0.52)));
    const lines = node.text
      .split('\n')
      .reduce((sum, seg) => sum + Math.max(1, Math.ceil(seg.length / approxCharsPerLine)), 0);
    const estHeight = lines * node.fontSize * textScale * node.lineHeight;
    if (estHeight > node.height * 1.15) {
      warned.push(node.id);
    }
  }
  return warned;
}
