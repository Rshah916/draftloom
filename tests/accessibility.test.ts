import { describe, expect, it } from 'vitest';
import {
  computeFocusOrder,
  countTextOverflowWarnings,
  evaluateContrastPair,
  runAccessibilityAudit,
  simulateColorBlindnessHex
} from '@/engine/accessibility';
import { buildResponsiveBreakpointSet } from '@/engine/breakpoints';
import type { DesignNode } from '@/types/editor';

describe('accessibility designer tool engine', () => {
  const makeNodes = (): Record<string, DesignNode> => {
    let i = 0;
    const list = buildResponsiveBreakpointSet('pg_1', (p) => `${p}_${++i}`);
    const map: Record<string, DesignNode> = {};
    for (const n of list) map[n.id] = n;
    return map;
  };

  it('evaluates WCAG AA/AAA contrast pairs accurately', () => {
    const bw = evaluateContrastPair('#000000', '#FFFFFF');
    expect(bw.ratio).toBeCloseTo(21, 0);
    expect(bw.grade).toBe('AAA');

    const muted = evaluateContrastPair('#B0B0B0', '#FFFFFF');
    expect(muted.aaNormal).toBe(false);
    expect(muted.grade).toBe('Fail');
  });

  it('simulates color blindness deterministically offline', () => {
    const red = '#DC2626';
    expect(simulateColorBlindnessHex(red, 'normal')).toBe(red);
    expect(simulateColorBlindnessHex(red, 'protanopia')).not.toBe(red);
    const gray = simulateColorBlindnessHex(red, 'achromatopsia');
    expect(gray.slice(1, 3)).toBe(gray.slice(3, 5));
    expect(gray.slice(3, 5)).toBe(gray.slice(5, 7));
  });

  it('computes logical Tab focus order per frame and respects custom order', () => {
    const nodes = makeNodes();
    const order = computeFocusOrder(nodes, 'pg_1');
    expect(order.length).toBeGreaterThanOrEqual(4);
    expect(order[0].order).toBe(1);

    const reversedIds = [...order].reverse().map((o) => o.nodeId);
    const custom = computeFocusOrder(nodes, 'pg_1', reversedIds);
    expect(custom[0].nodeId).toBe(order[order.length - 1].nodeId);
  });

  it('detects low-contrast text, small touch targets, and scaled text overflow', () => {
    const nodes = makeNodes();
    const title = Object.values(nodes).find((n) => n.name === 'Hero Headline')!;
    title.fill = '#E5E7EB';
    const btn = Object.values(nodes).find((n) => n.name === 'Primary Button')!;
    btn.width = 32;
    btn.height = 32;

    const issues = runAccessibilityAudit(nodes, 'pg_1');
    expect(issues.some((i) => i.kind === 'contrast' && i.nodeId === title.id)).toBe(true);
    expect(issues.some((i) => i.kind === 'touch-target' && i.nodeId === btn.id)).toBe(true);

    const overflows = countTextOverflowWarnings(nodes, 'pg_1', 2);
    expect(overflows.length).toBeGreaterThan(0);
  });

  it('resolves opaque sibling button fill behind white label text (no false low-contrast warning)', () => {
    const nodes = makeNodes();
    const issues = runAccessibilityAudit(nodes, 'pg_1');
    const falseBtnWarn = issues.some((i) => i.kind === 'contrast' && i.nodeName === 'Button Label');
    expect(falseBtnWarn).toBe(false);
  });
});
