import { describe, expect, it } from 'vitest';
import {
  applyVariableMutation,
  computeSmartAnimateNodes,
  evaluateCondition,
  evaluateEasing,
  lerpColor
} from '@/engine/smartAnimate';
import { DEFAULT_AUTO_LAYOUT, DEFAULT_CONSTRAINTS, type DesignNode } from '@/types/editor';

function mkNode(overrides: Partial<DesignNode>): DesignNode {
  return {
    id: overrides.id ?? 'n1',
    pageId: 'p1',
    parentId: 'f1',
    childrenIds: [],
    type: 'rect',
    name: overrides.name ?? 'Card',
    x: 0,
    y: 0,
    width: 100,
    height: 100,
    rotation: 0,
    opacity: 1,
    visible: true,
    locked: false,
    fill: '#000000',
    fillOpacity: 1,
    stroke: 'transparent',
    strokeWidth: 0,
    cornerRadius: 0,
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

describe('Prototyping & Smart Animate Engine', () => {
  it('interpolates colors and easing boundaries cleanly', () => {
    expect(evaluateEasing(0, 'ease-out')).toBe(0);
    expect(evaluateEasing(1, 'ease-out')).toBe(1);
    expect(evaluateEasing(0, 'spring')).toBe(0);
    expect(evaluateEasing(1, 'spring')).toBe(1);
    expect(lerpColor('#000000', '#FFFFFF', 0.5).toLowerCase()).toBe('#808080');
  });

  it('matches layers by name for Smart Animate and fades entering/exiting layers', () => {
    const fromCard = mkNode({ id: 'a1', name: 'Hero', x: 0, y: 0, width: 100, cornerRadius: 0, fill: '#000000' });
    const exiting = mkNode({ id: 'a2', name: 'OldBadge', opacity: 1 });
    const toCard = mkNode({ id: 'b1', name: 'Hero', x: 200, y: 100, width: 300, cornerRadius: 20, fill: '#FFFFFF' });
    const entering = mkNode({ id: 'b2', name: 'NewBadge', opacity: 1 });

    const mid = computeSmartAnimateNodes([fromCard, exiting], [toCard, entering], 0.5, 'linear');
    const hero = mid.find((n) => n.key === 'hero')!;
    const enter = mid.find((n) => n.key === 'newbadge')!;
    const exit = mid.find((n) => n.key === 'oldbadge')!;

    expect(hero.x).toBe(100);
    expect(hero.y).toBe(50);
    expect(hero.width).toBe(200);
    expect(hero.cornerRadius).toBe(10);
    expect(hero.fill.toLowerCase()).toBe('#808080');
    expect(enter.opacity).toBeCloseTo(0.5);
    expect(exit.opacity).toBeCloseTo(0.5);
  });

  it('evaluates prototype conditions and variable mutations accurately', () => {
    expect(evaluateCondition(5, 'gt', 3)).toBe(true);
    expect(evaluateCondition(2, 'gt', 3)).toBe(false);
    expect(evaluateCondition(3, 'gte', 3)).toBe(true);
    expect(evaluateCondition('pro', 'eq', 'pro')).toBe(true);
    expect(evaluateCondition('pro', 'neq', 'basic')).toBe(true);
    expect(evaluateCondition(true, 'eq', 'true')).toBe(true);

    expect(applyVariableMutation(2, { variableId: 'v', op: 'increment', value: 3 })).toBe(5);
    expect(applyVariableMutation(5, { variableId: 'v', op: 'decrement', value: 2 })).toBe(3);
    expect(applyVariableMutation(false, { variableId: 'v', op: 'toggle' })).toBe(true);
    expect(applyVariableMutation('old', { variableId: 'v', op: 'set', value: 'new' })).toBe('new');
  });
});
