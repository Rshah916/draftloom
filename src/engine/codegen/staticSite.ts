import type { DesignNode, DesignVariable } from '@/types/editor';
import { resolveNodeFill, resolveNodeRadius, resolveNodeText } from '../svgExport';

export interface StaticSiteExportOptions {
  siteTitle: string;
  metaDescription: string;
  enableScrollAnimations: boolean;
  breakpoints: number[];
  redirects: Array<{ from: string; to: string; status: 301 | 302 }>;
  cmsSummary?: Array<{ collection: string; slug: string; items: Array<Record<string, unknown>> }>;
}

function esc(s: string): string {
  return s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
}

/**
 * Generates clean static HTML + responsive CSS + scroll-reveal JS + Netlify/Cloudflare `_redirects`.
 * Free alternative to paid hosting — deploy anywhere (GitHub Pages, Cloudflare Pages, Netlify free tier, or local).
 */
export function buildStaticSiteFiles(
  rootNodes: DesignNode[],
  nodesById: Record<string, DesignNode>,
  variables: DesignVariable[],
  activeModeId: string,
  options: StaticSiteExportOptions
): { html: string; redirectsFile: string } {
  const renderNode = (node: DesignNode): string => {
    if (!node.visible) return '';
    const fill = resolveNodeFill(node, variables, activeModeId);
    const radius = resolveNodeRadius(node, variables, activeModeId);
    const revealAttr = options.enableScrollAnimations ? ' data-reveal="true"' : '';
    const posStyle = node.parentId
      ? `position:absolute;left:${Math.round(node.x)}px;top:${Math.round(node.y)}px;`
      : 'position:relative;margin:0 auto 24px;';

    const baseStyle = `${posStyle}width:min(100%, ${Math.round(node.width)}px);min-height:${Math.round(node.height)}px;border-radius:${node.type === 'ellipse' ? '9999px' : `${radius}px`};opacity:${node.opacity};`;

    if (node.type === 'text') {
      return `<p${revealAttr} class="dl-hover" style="${baseStyle}color:${esc(fill)};font-size:${node.fontSize}px;font-weight:${node.fontWeight};text-align:${node.textAlign};">${esc(resolveNodeText(node, variables, activeModeId))}</p>`;
    }

    if (node.type === 'image' && node.imageSrc) {
      return `<img${revealAttr} class="dl-hover" src="${esc(node.imageSrc)}" alt="${esc(node.name)}" style="${baseStyle}object-fit:cover;" />`;
    }

    const bg = fill && fill !== 'transparent' ? `background:${esc(fill)};` : '';
    const border =
      node.stroke && node.stroke !== 'transparent' && node.strokeWidth > 0
        ? `border:${node.strokeWidth}px solid ${esc(node.stroke)};`
        : '';
    const kids = node.childrenIds
      .map((cid) => nodesById[cid])
      .filter((c): c is DesignNode => Boolean(c))
      .map(renderNode)
      .join('\n');

    return `<div${revealAttr} class="dl-hover" style="${baseStyle}${bg}${border}overflow:${node.clipContent ? 'hidden' : 'visible'};">\n${kids}\n</div>`;
  };

  const cmsBlock = options.cmsSummary?.length
    ? `\n<script id="draftloom-cms" type="application/json">${JSON.stringify(options.cmsSummary)}</script>`
    : '';

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${esc(options.siteTitle)}</title>
  <meta name="description" content="${esc(options.metaDescription)}" />
  <meta property="og:title" content="${esc(options.siteTitle)}" />
  <meta property="og:description" content="${esc(options.metaDescription)}" />
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; font-family: Inter, -apple-system, sans-serif; background: #F8FAFC; color: #0F172A; }
    .dl-hover { transition: transform 220ms ease, opacity 360ms ease; }
    .dl-hover:hover { transform: translateY(-2px); }
    ${options.enableScrollAnimations ? '[data-reveal] { opacity: 0; transform: translateY(14px); transition: opacity 480ms ease, transform 480ms ease; } [data-reveal].is-visible { opacity: 1 !important; transform: translateY(0); }' : ''}
    @media (max-width: ${options.breakpoints[1] ?? 768}px) { main { padding: 16px; } }
    @media (max-width: ${options.breakpoints[2] ?? 390}px) { main { padding: 8px; } }
  </style>
</head>
<body>
  <main style="padding:24px;">
${rootNodes.map(renderNode).join('\n')}
  </main>${cmsBlock}
  ${
    options.enableScrollAnimations
      ? `<script>
    const obs = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) e.target.classList.add('is-visible');
    }, { threshold: 0.08 });
    document.querySelectorAll('[data-reveal]').forEach((el) => obs.observe(el));
  </script>`
      : ''
  }
</body>
</html>`;

  const redirectsFile = options.redirects.map((r) => `${r.from} ${r.to} ${r.status}`).join('\n');
  return { html, redirectsFile };
}
