import * as Y from 'yjs';

export interface CursorPresence {
  clientId: string;
  name: string;
  color: string;
  x: number;
  y: number;
  activePageId: string | null;
  updatedAt: number;
}

export interface RealtimeTransport {
  sendDelta: (updateBase64: string) => void;
  sendCursor: (cursor: CursorPresence) => void;
  disconnect: () => void;
}

/**
 * Local-safe Yjs collaboration adapter for Phase 8 multiplayer cursors & CRDT deltas.
 * Stays completely idle offline; plug in Supabase Realtime Broadcast ONLY after user approval.
 */
export class CollaborationAdapter {
  private readonly doc: Y.Doc;
  private transport: RealtimeTransport | null = null;
  public readonly cursors = new Map<string, CursorPresence>();

  constructor(doc: Y.Doc) {
    this.doc = doc;
  }

  attach(transport: RealtimeTransport): void {
    this.transport = transport;
    this.doc.on('update', this.handleLocalUpdate);
  }

  detach(): void {
    this.doc.off('update', this.handleLocalUpdate);
    this.transport?.disconnect();
    this.transport = null;
    this.cursors.clear();
  }

  applyRemoteDelta(update: Uint8Array): void {
    Y.applyUpdate(this.doc, update, 'remote');
  }

  updateRemoteCursor(cursor: CursorPresence): void {
    this.cursors.set(cursor.clientId, cursor);
  }

  private handleLocalUpdate = (update: Uint8Array, origin: unknown): void => {
    if (origin === 'remote' || !this.transport) return;
    let bin = '';
    for (let i = 0; i < update.length; i++) bin += String.fromCharCode(update[i]);
    this.transport.sendDelta(btoa(bin));
  };
}
