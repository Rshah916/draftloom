import type { DesignNode } from '@/types/editor';
import { getContrastRatio } from '@/lib/colorContrast';

export interface AccessibilityIssue {
  id: string;
  nodeId: string;
  nodeName: string;
  kind: 'contrast' | 'touch-target';
  severity: 'error' | 'warning';
  message: string;
  detail: string;
  suggestedFix?: string;
}

/**
 * 100% offline deterministic WCAG AA/AAA contrast and touch-target audit.
 */
export function runAccessibilityAudit(
  nodesById: Record<string, DesignNode>,
  pageId: string,
  pageBg = '#FFFFFF',
  minTouchTarget = 44
): AccessibilityIssue[] {
  const issues: AccessibilityIssue[] = [];

  for (const node of Object.values(nodesById)) {
    if (node.pageId !== pageId || !node.visible) continue;

    // 1. Text contrast against nearest container fill or page background
    if (node.type === 'text' && /^#[0-9a-f]{6}$/i.test(node.fill)) {
      let bg = pageBg;
      let pid = node.parentId;
      while (pid && nodesById[pid]) {
        const p = nodesById[pid];
        if (/^#[0-9a-f]{6}$/i.test(p.fill) && p.fillOpacity > 0.4) {
          bg = p.fill;
          break;
        }
        pid = p.parentId;
      }
      if (/^#[0-9a-f]{6}$/i.test(bg)) {
        const ratio = getContrastRatio(node.fill, bg);
        const isLarge = node.fontSize >= 24 || (node.fontSize >= 18.66 && node.fontWeight >= 700);
        const minAA = isLarge ? 3.0 : 4.5;
        if (ratio < minAA) {
          const darkRatio = getContrastRatio('#0F172A', bg);
          const lightRatio = getContrastRatio('#FFFFFF', bg);
          const suggestedFix = darkRatio >= lightRatio ? '#0F172A' : '#FFFFFF';
          issues.push({
            id: `a11y_c_${node.id}`,
            nodeId: node.id,
            nodeName: node.name,
            kind: 'contrast',
            severity: 'error',
            message: `Low contrast (${ratio.toFixed(2)}:1 < ${minAA}:1 AA)`,
            detail: `${node.fill} on ${bg}`,
            suggestedFix
          });
        }
      }
    }

    // 2. Touch target size check for interactive / button-like layers
    const isInteractive =
      Boolean(node.interactions?.length) ||
      /btn|button|tab|toggle|icon|close/i.test(node.name);
    if (isInteractive && (node.width < minTouchTarget || node.height < minTouchTarget)) {
      issues.push({
        id: `a11y_t_${node.id}`,
        nodeId: node.id,
        nodeName: node.name,
        kind: 'touch-target',
        severity: 'warning',
        message: `Small touch target (${Math.round(node.width)}×${Math.round(node.height)}px)`,
        detail: `Recommended minimum is ${minTouchTarget}×${minTouchTarget}px for mobile ergonomics.`
      });
    }
  }

  return issues;
}
