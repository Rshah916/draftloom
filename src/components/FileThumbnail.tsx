import { GitBranch, LayoutGrid, PlayCircle } from 'lucide-react';
import type { CanvasPreviewData, FileType } from '@/types/domain';
import { getRelativeLuminance } from '@/lib/colorContrast';

interface FileThumbnailProps {
  type: FileType;
  thumbnailPath: string | null;
  canvasPreview: CanvasPreviewData | null;
}

/**
 * Renders a file's thumbnail strictly from real canvas data:
 * 1. Saved PNG snapshot via app-asset:// (populated by the Konva editor in Phase 2+)
 * 2. Live vector projection of real Y.Doc canvas nodes
 * 3. Honest blank canvas surface using the file's real page background and name
 */
export function FileThumbnail({ type, thumbnailPath, canvasPreview }: FileThumbnailProps) {
  if (thumbnailPath) {
    const src = thumbnailPath.startsWith('app-asset://')
      ? thumbnailPath
      : `app-asset://local/${encodeURIComponent(thumbnailPath)}`;
    return (
      <img
        src={src}
        alt=""
        className="h-full w-full object-cover"
        draggable={false}
      />
    );
  }

  const nodes = canvasPreview?.nodes ?? [];
  const bg = canvasPreview?.backgroundColor ?? (type === 'whiteboard' ? '#F8F9FB' : '#1E222A');
  const isLightBg = getRelativeLuminance(bg) > 0.45;
  const dotColor = isLightBg ? 'rgba(15,23,42,0.14)' : 'rgba(255,255,255,0.12)';
  const labelColor = isLightBg ? '#475569' : '#A8B3C5';

  // Real nodes exist in Y.Doc -> compute bounding box and project them cleanly
  if (nodes.length > 0) {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const n of nodes) {
      if (n.x < minX) minX = n.x;
      if (n.y < minY) minY = n.y;
      if (n.x + n.width > maxX) maxX = n.x + n.width;
      if (n.y + n.height > maxY) maxY = n.y + n.height;
    }
    const contentW = Math.max(1, maxX - minX);
    const contentH = Math.max(1, maxY - minY);
    const pad = Math.max(contentW, contentH) * 0.1;
    const vbX = minX - pad;
    const vbY = minY - pad;
    const vbW = contentW + pad * 2;
    const vbH = contentH + pad * 2;

    return (
      <svg
        viewBox={`${vbX} ${vbY} ${vbW} ${vbH}`}
        className="h-full w-full"
        preserveAspectRatio="xMidYMid meet"
        style={{ backgroundColor: bg }}
      >
        {nodes.map((n) => {
          const rx = n.cornerRadius ?? (n.type === 'sticky' ? 6 : 0);
          if (n.type === 'ellipse') {
            return (
              <ellipse
                key={n.id}
                cx={n.x + n.width / 2}
                cy={n.y + n.height / 2}
                rx={n.width / 2}
                ry={n.height / 2}
                fill={n.fill ?? 'rgba(91,147,255,0.28)'}
                stroke={n.stroke}
                strokeWidth={n.stroke ? 2 : 0}
              />
            );
          }
          if (n.type === 'text') {
            return (
              <text
                key={n.id}
                x={n.x}
                y={n.y + Math.min(n.height, 16)}
                fill={n.fill ?? (isLightBg ? '#0F172A' : '#F1F5F9')}
                fontSize={Math.max(10, Math.min(28, n.height * 0.75))}
                fontFamily="Inter, sans-serif"
              >
                {n.text ?? ''}
              </text>
            );
          }
          return (
            <rect
              key={n.id}
              x={n.x}
              y={n.y}
              width={n.width}
              height={n.height}
              rx={rx}
              fill={n.fill ?? (isLightBg ? '#FFFFFF' : '#2C3340')}
              stroke={n.stroke ?? (isLightBg ? 'rgba(15,23,42,0.12)' : 'rgba(255,255,255,0.12)')}
              strokeWidth={1.5}
            />
          );
        })}
      </svg>
    );
  }

  // Honest blank real-canvas surface (0 layers in Y.Doc)
  const Icon = type === 'whiteboard' ? GitBranch : type === 'prototype' ? PlayCircle : LayoutGrid;

  return (
    <div
      className="relative flex h-full w-full items-center justify-center overflow-hidden"
      style={{
        backgroundColor: bg,
        backgroundImage: `radial-gradient(${dotColor} 1px, transparent 1px)`,
        backgroundSize: '16px 16px'
      }}
    >
      <div
        className="flex flex-col items-center gap-2 rounded-lg px-4 py-2 text-center"
        style={{ color: labelColor }}
      >
        <Icon className="h-5 w-5 opacity-75" />
        <span className="dl-t-xs font-medium opacity-85">
          {canvasPreview?.pageName ?? 'Page 1'} • Blank canvas
        </span>
      </div>
    </div>
  );
}
