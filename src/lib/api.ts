import type { DraftloomAPI } from '@/types/ipc';

export function getDraftloomAPI(): DraftloomAPI {
  if (!window.draftloom) {
    throw new Error('Draftloom desktop bridge is unavailable. Run inside the Electron desktop app.');
  }
  return window.draftloom;
}
