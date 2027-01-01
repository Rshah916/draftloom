import { z } from 'zod';
import type { ThemeConfig } from './theme';

export const MAX_FOLDER_DEPTH = 10;

export const FileTypeSchema = z.enum(['design', 'whiteboard', 'prototype']);
export type FileType = z.infer<typeof FileTypeSchema>;

export const SystemFolderRoleSchema = z.enum([
  'research',
  'wireframes',
  'ui_design',
  'components',
  'assets',
  'prototype',
  'handoff'
]);
export type SystemFolderRole = z.infer<typeof SystemFolderRoleSchema>;

export const UiModeSchema = z.enum(['pro', 'simple']);
export type UiMode = z.infer<typeof UiModeSchema>;

export const AppThemeSchema = z.enum(['dark', 'light']);
export type AppTheme = z.infer<typeof AppThemeSchema>;

export const BrowserViewModeSchema = z.enum(['grid', 'list']);
export type BrowserViewMode = z.infer<typeof BrowserViewModeSchema>;

export const SortFieldSchema = z.enum(['updated_at', 'created_at', 'name', 'type']);
export type SortField = z.infer<typeof SortFieldSchema>;

export const SortDirSchema = z.enum(['asc', 'desc']);
export type SortDir = z.infer<typeof SortDirSchema>;

export const SidebarSectionSchema = z.enum([
  'recents',
  'drafts',
  'all_folders',
  'folder',
  'starred',
  'community',
  'trash',
  'design_systems',
  'credits',
  'settings'
]);
export type SidebarSection = z.infer<typeof SidebarSectionSchema>;

export interface FolderColorOption {
  id: string;
  label: string;
  hex: string;
}

export const FOLDER_COLORS: FolderColorOption[] = [
  { id: 'slate', label: 'Slate', hex: '#64748B' },
  { id: 'blue', label: 'Cobalt', hex: '#2563EB' },
  { id: 'indigo', label: 'Indigo', hex: '#4F46E5' },
  { id: 'violet', label: 'Violet', hex: '#7C3AED' },
  { id: 'teal', label: 'Teal', hex: '#0D9488' },
  { id: 'emerald', label: 'Emerald', hex: '#059669' },
  { id: 'amber', label: 'Amber', hex: '#D97706' },
  { id: 'orange', label: 'Coral', hex: '#EA580C' },
  { id: 'rose', label: 'Rose', hex: '#DB2777' },
  { id: 'red', label: 'Crimson', hex: '#DC2626' }
];

export const PROJECT_SUBFOLDERS: Array<{
  role: SystemFolderRole;
  name: string;
  color: string;
  description: string;
}> = [
  { role: 'research', name: 'Research', color: '#7C3AED', description: 'Interviews, whiteboards, synthesis, and insights' },
  { role: 'wireframes', name: 'Wireframes', color: '#64748B', description: 'Low-fidelity flows and early explorations' },
  { role: 'ui_design', name: 'UI Design', color: '#2563EB', description: 'High-fidelity screens and final layouts' },
  { role: 'components', name: 'Components', color: '#0D9488', description: 'Reusable components, variants, and styles' },
  { role: 'assets', name: 'Assets', color: '#D97706', description: 'Images, icons, SVGs, and exported media' },
  { role: 'prototype', name: 'Prototype', color: '#DB2777', description: 'Interactive flows and clickable demos' },
  { role: 'handoff', name: 'Handoff', color: '#059669', description: 'Specs, tokens, and dev-ready exports' }
];

export interface Workspace {
  id: string;
  name: string;
  description: string;
  iconColor: string;
  isPersonal: boolean;
  cloudTeamId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface FolderRecord {
  id: string;
  workspaceId: string;
  parentId: string | null;
  name: string;
  color: string;
  depth: number;
  isProjectRoot: boolean;
  systemRole: SystemFolderRole | null;
  description: string;
  isStarred: boolean;
  sortOrder: number;
  isTrashed: boolean;
  trashedAt: string | null;
  trashedWithParentId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CanvasPreviewNode {
  id: string;
  type: string;
  x: number;
  y: number;
  width: number;
  height: number;
  fill?: string;
  stroke?: string;
  cornerRadius?: number;
  text?: string;
}

export interface CanvasPreviewData {
  pageName: string;
  backgroundColor: string;
  nodeCount: number;
  nodes: CanvasPreviewNode[];
}

export interface FileRecord {
  id: string;
  workspaceId: string;
  folderId: string | null;
  type: FileType;
  title: string;
  description: string;
  thumbnailPath: string | null;
  canvasPreview: CanvasPreviewData | null;
  yjsClock: number;
  activePageId: string | null;
  pageCount: number;
  isStarred: boolean;
  isTrashed: boolean;
  trashedAt: string | null;
  trashedWithParentId: string | null;
  lastOpenedAt: string | null;
  remixedFromItemId: string | null;
  remixedFromAuthor: string | null;
  cloudFileId: string | null;
  cloudSyncStatus: 'local' | 'synced' | 'dirty' | 'conflict';
  cloudSyncedAt: string | null;
  schemaVersion: number;
  createdAt: string;
  updatedAt: string;
}

export interface OpenFileTab {
  fileId: string;
  workspaceId: string;
  tabOrder: number;
  isActive: boolean;
  openedAt: string;
  file?: FileRecord;
}

export interface AppSettings {
  uiMode: UiMode;
  appTheme: AppTheme;
  themeConfig: ThemeConfig;
  viewMode: BrowserViewMode;
  sortBy: SortField;
  sortDir: SortDir;
  tourCompleted: boolean;
  nudgeSmall: number;
  nudgeLarge: number;
  gridBase: number;
  activeWorkspaceId: string;
  updateRepo: string;
  autoCheckUpdates: boolean;
}

export interface UpdateStatusPayload {
  state: 'idle' | 'unconfigured' | 'checking' | 'available' | 'up-to-date' | 'downloading' | 'downloaded' | 'error';
  version?: string;
  releaseNotes?: string;
  progress?: number;
  message?: string;
  checkedAt?: string;
}

export interface RecoverySessionInfo {
  id: string;
  workspaceId: string;
  fileId: string | null;
  fileTitle: string | null;
  startedAt: string;
  lastHeartbeatAt: string;
}

export interface SearchResults {
  query: string;
  folders: FolderRecord[];
  files: FileRecord[];
}

export interface SecretStatus {
  key: 'gemini_api_key';
  configured: boolean;
  encryptionAvailable: boolean;
  updatedAt: string | null;
}

export interface AppInfo {
  name: string;
  version: string;
  platform: string;
  arch: string;
  electronVersion: string;
  nodeVersion: string;
  userDataPath: string;
  dbPath: string;
  safeStorageAvailable: boolean;
}

export interface BackupResult {
  canceled?: boolean;
  filePath?: string;
  exportedFolders: number;
  exportedFiles: number;
  importedFolders?: number;
  importedFiles?: number;
}

export interface PlannedDesignSystem {
  repoSlug: string;
  name: string;
  licenseSpdx: string;
  licenseUrl: string;
  notes: string;
}

export const PLANNED_DESIGN_SYSTEMS: PlannedDesignSystem[] = [
  {
    repoSlug: 'shadcn-ui/ui',
    name: 'shadcn/ui',
    licenseSpdx: 'MIT',
    licenseUrl: 'https://github.com/shadcn-ui/ui/blob/main/LICENSE.md',
    notes: 'Planned Phase 5: rebuild core components as editable canvas layers; preserve copyright notice.'
  },
  {
    repoSlug: 'material-components/material-web',
    name: 'Material Web (M3)',
    licenseSpdx: 'Apache-2.0',
    licenseUrl: 'https://github.com/material-components/material-web/blob/main/LICENSE',
    notes: 'Planned Phase 5: rebuild Material 3 patterns as editable layers; preserve Apache-2.0 notice.'
  },
  {
    repoSlug: 'microsoft/fluentui',
    name: 'Fluent UI',
    licenseSpdx: 'MIT (code)',
    licenseUrl: 'https://github.com/microsoft/fluentui/blob/master/LICENSE',
    notes: 'Planned Phase 5: code patterns only; exclude Microsoft logos, brand icons, and proprietary fonts.'
  },
  {
    repoSlug: 'carbon-design-system/carbon',
    name: 'Carbon Design System',
    licenseSpdx: 'Apache-2.0',
    licenseUrl: 'https://github.com/carbon-design-system/carbon/blob/main/LICENSE',
    notes: 'Planned Phase 5: rebuild patterns & spacing tokens; preserve Apache-2.0 notice.'
  },
  {
    repoSlug: 'primer/react',
    name: 'Primer React',
    licenseSpdx: 'MIT',
    licenseUrl: 'https://github.com/primer/react/blob/main/LICENSE',
    notes: 'Planned Phase 5: rebuild core components as editable layers; preserve copyright notice.'
  },
  {
    repoSlug: 'ant-design/ant-design',
    name: 'Ant Design',
    licenseSpdx: 'MIT',
    licenseUrl: 'https://github.com/ant-design/ant-design/blob/master/LICENSE',
    notes: 'Planned Phase 5: rebuild core components as editable layers; preserve copyright notice.'
  },
  {
    repoSlug: 'lucide-icons/lucide',
    name: 'Lucide Icons',
    licenseSpdx: 'ISC (+ Feather MIT)',
    licenseUrl: 'https://github.com/lucide-icons/lucide/blob/main/LICENSE',
    notes: 'Currently bundled as UI icons; full ISC/Feather attribution notice displayed on Credits page.'
  }
];

export const FILE_TYPE_META: Record<FileType, { label: string; shortLabel: string; color: string; bgClass: string; phaseReady: number }> = {
  design: {
    label: 'Design file',
    shortLabel: 'Design',
    color: '#2563EB',
    bgClass: 'bg-blue-500/12 text-blue-600 dark:text-blue-400',
    phaseReady: 2
  },
  whiteboard: {
    label: 'Whiteboard',
    shortLabel: 'Whiteboard',
    color: '#7C3AED',
    bgClass: 'bg-violet-500/12 text-violet-600 dark:text-violet-400',
    phaseReady: 4
  },
  prototype: {
    label: 'Prototype',
    shortLabel: 'Prototype',
    color: '#DB2777',
    bgClass: 'bg-pink-500/12 text-pink-600 dark:text-pink-400',
    phaseReady: 3
  }
};
