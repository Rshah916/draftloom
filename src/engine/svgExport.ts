import type { DesignNode, DesignVariable, EditorPage } from '@/types/editor';
import { getWorldBox } from './geometry';
import { getPolygonPoints } from './drawing';

function esc(str: string): string {
  return str
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

export function resolveNodeFill(
  node: DesignNode,
  variables: DesignVariable[],
  activeModeId: string
): string {
  if (node.tokenBindings.fill) {
    const v = variables.find((x) => x.id === node.tokenBindings.fill);
    const val = v?.valuesByMode[activeModeId];
    if (typeof val === 'string') return val;
  }
  return node.fill;
}

export function resolveNodeRadius(
  node: DesignNode,
  variables: DesignVariable[],
  activeModeId: string
): number {
  if (node.tokenBindings.cornerRadius) {
    const v = variables.find((x) => x.id === node.tokenBindings.cornerRadius);
    const val = v?.valuesByMode[activeModeId];
    if (typeof val === 'number') return val;
  }
  return node.cornerRadius;
}

export function resolveNodeText(
  node: DesignNode,
  variables: DesignVariable[],
  activeModeId: string
): string {
  if (node.tokenBindings.text) {
    const v = variables.find((x) => x.id === node.tokenBindings.text);
    const val = v?.valuesByMode[activeModeId];
    if (val !== undefined) return String(val);
  }
  return node.text;
}

export function serializeNodesToSvg(
  rootNodes: DesignNode[],
  nodesById: Record<string, DesignNode>,
  variables: DesignVariable[],
  activeModeId: string,
  backgroundColor?: string
): string {
  if (rootNodes.length === 0) {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600" viewBox="0 0 800 600"></svg>`;
  }

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const n of rootNodes) {
    const b = getWorldBox(n, nodesById);
    minX = Math.min(minX, b.x);
    minY = Math.min(minY, b.y);
    maxX = Math.max(maxX, b.x + b.width);
    maxY = Math.max(maxY, b.y + b.height);
  }
  const vbW = Math.max(1, Math.round(maxX - minX));
  const vbH = Math.max(1, Math.round(maxY - minY));

  const renderNode = (node: DesignNode): string => {
    if (!node.visible) return '';
    const b = getWorldBox(node, nodesById);
    const x = b.x - minX;
    const y = b.y - minY;
    const fill = resolveNodeFill(node, variables, activeModeId);
    const rx = resolveNodeRadius(node, variables, activeModeId);
    const strokeAttr =
      node.stroke && node.stroke !== 'transparent' && node.strokeWidth > 0
        ? ` stroke="${esc(node.stroke)}" stroke-width="${node.strokeWidth}"`
        : '';
    const opacityAttr = node.opacity < 1 ? ` opacity="${node.opacity.toFixed(2)}"` : '';
    const rotAttr =
      node.rotation !== 0
        ? ` transform="rotate(${node.rotation} ${x + node.width / 2} ${y + node.height / 2})"`
        : '';

    let shape = '';
    if (node.type === 'ellipse') {
      shape = `<ellipse cx="${x + node.width / 2}" cy="${y + node.height / 2}" rx="${node.width / 2}" ry="${node.height / 2}" fill="${esc(fill)}" fill-opacity="${node.fillOpacity}"${strokeAttr}${opacityAttr}${rotAttr} />`;
    } else if (node.type === 'polygon') {
      const polyPts = getPolygonPoints(node.width, node.height, node.polygonSides ?? 6);
      const pairs: string[] = [];
      for (let i = 0; i < polyPts.length; i += 2) pairs.push(`${x + polyPts[i]},${y + polyPts[i + 1]}`);
      shape = `<polygon points="${pairs.join(' ')}" fill="${esc(fill)}" fill-opacity="${node.fillOpacity}"${strokeAttr}${opacityAttr}${rotAttr} />`;
    } else if (node.type === 'line' || node.type === 'arrow') {
      const pts = node.points ?? [{ x: 0, y: 0 }, { x: node.width, y: node.height }];
      const p0 = pts[0];
      const p1 = pts[pts.length - 1];
      const marker = node.type === 'arrow' ? ' marker-end="url(#dl-arrow)"' : '';
      shape = `<line x1="${x + p0.x}" y1="${y + p0.y}" x2="${x + p1.x}" y2="${y + p1.y}" stroke="${esc(node.stroke || fill)}" stroke-width="${Math.max(1, node.strokeWidth)}"${marker}${opacityAttr} />`;
    } else if (node.type === 'path' && node.points && node.points.length >= 2) {
      const d =
        node.points
          .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${x + p.x} ${y + p.y}`)
          .join(' ') + (node.closedPath ? ' Z' : '');
      shape = `<path d="${d}" fill="${node.closedPath ? esc(fill) : 'none'}" stroke="${esc(node.stroke || '#1E293B')}" stroke-width="${Math.max(1, node.strokeWidth)}" stroke-linejoin="round" stroke-linecap="round"${opacityAttr} />`;
    } else if (node.type === 'text') {
      const content = resolveNodeText(node, variables, activeModeId);
      const anchor = node.textAlign === 'center' ? 'middle' : node.textAlign === 'right' ? 'end' : 'start';
      const tx = node.textAlign === 'center' ? x + node.width / 2 : node.textAlign === 'right' ? x + node.width : x;
      shape = `<text x="${tx}" y="${y + node.fontSize}" font-family="${esc(node.fontFamily)}, sans-serif" font-size="${node.fontSize}" font-weight="${node.fontWeight}" fill="${esc(fill)}" text-anchor="${anchor}"${opacityAttr}${rotAttr}>${esc(content)}</text>`;
    } else if (node.type === 'image' && node.imageSrc) {
      shape = `<image href="${esc(node.imageSrc)}" x="${x}" y="${y}" width="${node.width}" height="${node.height}" preserveAspectRatio="xMidYMid slice"${opacityAttr}${rotAttr} />`;
    } else {
      shape = `<rect x="${x}" y="${y}" width="${node.width}" height="${node.height}" rx="${rx}" fill="${esc(fill)}" fill-opacity="${node.fillOpacity}"${strokeAttr}${opacityAttr}${rotAttr} />`;
    }

    const childrenMarkup = node.childrenIds
      .map((cid) => nodesById[cid])
      .filter((c): c is DesignNode => Boolean(c))
      .map(renderNode)
      .join('\n  ');

    return childrenMarkup ? `${shape}\n  ${childrenMarkup}` : shape;
  };

  const bgRect = backgroundColor
    ? `<rect width="${vbW}" height="${vbH}" fill="${esc(backgroundColor)}" />`
    : '';
  const body = rootNodes.map(renderNode).join('\n  ');

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${vbW}" height="${vbH}" viewBox="0 0 ${vbW} ${vbH}">
  <defs>
    <marker id="dl-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M 0 0 L 10 5 L 0 10 z" fill="currentColor" />
    </marker>
  </defs>
  ${bgRect}
  ${body}
</svg>`;
}

export function buildPdfHtmlFromSvgs(
  title: string,
  pages: Array<{ page: EditorPage; svg: string }>
): string {
  const sections = pages
    .map(
      (p) => `
    <section class="page">
      <div class="label">${esc(p.page.name)}</div>
      <div class="art">${p.svg}</div>
    </section>`
    )
    .join('\n');

  return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<title>${esc(title)}</title>
<style>
  @page { size: A4 landscape; margin: 12mm; }
  body { margin: 0; font-family: Inter, -apple-system, sans-serif; background: #fff; color: #0f172a; }
  .page { page-break-after: always; display: flex; flex-direction: column; gap: 8px; }
  .page:last-child { page-break-after: auto; }
  .label { font-size: 12px; font-weight: 600; color: #475569; }
  .art { border: 1px solid #e2e8f0; border-radius: 6px; overflow: hidden; display: flex; justify-content: center; align-items: center; max-height: 175mm; }
  .art svg { max-width: 100%; max-height: 175mm; height: auto; width: auto; }
</style>
</head>
<body>${sections}</body>
</html>`;
}
