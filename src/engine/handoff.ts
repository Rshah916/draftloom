import type { DesignNode, DesignVariable } from '@/types/editor';

export interface HandoffSpec {
  css: string;
  tailwind: string;
  tokenSummary: Array<{ prop: string; tokenName: string; value: string }>;
}

export function generateHandoffSpec(
  node: DesignNode,
  variables: DesignVariable[],
  activeModeId: string
): HandoffSpec {
  const varById = new Map(variables.map((v) => [v.id, v]));
  const tokenSummary: HandoffSpec['tokenSummary'] = [];

  const getTokenVal = (prop: keyof DesignNode['tokenBindings'], fallback: string) => {
    const vid = node.tokenBindings[prop];
    if (!vid) return fallback;
    const v = varById.get(vid);
    if (!v) return fallback;
    const val = String(v.valuesByMode[activeModeId] ?? fallback);
    tokenSummary.push({ prop, tokenName: `${v.collection}/${v.name}`, value: val });
    return val;
  };

  const lines: string[] = [];
  const tw: string[] = [];

  lines.push(`width: ${Math.round(node.width)}px;`);
  lines.push(`height: ${Math.round(node.height)}px;`);
  tw.push(`w-[${Math.round(node.width)}px]`, `h-[${Math.round(node.height)}px]`);

  if (node.autoLayout.enabled && node.autoLayout.direction !== 'none') {
    const al = node.autoLayout;
    lines.push('display: flex;');
    lines.push(`flex-direction: ${al.direction === 'vertical' ? 'column' : 'row'};`);
    if (al.direction === 'wrap') lines.push('flex-wrap: wrap;');
    lines.push(`gap: ${al.gap}px;`);
    lines.push(`padding: ${al.paddingTop}px ${al.paddingRight}px ${al.paddingBottom}px ${al.paddingLeft}px;`);
    tw.push('flex', al.direction === 'vertical' ? 'flex-col' : 'flex-row', `gap-[${al.gap}px]`);
  }

  const fillVal = getTokenVal('fill', node.fill);
  if (node.type === 'text') {
    lines.push(`color: ${fillVal};`);
    lines.push(`font-family: "${node.fontFamily}", sans-serif;`);
    lines.push(`font-size: ${node.fontSize}px;`);
    lines.push(`font-weight: ${node.fontWeight};`);
    lines.push(`line-height: ${node.lineHeight};`);
    if (node.letterSpacing !== 0) lines.push(`letter-spacing: ${node.letterSpacing}px;`);
    lines.push(`text-align: ${node.textAlign};`);
    tw.push(`text-[${node.fontSize}px]`, `font-[${node.fontWeight}]`, `text-[${fillVal}]`);
  } else if (fillVal && fillVal !== 'transparent') {
    lines.push(`background-color: ${fillVal};`);
    tw.push(`bg-[${fillVal}]`);
  }

  const strokeVal = getTokenVal('stroke', node.stroke);
  if (strokeVal && strokeVal !== 'transparent' && node.strokeWidth > 0) {
    lines.push(`border: ${node.strokeWidth}px solid ${strokeVal};`);
    tw.push(`border`, `border-[${strokeVal}]`);
  }

  const radiusVal = getTokenVal('cornerRadius', String(node.cornerRadius));
  if (Number(radiusVal) > 0) {
    lines.push(`border-radius: ${radiusVal}px;`);
    tw.push(`rounded-[${radiusVal}px]`);
  }

  if (node.opacity < 1) {
    lines.push(`opacity: ${node.opacity.toFixed(2)};`);
    tw.push(`opacity-[${Math.round(node.opacity * 100)}%]`);
  }

  const shadow = node.effects.find((e) => e.visible && e.type === 'drop-shadow');
  if (shadow) {
    lines.push(`box-shadow: ${shadow.x}px ${shadow.y}px ${shadow.blur}px ${shadow.color};`);
  }

  return {
    css: lines.join('\n'),
    tailwind: tw.join(' '),
    tokenSummary
  };
}
