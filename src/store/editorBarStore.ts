import { create } from 'zustand';

export interface ActiveEditorBarActions {
  fileId: string;
  onImportMedia: () => void;
  onFitView: () => void;
  onExport: (nodeId: string | null, scale: 1 | 2 | 3, format: 'png' | 'svg' | 'pdf') => void;
  onExportReact: () => void;
  onExportStaticSite: () => void;
  onOpenHistory: () => void;
  onSaveNow: () => void;
  onOpenShare: () => void;
}

interface EditorBarState {
  actions: ActiveEditorBarActions | null;
  setActions: (actions: ActiveEditorBarActions | null) => void;
}

export const useEditorBarStore = create<EditorBarState>((set) => ({
  actions: null,
  setActions: (actions) => set({ actions })
}));
