import type { DesignNode } from '@/types/editor';
import type {
  PrototypeConditionOp,
  PrototypeEasing,
  VariableMutation
} from '@/types/prototype';
import { hexToRgb } from '@/lib/colorContrast';

export function evaluateEasing(t: number, easing: PrototypeEasing): number {
  const x = Math.max(0, Math.min(1, t));
  switch (easing) {
    case 'linear':
      return x;
    case 'ease-out':
      return 1 - Math.pow(1 - x, 3);
    case 'ease-in-out':
      return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
    case 'spring': {
      if (x === 0 || x === 1) return x;
      const c4 = (2 * Math.PI) / 3.2;
      return Math.pow(2, -9 * x) * Math.sin((x * 9 - 0.75) * c4) + 1;
    }
  }
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function lerpColor(hexA: string, hexB: string, t: number): string {
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  if (!a || !b) return t < 0.5 ? hexA : hexB;
  const r = Math.round(Math.max(0, Math.min(255, lerp(a.r, b.r, t))));
  const g = Math.round(Math.max(0, Math.min(255, lerp(a.g, b.g, t))));
  const bl = Math.round(Math.max(0, Math.min(255, lerp(a.b, b.b, t))));
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${bl.toString(16).padStart(2, '0')}`;
}

export interface InterpolatedChildNode {
  key: string;
  node: DesignNode;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  opacity: number;
  fill: string;
  cornerRadius: number;
  fontSize: number;
}

/**
 * Smart Animate: matches children of `fromFrame` and `toFrame` by name (or id)
 * and interpolates geometry, opacity, color, corner radius, rotation, and font size.
 */
export function computeSmartAnimateNodes(
  fromChildren: DesignNode[],
  toChildren: DesignNode[],
  rawProgress: number,
  easing: PrototypeEasing
): InterpolatedChildNode[] {
  const t = evaluateEasing(rawProgress, easing);
  const fromByKey = new Map<string, DesignNode>();
  for (const n of fromChildren) {
    fromByKey.set(n.name.trim().toLowerCase() || n.id, n);
  }
  const toByKey = new Map<string, DesignNode>();
  for (const n of toChildren) {
    toByKey.set(n.name.trim().toLowerCase() || n.id, n);
  }

  const out: InterpolatedChildNode[] = [];
  const handled = new Set<string>();

  for (const [key, toNode] of toByKey.entries()) {
    handled.add(key);
    const fromNode = fromByKey.get(key);
    if (fromNode) {
      out.push({
        key,
        node: toNode,
        x: lerp(fromNode.x, toNode.x, t),
        y: lerp(fromNode.y, toNode.y, t),
        width: Math.max(1, lerp(fromNode.width, toNode.width, t)),
        height: Math.max(1, lerp(fromNode.height, toNode.height, t)),
        rotation: lerp(fromNode.rotation, toNode.rotation, t),
        opacity: Math.max(0, Math.min(1, lerp(fromNode.opacity, toNode.opacity, t))),
        fill: lerpColor(fromNode.fill, toNode.fill, Math.max(0, Math.min(1, t))),
        cornerRadius: Math.max(0, lerp(fromNode.cornerRadius, toNode.cornerRadius, t)),
        fontSize: Math.max(6, lerp(fromNode.fontSize, toNode.fontSize, t))
      });
    } else {
      // Entering layer fades in
      out.push({
        key,
        node: toNode,
        x: toNode.x,
        y: toNode.y,
        width: toNode.width,
        height: toNode.height,
        rotation: toNode.rotation,
        opacity: toNode.opacity * Math.max(0, Math.min(1, t)),
        fill: toNode.fill,
        cornerRadius: toNode.cornerRadius,
        fontSize: toNode.fontSize
      });
    }
  }

  // Exiting layers fade out
  for (const [key, fromNode] of fromByKey.entries()) {
    if (handled.has(key)) continue;
    out.push({
      key,
      node: fromNode,
      x: fromNode.x,
      y: fromNode.y,
      width: fromNode.width,
      height: fromNode.height,
      rotation: fromNode.rotation,
      opacity: fromNode.opacity * Math.max(0, Math.min(1, 1 - t)),
      fill: fromNode.fill,
      cornerRadius: fromNode.cornerRadius,
      fontSize: fromNode.fontSize
    });
  }

  return out;
}

export function evaluateCondition(
  actual: string | number | boolean | undefined,
  op: PrototypeConditionOp,
  compare: string | number | boolean
): boolean {
  const numA = Number(actual);
  const numB = Number(compare);
  const bothNum =
    actual !== undefined &&
    actual !== '' &&
    compare !== '' &&
    !Number.isNaN(numA) &&
    !Number.isNaN(numB) &&
    typeof actual !== 'boolean' &&
    typeof compare !== 'boolean';

  switch (op) {
    case 'eq':
      return String(actual) === String(compare);
    case 'neq':
      return String(actual) !== String(compare);
    case 'gt':
      return bothNum ? numA > numB : String(actual ?? '') > String(compare);
    case 'lt':
      return bothNum ? numA < numB : String(actual ?? '') < String(compare);
    case 'gte':
      return bothNum ? numA >= numB : String(actual ?? '') >= String(compare);
    case 'lte':
      return bothNum ? numA <= numB : String(actual ?? '') <= String(compare);
  }
}

export function applyVariableMutation(
  currentValue: string | number | boolean | undefined,
  mutation: VariableMutation
): string | number | boolean {
  switch (mutation.op) {
    case 'toggle':
      return !Boolean(currentValue);
    case 'increment':
      return (Number(currentValue) || 0) + (Number(mutation.value) || 1);
    case 'decrement':
      return (Number(currentValue) || 0) - (Number(mutation.value) || 1);
    case 'set':
    default:
      return mutation.value ?? '';
  }
}
