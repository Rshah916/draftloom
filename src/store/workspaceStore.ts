import { create } from 'zustand';
import type {
  FileRecord,
  FileType,
  FolderRecord,
  OpenFileTab,
  SidebarSection,
  Workspace
} from '@/types/domain';
import { getDraftloomAPI } from '@/lib/api';

export interface DragPayload {
  kind: 'file' | 'folder' | 'tab';
  id: string;
}

interface WorkspaceState {
  ready: boolean;
  workspaces: Workspace[];
  activeWorkspace: Workspace | null;
  folders: FolderRecord[];
  files: FileRecord[];
  openTabs: OpenFileTab[];
  activeFileTabId: string | null; // null => Home / Browser screen

  sidebarSection: SidebarSection;
  currentFolderId: string | null;
  expandedFolderIds: string[];

  searchQuery: string;
  filterType: FileType | 'all';
  dragPayload: DragPayload | null;

  hydrate: (payload: {
    workspaces: Workspace[];
    activeWorkspace: Workspace;
    folders: FolderRecord[];
    files: FileRecord[];
    openTabs: OpenFileTab[];
  }) => void;
  refreshWorkspaceData: () => Promise<void>;
  switchWorkspace: (workspaceId: string) => Promise<void>;
  createWorkspace: (name: string, iconColor?: string) => Promise<Workspace>;

  navigate: (section: SidebarSection, folderId?: string | null) => Promise<void>;
  toggleFolderExpanded: (folderId: string) => void;
  expandFolder: (folderId: string) => void;
  setSearchQuery: (q: string) => void;
  setFilterType: (t: FileType | 'all') => void;
  setDragPayload: (payload: DragPayload | null) => void;

  // Tabs
  openFileInTab: (fileId: string) => Promise<void>;
  closeFileTab: (fileId: string) => Promise<void>;
  activateHomeTab: () => Promise<void>;
  activateFileTab: (fileId: string) => Promise<void>;
  reorderFileTabs: (orderedIds: string[]) => Promise<void>;

  // Folder mutations
  createFolder: (input: { parentId: string | null; name: string; color?: string; description?: string }) => Promise<FolderRecord>;
  createProjectFolder: (input: { parentId: string | null; name: string; color?: string; description?: string; mode?: 'blank' | 'full_ux' }) => Promise<{ root: FolderRecord; subfolders: FolderRecord[] }>;
  updateFolder: (input: { id: string; name?: string; color?: string; description?: string; isStarred?: boolean }) => Promise<FolderRecord>;
  moveFolder: (id: string, targetParentId: string | null) => Promise<void>;
  duplicateFolder: (id: string) => Promise<FolderRecord>;
  trashFolder: (id: string) => Promise<void>;
  restoreFolder: (id: string) => Promise<{ restoredToDrafts: boolean; targetFolderName: string | null }>;
  deleteFolderPermanently: (id: string) => Promise<void>;

  // File mutations
  createFile: (input: { folderId: string | null; type: FileType; title: string; description?: string }) => Promise<FileRecord>;
  updateFile: (input: { id: string; title?: string; description?: string; isStarred?: boolean }) => Promise<FileRecord>;
  moveFile: (id: string, targetFolderId: string | null) => Promise<void>;
  duplicateFile: (id: string) => Promise<FileRecord>;
  trashFile: (id: string) => Promise<void>;
  restoreFile: (id: string) => Promise<{ restoredToDrafts: boolean; targetFolderName: string | null }>;
  deleteFilePermanently: (id: string) => Promise<void>;
  emptyTrash: () => Promise<{ deletedFolders: number; deletedFiles: number }>;
}

export const useWorkspaceStore = create<WorkspaceState>((set, get) => ({
  ready: false,
  workspaces: [],
  activeWorkspace: null,
  folders: [],
  files: [],
  openTabs: [],
  activeFileTabId: null,

  sidebarSection: 'recents',
  currentFolderId: null,
  expandedFolderIds: [],

  searchQuery: '',
  filterType: 'all',
  dragPayload: null,

  hydrate: ({ workspaces, activeWorkspace, folders, files, openTabs }) => {
    const activeTab = openTabs.find((t) => t.isActive)?.fileId ?? null;
    set({
      ready: true,
      workspaces,
      activeWorkspace,
      folders,
      files,
      openTabs,
      activeFileTabId: activeTab,
      expandedFolderIds: []
    });
  },

  refreshWorkspaceData: async () => {
    const ws = get().activeWorkspace;
    if (!ws) return;
    const api = getDraftloomAPI();
    const [workspaces, folders, files] = await Promise.all([
      api.listWorkspaces(),
      api.listFolders(ws.id),
      api.listFiles(ws.id)
    ]);
    const fileMap = new Map(files.map((f) => [f.id, f]));
    const openTabs = get()
      .openTabs.filter((t) => {
        const f = fileMap.get(t.fileId);
        return f && !f.isTrashed;
      })
      .map((t) => ({ ...t, file: fileMap.get(t.fileId) }));
    const activeFileTabId =
      get().activeFileTabId && openTabs.some((t) => t.fileId === get().activeFileTabId)
        ? get().activeFileTabId
        : null;
    set({ workspaces, folders, files, openTabs, activeFileTabId });
  },

  switchWorkspace: async (workspaceId) => {
    const api = getDraftloomAPI();
    await api.updateSettings({ activeWorkspaceId: workspaceId });
    const payload = await api.bootstrap();
    get().hydrate({
      workspaces: payload.workspaces,
      activeWorkspace: payload.activeWorkspace,
      folders: payload.folders,
      files: payload.files,
      openTabs: payload.openTabs
    });
    set({ sidebarSection: 'recents', currentFolderId: null, searchQuery: '' });
  },

  createWorkspace: async (name, iconColor) => {
    const api = getDraftloomAPI();
    const ws = await api.createWorkspace({ name, iconColor });
    await get().switchWorkspace(ws.id);
    return ws;
  },

  navigate: async (section, folderId = null) => {
    set({
      sidebarSection: section,
      currentFolderId: section === 'folder' ? folderId : null,
      activeFileTabId: null
    });
    const ws = get().activeWorkspace;
    if (ws && get().openTabs.some((t) => t.isActive)) {
      const openTabs = await getDraftloomAPI().setActiveTab(ws.id, null);
      set({ openTabs });
    }
    if (section === 'folder' && folderId) {
      get().expandFolder(folderId);
    }
  },

  toggleFolderExpanded: (folderId) => {
    set((s) => {
      const exists = s.expandedFolderIds.includes(folderId);
      return {
        expandedFolderIds: exists
          ? s.expandedFolderIds.filter((id) => id !== folderId)
          : [...s.expandedFolderIds, folderId]
      };
    });
  },

  expandFolder: (folderId) => {
    set((s) => {
      const folders = s.folders;
      const toExpand = new Set(s.expandedFolderIds);
      let curr = folders.find((f) => f.id === folderId);
      while (curr) {
        if (curr.parentId) toExpand.add(curr.parentId);
        curr = curr.parentId ? folders.find((f) => f.id === curr!.parentId) : undefined;
      }
      return { expandedFolderIds: Array.from(toExpand) };
    });
  },

  setSearchQuery: (searchQuery) => set({ searchQuery }),
  setFilterType: (filterType) => set({ filterType }),
  setDragPayload: (dragPayload) => set({ dragPayload }),

  openFileInTab: async (fileId) => {
    const ws = get().activeWorkspace;
    if (!ws) return;
    const api = getDraftloomAPI();
    const openTabs = await api.openTab(ws.id, fileId);
    const files = await api.listFiles(ws.id);
    set({ openTabs, files, activeFileTabId: fileId });
  },

  closeFileTab: async (fileId) => {
    const ws = get().activeWorkspace;
    if (!ws) return;
    const openTabs = await getDraftloomAPI().closeTab(ws.id, fileId);
    const active = openTabs.find((t) => t.isActive)?.fileId ?? null;
    set({ openTabs, activeFileTabId: active });
  },

  activateHomeTab: async () => {
    const ws = get().activeWorkspace;
    if (!ws) return;
    const openTabs = await getDraftloomAPI().setActiveTab(ws.id, null);
    set({ openTabs, activeFileTabId: null });
  },

  activateFileTab: async (fileId) => {
    const ws = get().activeWorkspace;
    if (!ws) return;
    const openTabs = await getDraftloomAPI().setActiveTab(ws.id, fileId);
    set({ openTabs, activeFileTabId: fileId });
  },

  reorderFileTabs: async (orderedIds) => {
    const ws = get().activeWorkspace;
    if (!ws) return;
    const openTabs = await getDraftloomAPI().reorderTabs(ws.id, orderedIds);
    set({ openTabs });
  },

  createFolder: async (input) => {
    const ws = get().activeWorkspace!;
    const folder = await getDraftloomAPI().createFolder({
      workspaceId: ws.id,
      ...input
    });
    await get().refreshWorkspaceData();
    if (input.parentId) get().expandFolder(input.parentId);
    return folder;
  },

  createProjectFolder: async (input) => {
    const ws = get().activeWorkspace!;
    const res = await getDraftloomAPI().createProjectFolder({
      workspaceId: ws.id,
      ...input
    });
    await get().refreshWorkspaceData();
    set((s) => ({
      expandedFolderIds: Array.from(new Set([...s.expandedFolderIds, ...(input.parentId ? [input.parentId] : []), res.root.id])),
      sidebarSection: 'folder',
      currentFolderId: res.root.id,
      activeFileTabId: null
    }));
    return res;
  },

  updateFolder: async (input) => {
    const folder = await getDraftloomAPI().updateFolder(input);
    await get().refreshWorkspaceData();
    return folder;
  },

  moveFolder: async (id, targetParentId) => {
    const folders = await getDraftloomAPI().moveFolder({ id, targetParentId });
    set({ folders });
    if (targetParentId) get().expandFolder(targetParentId);
  },

  duplicateFolder: async (id) => {
    const res = await getDraftloomAPI().duplicateFolder(id);
    await get().refreshWorkspaceData();
    return res.root;
  },

  trashFolder: async (id) => {
    await getDraftloomAPI().trashFolder(id);
    if (get().currentFolderId === id) {
      set({ sidebarSection: 'all_folders', currentFolderId: null });
    }
    await get().refreshWorkspaceData();
  },

  restoreFolder: async (id) => {
    const res = await getDraftloomAPI().restoreFolder(id);
    await get().refreshWorkspaceData();
    return res;
  },

  deleteFolderPermanently: async (id) => {
    await getDraftloomAPI().deleteFolderPermanently(id);
    await get().refreshWorkspaceData();
  },

  createFile: async (input) => {
    const ws = get().activeWorkspace!;
    const file = await getDraftloomAPI().createFile({
      workspaceId: ws.id,
      ...input
    });
    await get().refreshWorkspaceData();
    return file;
  },

  updateFile: async (input) => {
    const file = await getDraftloomAPI().updateFile(input);
    await get().refreshWorkspaceData();
    return file;
  },

  moveFile: async (id, targetFolderId) => {
    await getDraftloomAPI().moveFile({ id, targetFolderId });
    await get().refreshWorkspaceData();
  },

  duplicateFile: async (id) => {
    const file = await getDraftloomAPI().duplicateFile(id);
    await get().refreshWorkspaceData();
    return file;
  },

  trashFile: async (id) => {
    await getDraftloomAPI().trashFile(id);
    await get().refreshWorkspaceData();
  },

  restoreFile: async (id) => {
    const res = await getDraftloomAPI().restoreFile(id);
    await get().refreshWorkspaceData();
    return res;
  },

  deleteFilePermanently: async (id) => {
    await getDraftloomAPI().deleteFilePermanently(id);
    await get().refreshWorkspaceData();
  },

  emptyTrash: async () => {
    const ws = get().activeWorkspace!;
    const res = await getDraftloomAPI().emptyTrash(ws.id);
    await get().refreshWorkspaceData();
    return res;
  }
}));
