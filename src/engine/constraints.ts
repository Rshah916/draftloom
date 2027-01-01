import type { DesignNode } from '@/types/editor';
import type { NodeGeometryPatch } from './autoLayout';

/**
 * Applies horizontal & vertical constraints when a parent frame resizes from oldW/oldH to newW/newH.
 */
export function applyConstraintsOnParentResize(
  parent: DesignNode,
  oldW: number,
  oldH: number,
  newW: number,
  newH: number,
  nodesById: Record<string, DesignNode>
): NodeGeometryPatch[] {
  if (parent.autoLayout.enabled) return [];
  if (oldW === newW && oldH === newH) return [];
  if (oldW <= 0 || oldH <= 0) return [];

  const dw = newW - oldW;
  const dh = newH - oldH;
  const sx = newW / oldW;
  const sy = newH / oldH;

  const patches: NodeGeometryPatch[] = [];
  for (const cid of parent.childrenIds) {
    const child = nodesById[cid];
    if (!child) continue;
    let x = child.x;
    let y = child.y;
    let width = child.width;
    let height = child.height;

    switch (child.constraints.horizontal) {
      case 'right':
        x += dw;
        break;
      case 'left-right':
        width = Math.max(4, width + dw);
        break;
      case 'center':
        x += dw / 2;
        break;
      case 'scale':
        x *= sx;
        width = Math.max(4, width * sx);
        break;
      case 'left':
      default:
        break;
    }

    switch (child.constraints.vertical) {
      case 'bottom':
        y += dh;
        break;
      case 'top-bottom':
        height = Math.max(4, height + dh);
        break;
      case 'center':
        y += dh / 2;
        break;
      case 'scale':
        y *= sy;
        height = Math.max(4, height * sy);
        break;
      case 'top':
      default:
        break;
    }

    patches.push({
      id: child.id,
      x: Math.round(x),
      y: Math.round(y),
      width: Math.round(width),
      height: Math.round(height)
    });
  }
  return patches;
}
