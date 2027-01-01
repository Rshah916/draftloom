import { DEFAULT_AUTO_LAYOUT, DEFAULT_CONSTRAINTS, type DesignNode } from '@/types/editor';

/**
 * Parses basic SVG primitives into editable Draftloom DesignNodes.
 * Always called on already-sanitized SVG text in the renderer.
 */
export function parseSvgToEditableNodes(
  svgText: string,
  pageId: string,
  originX: number,
  originY: number,
  parentId: string | null,
  makeId: () => string
): DesignNode[] {
  if (typeof DOMParser === 'undefined') return [];
  const doc = new DOMParser().parseFromString(svgText, 'image/svg+xml');
  const svgEl = doc.querySelector('svg');
  if (!svgEl) return [];

  const created: DesignNode[] = [];
  const baseNode = (overrides: Partial<DesignNode>): DesignNode => ({
    id: makeId(),
    pageId,
    parentId,
    childrenIds: [],
    type: 'rect',
    name: 'SVG Layer',
    x: originX,
    y: originY,
    width: 100,
    height: 100,
    rotation: 0,
    opacity: 1,
    visible: true,
    locked: false,
    fill: '#3B82F6',
    fillOpacity: 1,
    stroke: 'transparent',
    strokeWidth: 0,
    cornerRadius: 0,
    clipContent: false,
    effects: [],
    text: '',
    fontFamily: 'Inter',
    fontSize: 16,
    fontWeight: 400,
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
  });

  const num = (el: Element, attr: string, fallback = 0) => {
    const v = parseFloat(el.getAttribute(attr) ?? '');
    return Number.isFinite(v) ? v : fallback;
  };

  for (const el of Array.from(svgEl.querySelectorAll('rect, circle, ellipse, line, text'))) {
    const tag = el.tagName.toLowerCase();
    const fillAttr = el.getAttribute('fill');
    const fill = fillAttr && fillAttr !== 'none' ? fillAttr : 'transparent';
    const strokeAttr = el.getAttribute('stroke');
    const stroke = strokeAttr && strokeAttr !== 'none' ? strokeAttr : 'transparent';
    const strokeWidth = num(el, 'stroke-width', stroke !== 'transparent' ? 1 : 0);
    const opacity = num(el, 'opacity', 1);

    if (tag === 'rect') {
      created.push(
        baseNode({
          type: 'rect',
          name: 'Rect',
          x: originX + num(el, 'x'),
          y: originY + num(el, 'y'),
          width: Math.max(4, num(el, 'width', 40)),
          height: Math.max(4, num(el, 'height', 40)),
          cornerRadius: num(el, 'rx', 0),
          fill,
          stroke,
          strokeWidth,
          opacity
        })
      );
    } else if (tag === 'circle') {
      const r = Math.max(2, num(el, 'r', 20));
      created.push(
        baseNode({
          type: 'ellipse',
          name: 'Circle',
          x: originX + num(el, 'cx') - r,
          y: originY + num(el, 'cy') - r,
          width: r * 2,
          height: r * 2,
          fill,
          stroke,
          strokeWidth,
          opacity
        })
      );
    } else if (tag === 'ellipse') {
      const rx = Math.max(2, num(el, 'rx', 20));
      const ry = Math.max(2, num(el, 'ry', 20));
      created.push(
        baseNode({
          type: 'ellipse',
          name: 'Ellipse',
          x: originX + num(el, 'cx') - rx,
          y: originY + num(el, 'cy') - ry,
          width: rx * 2,
          height: ry * 2,
          fill,
          stroke,
          strokeWidth,
          opacity
        })
      );
    } else if (tag === 'line') {
      const x1 = num(el, 'x1');
      const y1 = num(el, 'y1');
      const x2 = num(el, 'x2');
      const y2 = num(el, 'y2');
      created.push(
        baseNode({
          type: 'line',
          name: 'Line',
          x: originX + Math.min(x1, x2),
          y: originY + Math.min(y1, y2),
          width: Math.max(1, Math.abs(x2 - x1)),
          height: Math.max(1, Math.abs(y2 - y1)),
          points: [
            { x: x1 - Math.min(x1, x2), y: y1 - Math.min(y1, y2) },
            { x: x2 - Math.min(x1, x2), y: y2 - Math.min(y1, y2) }
          ],
          fill: 'transparent',
          stroke: stroke !== 'transparent' ? stroke : '#334155',
          strokeWidth: Math.max(1, strokeWidth),
          opacity
        })
      );
    } else if (tag === 'text') {
      const fontSize = num(el, 'font-size', 16);
      const text = (el.textContent ?? '').trim() || 'Text';
      created.push(
        baseNode({
          type: 'text',
          name: text.slice(0, 24),
          x: originX + num(el, 'x'),
          y: originY + num(el, 'y') - fontSize,
          width: Math.max(40, text.length * fontSize * 0.58),
          height: Math.max(20, fontSize * 1.4),
          text,
          fontSize,
          fill: fill !== 'transparent' ? fill : '#0F172A',
          opacity
        })
      );
    }
  }
  return created;
}
