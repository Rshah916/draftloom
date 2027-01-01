import type { DraftloomAPI } from '../../src/types/ipc';

declare global {
  interface Window {
    draftloom?: DraftloomAPI;
  }
}

export {};
