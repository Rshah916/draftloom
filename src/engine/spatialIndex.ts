import RBush from 'rbush';
import type { DesignNode } from '@/types/editor';
import { getWorldBox } from './geometry';

export interface SpatialItem {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  id: string;
}

/**
 * R-tree spatial index for fast viewport culling with 1,000+ layers.
 */
export class NodeSpatialIndex {
  private readonly tree = new RBush<SpatialItem>();

  rebuild(nodesById: Record<string, DesignNode>, pageId: string): void {
    this.tree.clear();
    const items: SpatialItem[] = [];
    for (const node of Object.values(nodesById)) {
      if (node.pageId !== pageId || !node.visible) continue;
      const b = getWorldBox(node, nodesById);
      items.push({
        minX: b.x,
        minY: b.y,
        maxX: b.x + Math.max(1, b.width),
        maxY: b.y + Math.max(1, b.height),
        id: node.id
      });
    }
    this.tree.load(items);
  }

  queryViewport(
    minX: number,
    minY: number,
    maxX: number,
    maxY: number,
    overscan = 160
  ): Set<string> {
    const hits = this.tree.search({
      minX: minX - overscan,
      minY: minY - overscan,
      maxX: maxX + overscan,
      maxY: maxY + overscan
    });
    return new Set(hits.map((h) => h.id));
  }
}
