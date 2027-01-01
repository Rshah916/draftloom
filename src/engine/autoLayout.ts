import type { DesignNode } from '@/types/editor';

export interface NodeGeometryPatch {
  id: string;
  x?: number;
  y?: number;
  width?: number;
  height?: number;
}

/**
 * Computes positions and sizes for a frame/component with auto layout enabled.
 * Supports horizontal, vertical, and wrap flow, padding, gap, alignment, hug/fill/fixed, and min/max bounds.
 */
export function computeAutoLayout(
  parent: DesignNode,
  nodesById: Record<string, DesignNode>
): NodeGeometryPatch[] {
  const al = parent.autoLayout;
  if (!al.enabled || al.direction === 'none') return [];

  const children = parent.childrenIds
    .map((id) => nodesById[id])
    .filter((n): n is DesignNode => Boolean(n) && n.visible && !n.absolutePosition);

  if (children.length === 0) return [];

  const patches: NodeGeometryPatch[] = [];
  const padX = al.paddingLeft + al.paddingRight;
  const padY = al.paddingTop + al.paddingBottom;

  const isHoriz = al.direction === 'horizontal';
  const isVert = al.direction === 'vertical';
  const isWrap = al.direction === 'wrap';

  if (isHoriz || isVert) {
    const totalChildMain = children.reduce((sum, c) => sum + (isHoriz ? c.width : c.height), 0);
    const totalGaps = Math.max(0, children.length - 1) * al.gap;
    const maxCross = Math.max(...children.map((c) => (isHoriz ? c.height : c.width)));

    let parentW = parent.width;
    let parentH = parent.height;
    if (isHoriz) {
      if (al.sizingH === 'hug') parentW = totalChildMain + totalGaps + padX;
      if (al.sizingV === 'hug') parentH = maxCross + padY;
    } else {
      if (al.sizingV === 'hug') parentH = totalChildMain + totalGaps + padY;
      if (al.sizingH === 'hug') parentW = maxCross + padX;
    }
    if (al.minWidth !== undefined) parentW = Math.max(al.minWidth, parentW);
    if (al.maxWidth !== undefined) parentW = Math.min(al.maxWidth, parentW);
    if (al.minHeight !== undefined) parentH = Math.max(al.minHeight, parentH);
    if (al.maxHeight !== undefined) parentH = Math.min(al.maxHeight, parentH);

    const innerMain = (isHoriz ? parentW - padX : parentH - padY);
    const innerCross = (isHoriz ? parentH - padY : parentW - padX);

    // Resolve fill children along main axis
    const fillChildren = children.filter((c) =>
      isHoriz ? c.autoLayout.sizingH === 'fill' : c.autoLayout.sizingV === 'fill'
    );
    const fixedMainSum = children
      .filter((c) => !fillChildren.includes(c))
      .reduce((s, c) => s + (isHoriz ? c.width : c.height), 0);
    const fillEach =
      fillChildren.length > 0
        ? Math.max(16, (innerMain - fixedMainSum - totalGaps) / fillChildren.length)
        : 0;

    const usedMain =
      fillChildren.length > 0 ? innerMain : totalChildMain + totalGaps;
    const freeMain = Math.max(0, innerMain - usedMain);

    let cursorMain = isHoriz ? al.paddingLeft : al.paddingTop;
    let effectiveGap = al.gap;

    if (al.alignMain === 'center') cursorMain += freeMain / 2;
    else if (al.alignMain === 'end') cursorMain += freeMain;
    else if (al.alignMain === 'space-between' && children.length > 1) {
      effectiveGap = al.gap + freeMain / (children.length - 1);
    }

    for (const child of children) {
      const cw = isHoriz
        ? fillChildren.includes(child)
          ? fillEach
          : child.width
        : child.autoLayout.sizingH === 'fill'
          ? Math.max(16, innerCross)
          : child.width;
      const ch = isVert
        ? fillChildren.includes(child)
          ? fillEach
          : child.height
        : child.autoLayout.sizingV === 'fill'
          ? Math.max(16, innerCross)
          : child.height;

      const crossSize = isHoriz ? ch : cw;
      let crossPos = isHoriz ? al.paddingTop : al.paddingLeft;
      if (al.alignCross === 'center') crossPos += (innerCross - crossSize) / 2;
      else if (al.alignCross === 'end') crossPos += innerCross - crossSize;

      patches.push({
        id: child.id,
        x: Math.round(isHoriz ? cursorMain : crossPos),
        y: Math.round(isHoriz ? crossPos : cursorMain),
        width: Math.round(cw),
        height: Math.round(ch)
      });

      cursorMain += (isHoriz ? cw : ch) + effectiveGap;
    }

    if (parentW !== parent.width || parentH !== parent.height) {
      patches.push({ id: parent.id, width: Math.round(parentW), height: Math.round(parentH) });
    }
    return patches;
  }

  if (isWrap) {
    const innerW = Math.max(32, parent.width - padX);
    let cx = al.paddingLeft;
    let cy = al.paddingTop;
    let rowH = 0;

    for (const child of children) {
      if (cx > al.paddingLeft && cx + child.width - al.paddingLeft > innerW) {
        cx = al.paddingLeft;
        cy += rowH + al.gap;
        rowH = 0;
      }
      patches.push({ id: child.id, x: Math.round(cx), y: Math.round(cy) });
      cx += child.width + al.gap;
      rowH = Math.max(rowH, child.height);
    }
    if (al.sizingV === 'hug') {
      patches.push({ id: parent.id, height: Math.round(cy + rowH + al.paddingBottom) });
    }
  }

  return patches;
}
