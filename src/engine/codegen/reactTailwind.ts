import type { DesignNode, DesignVariable } from '@/types/editor';
import { resolveNodeFill, resolveNodeRadius, resolveNodeText } from '../svgExport';

function toComponentName(name: string): string {
  const cleaned = name
    .replace(/[^a-zA-Z0-9\s]/g, ' ')
    .trim()
    .split(/\s+/)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join('');
  return cleaned || 'DraftloomScreen';
}

function escJsx(str: string): string {
  return str.replaceAll('{', '&#123;').replaceAll('}', '&#125;');
}

/**
 * Generates clean, readable React + Tailwind CSS component code for a frame or page.
 * 100% offline, deterministic, free.
 */
export function generateReactTailwindCode(
  rootNodes: DesignNode[],
  nodesById: Record<string, DesignNode>,
  variables: DesignVariable[],
  activeModeId: string,
  componentName = 'DraftloomScreen'
): string {
  const renderNode = (node: DesignNode, indent: string): string => {
    if (!node.visible) return '';
    const fill = resolveNodeFill(node, variables, activeModeId);
    const radius = resolveNodeRadius(node, variables, activeModeId);
    const cls: string[] = [];

    if (node.autoLayout.enabled && node.autoLayout.direction !== 'none') {
      cls.push('flex');
      cls.push(node.autoLayout.direction === 'vertical' ? 'flex-col' : node.autoLayout.direction === 'wrap' ? 'flex-wrap' : 'flex-row');
      if (node.autoLayout.gap > 0) cls.push(`gap-[${node.autoLayout.gap}px]`);
      cls.push(
        `pt-[${node.autoLayout.paddingTop}px] pr-[${node.autoLayout.paddingRight}px] pb-[${node.autoLayout.paddingBottom}px] pl-[${node.autoLayout.paddingLeft}px]`
      );
    } else if (node.parentId) {
      cls.push('absolute', `left-[${Math.round(node.x)}px]`, `top-[${Math.round(node.y)}px]`);
    } else {
      cls.push('relative');
    }

    cls.push(`w-[${Math.round(node.width)}px]`, `h-[${Math.round(node.height)}px]`);
    if (radius > 0 && node.type !== 'ellipse') cls.push(`rounded-[${radius}px]`);
    if (node.type === 'ellipse') cls.push('rounded-full');
    if (node.opacity < 1) cls.push(`opacity-[${Math.round(node.opacity * 100)}%]`);
    if (node.clipContent) cls.push('overflow-hidden');

    if (node.type === 'text') {
      const content = escJsx(resolveNodeText(node, variables, activeModeId));
      cls.push(`text-[${node.fontSize}px]`, `font-[${node.fontWeight}]`, `text-[${fill}]`);
      if (node.textAlign === 'center') cls.push('text-center');
      if (node.textAlign === 'right') cls.push('text-right');
      return `${indent}<p className="${cls.join(' ')}">${content}</p>`;
    }

    if (node.type === 'image' && node.imageSrc) {
      cls.push('object-cover');
      return `${indent}<img src="${node.imageSrc}" alt="${escJsx(node.name)}" className="${cls.join(' ')}" />`;
    }

    if (fill && fill !== 'transparent') cls.push(`bg-[${fill}]`);
    if (node.stroke && node.stroke !== 'transparent' && node.strokeWidth > 0) {
      cls.push(`border-[${node.strokeWidth}px]`, `border-[${node.stroke}]`);
    }

    const kids = node.childrenIds
      .map((cid) => nodesById[cid])
      .filter((c): c is DesignNode => Boolean(c))
      .map((c) => renderNode(c, `${indent}  `))
      .filter(Boolean)
      .join('\n');

    if (!kids) {
      return `${indent}<div className="${cls.join(' ')}" />`;
    }
    return `${indent}<div className="${cls.join(' ')}">\n${kids}\n${indent}</div>`;
  };

  const fnName = toComponentName(componentName);
  const body = rootNodes
    .map((n) => renderNode(n, '      '))
    .filter(Boolean)
    .join('\n');

  return `import React from 'react';

export function ${fnName}() {
  return (
    <div className="relative min-h-screen w-full overflow-auto bg-[#F5F6F8] p-8">
${body || '      {/* Empty canvas */}'}
    </div>
  );
}
`;
}
