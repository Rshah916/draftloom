/**
 * Lightweight strict SVG sanitizer (strips <script>, <foreignObject>, on* attributes, and javascript: URIs).
 */
export function sanitizeSvg(rawSvg: string): string {
  let out = rawSvg;
  // Remove dangerous elements and their contents
  out = out.replace(/<script[\s\S]*?<\/script>/gi, '');
  out = out.replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, '');
  out = out.replace(/<iframe[\s\S]*?<\/iframe>/gi, '');
  out = out.replace(/<object[\s\S]*?<\/object>/gi, '');
  out = out.replace(/<embed[^>]*>/gi, '');
  // Remove inline event handlers (onclick, onload, onerror, ...)
  out = out.replace(/\s+on[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '');
  // Remove javascript: or data:text/html URIs in href/xlink:href/src
  out = out.replace(/(href|xlink:href|src)\s*=\s*(['"])\s*(javascript:|data:text\/html)[^'"]*\2/gi, '$1=""');
  return out;
}
