import { z } from 'zod';
import {
  AppInfo,
  AppSettings,
  AppThemeSchema,
  BackupResult,
  BrowserViewModeSchema,
  FileRecord,
  FileTypeSchema,
  FolderRecord,
  OpenFileTab,
  RecoverySessionInfo,
  SearchResults,
  SecretStatus,
  SortDirSchema,
  SortFieldSchema,
  UiModeSchema,
  UpdateStatusPayload,
  Workspace
} from './domain';

import { ThemeConfigSchema, type ThemeConfig } from './theme';
import type { DtcgTokenDocument, SharedLibraryItem } from './editor';
import type {
  BoardCommentRecord,
  CaseStudyRecord,
  InsightScreenLinkRecord,
  InterviewRecord,
  ResearchInsightRecord,
  WorkspaceFrameOption
} from './research';

export const HexColorSchema = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Color must be a 6-digit hex string');

export const CreateFolderInputSchema = z.object({
  workspaceId: z.string().min(1),
  parentId: z.string().min(1).nullable().default(null),
  name: z.string().trim().min(1, 'Folder name is required').max(120),
  color: HexColorSchema.optional(),
  description: z.string().max(500).optional()
});
export type CreateFolderInput = z.infer<typeof CreateFolderInputSchema>;

export const ProjectTemplateModeSchema = z.enum(['blank', 'full_ux']);
export type ProjectTemplateMode = z.infer<typeof ProjectTemplateModeSchema>;

export const CreateProjectInputSchema = z.object({
  workspaceId: z.string().min(1),
  parentId: z.string().min(1).nullable().default(null),
  name: z.string().trim().min(1, 'Project name is required').max(120),
  color: HexColorSchema.optional(),
  description: z.string().max(500).optional(),
  mode: ProjectTemplateModeSchema.default('blank')
});
export type CreateProjectInput = z.input<typeof CreateProjectInputSchema>;

export const UpdateFolderInputSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1).max(120).optional(),
  color: HexColorSchema.optional(),
  description: z.string().max(500).optional(),
  isStarred: z.boolean().optional()
});
export type UpdateFolderInput = z.infer<typeof UpdateFolderInputSchema>;

export const MoveFolderInputSchema = z.object({
  id: z.string().min(1),
  targetParentId: z.string().min(1).nullable()
});
export type MoveFolderInput = z.infer<typeof MoveFolderInputSchema>;

export const CreateFileInputSchema = z.object({
  workspaceId: z.string().min(1),
  folderId: z.string().min(1).nullable().default(null),
  type: FileTypeSchema,
  title: z.string().trim().min(1, 'File title is required').max(160),
  description: z.string().max(500).optional()
});
export type CreateFileInput = z.infer<typeof CreateFileInputSchema>;

export const UpdateFileInputSchema = z.object({
  id: z.string().min(1),
  title: z.string().trim().min(1).max(160).optional(),
  description: z.string().max(500).optional(),
  isStarred: z.boolean().optional(),
  markOpened: z.boolean().optional()
});
export type UpdateFileInput = z.infer<typeof UpdateFileInputSchema>;

export const MoveFileInputSchema = z.object({
  id: z.string().min(1),
  targetFolderId: z.string().min(1).nullable()
});
export type MoveFileInput = z.infer<typeof MoveFileInputSchema>;

export const UpdateSettingsInputSchema = z.object({
  uiMode: UiModeSchema.optional(),
  appTheme: AppThemeSchema.optional(),
  themeConfig: ThemeConfigSchema.optional(),
  viewMode: BrowserViewModeSchema.optional(),
  sortBy: SortFieldSchema.optional(),
  sortDir: SortDirSchema.optional(),
  tourCompleted: z.boolean().optional(),
  nudgeSmall: z.number().int().min(1).max(16).optional(),
  nudgeLarge: z.number().int().min(2).max(64).optional(),
  gridBase: z.number().int().min(2).max(32).optional(),
  activeWorkspaceId: z.string().min(1).optional(),
  updateRepo: z
    .string()
    .trim()
    .max(140)
    .refine(
      (v) => v === '' || /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(v),
      'Use owner/repo format (e.g. yourname/draftloom)'
    )
    .optional(),
  autoCheckUpdates: z.boolean().optional()
});
export type UpdateSettingsInput = z.infer<typeof UpdateSettingsInputSchema>;

export const CreateWorkspaceInputSchema = z.object({
  name: z.string().trim().min(1).max(100),
  description: z.string().max(400).optional(),
  iconColor: HexColorSchema.optional()
});
export type CreateWorkspaceInput = z.infer<typeof CreateWorkspaceInputSchema>;

export const ExportBackupInputSchema = z.object({
  scope: z.enum(['workspace', 'folder', 'file']),
  workspaceId: z.string().min(1),
  targetId: z.string().min(1).optional()
});
export type ExportBackupInput = z.infer<typeof ExportBackupInputSchema>;

export const WorkspaceSnapshot = z.object({}).passthrough();

export interface BootstrapPayload {
  appInfo: AppInfo;
  settings: AppSettings;
  workspaces: Workspace[];
  activeWorkspace: Workspace;
  folders: FolderRecord[];
  files: FileRecord[];
  openTabs: OpenFileTab[];
  recoverySessions: RecoverySessionInfo[];
  geminiKeyStatus: SecretStatus;
}

export interface RestoreResult {
  restoredToDrafts: boolean;
  targetFolderName: string | null;
}

export type MenuCommand =
  | 'new-design'
  | 'new-whiteboard'
  | 'new-prototype'
  | 'new-folder'
  | 'new-project'
  | 'import-backup'
  | 'export-workspace'
  | 'command-palette'
  | 'toggle-theme'
  | 'toggle-mode'
  | 'open-settings'
  | 'open-credits'
  | 'start-tour'
  | 'go-home';

export interface DraftloomAPI {
  bootstrap: () => Promise<BootstrapPayload>;
  getAppInfo: () => Promise<AppInfo>;
  openDataFolder: () => Promise<void>;

  // Workspaces
  listWorkspaces: () => Promise<Workspace[]>;
  createWorkspace: (input: CreateWorkspaceInput) => Promise<Workspace>;
  renameWorkspace: (id: string, name: string) => Promise<Workspace>;

  // Folders
  listFolders: (workspaceId: string) => Promise<FolderRecord[]>;
  createFolder: (input: CreateFolderInput) => Promise<FolderRecord>;
  createProjectFolder: (input: CreateProjectInput) => Promise<{ root: FolderRecord; subfolders: FolderRecord[] }>;
  updateFolder: (input: UpdateFolderInput) => Promise<FolderRecord>;
  moveFolder: (input: MoveFolderInput) => Promise<FolderRecord[]>;
  duplicateFolder: (id: string) => Promise<{ root: FolderRecord; folders: FolderRecord[]; files: FileRecord[] }>;
  trashFolder: (id: string) => Promise<void>;
  restoreFolder: (id: string) => Promise<RestoreResult>;
  deleteFolderPermanently: (id: string) => Promise<void>;

  // Files
  listFiles: (workspaceId: string) => Promise<FileRecord[]>;
  createFile: (input: CreateFileInput) => Promise<FileRecord>;
  updateFile: (input: UpdateFileInput) => Promise<FileRecord>;
  moveFile: (input: MoveFileInput) => Promise<FileRecord>;
  duplicateFile: (id: string) => Promise<FileRecord>;
  trashFile: (id: string) => Promise<void>;
  restoreFile: (id: string) => Promise<RestoreResult>;
  deleteFilePermanently: (id: string) => Promise<void>;
  emptyTrash: (workspaceId: string) => Promise<{ deletedFolders: number; deletedFiles: number }>;

  // Tabs
  openTab: (workspaceId: string, fileId: string) => Promise<OpenFileTab[]>;
  closeTab: (workspaceId: string, fileId: string) => Promise<OpenFileTab[]>;
  setActiveTab: (workspaceId: string, fileId: string | null) => Promise<OpenFileTab[]>;
  reorderTabs: (workspaceId: string, orderedFileIds: string[]) => Promise<OpenFileTab[]>;

  // Search
  search: (workspaceId: string, query: string) => Promise<SearchResults>;

  // Settings
  getSettings: () => Promise<AppSettings>;
  updateSettings: (input: UpdateSettingsInput) => Promise<AppSettings>;

  // Secrets (safeStorage — never returns plaintext keys)
  getGeminiKeyStatus: () => Promise<SecretStatus>;
  setGeminiKey: (apiKey: string) => Promise<SecretStatus>;
  clearGeminiKey: () => Promise<SecretStatus>;

  // Backups (.draftloom ZIP)
  exportBackup: (input: ExportBackupInput) => Promise<BackupResult>;
  importBackup: (workspaceId: string, targetFolderId: string | null) => Promise<BackupResult>;

  // Themes JSON export/import
  exportTheme: (theme: ThemeConfig, name?: string) => Promise<{ canceled: boolean; filePath?: string }>;
  importTheme: () => Promise<{ canceled: boolean; name?: string; theme?: ThemeConfig }>;

  // Phase 2: Design Editor Document Persistence
  loadDocument: (fileId: string) => Promise<{
    fileId: string;
    yjsStateBase64: string | null;
    activePageId: string | null;
    yjsClock: number;
  }>;
  saveDocument: (input: {
    fileId: string;
    yjsUpdateBase64: string;
    activePageId: string | null;
    pages: Array<{
      id: string;
      name: string;
      sortOrder: number;
      backgroundColor: string;
      tokenModeId: string | null;
    }>;
    sections: Array<{
      id: string;
      pageId: string;
      name: string;
      color: string;
      x: number;
      y: number;
      width: number;
      height: number;
      isReadyForDev: boolean;
    }>;
    frames: Array<{
      id: string;
      pageId: string;
      sectionId: string | null;
      name: string;
      x: number;
      y: number;
      width: number;
      height: number;
      isReadyForDev: boolean;
    }>;
    thumbnailDataUrl?: string | null;
  }) => Promise<{ savedAt: string; yjsClock: number; thumbnailPath: string | null }>;

  // Phase 2: Media / SVG import
  importMediaAsset: (
    workspaceId: string,
    fileId: string
  ) => Promise<{
    canceled: boolean;
    kind?: 'image' | 'svg';
    name?: string;
    assetUrl?: string;
    svgText?: string;
    mimeType?: string;
  }>;

  // Phase 2: Exports (PNG / SVG / PDF / Tokens JSON)
  saveExportDataUrl: (input: {
    defaultName: string;
    dataUrl: string;
    extension: 'png' | 'webp';
  }) => Promise<{ canceled: boolean; filePath?: string }>;
  saveExportText: (input: {
    defaultName: string;
    content: string;
    extension: 'svg' | 'json' | 'css' | 'html' | 'tsx';
    filterName: string;
  }) => Promise<{ canceled: boolean; filePath?: string }>;
  exportPdfFromHtml: (input: {
    defaultName: string;
    html: string;
    landscape?: boolean;
  }) => Promise<{ canceled: boolean; filePath?: string }>;
  importTokensJson: () => Promise<{ canceled: boolean; doc?: DtcgTokenDocument }>;

  // Phase 2: Shared Component & Style Libraries across files
  listSharedLibraries: (workspaceId: string) => Promise<SharedLibraryItem[]>;
  publishSharedLibrary: (input: {
    workspaceId: string;
    sourceFileId: string;
    name: string;
    payload: Omit<
      SharedLibraryItem,
      'id' | 'workspaceId' | 'sourceFileId' | 'sourceFileTitle' | 'name' | 'updatedAt'
    >;
  }) => Promise<SharedLibraryItem>;
  removeSharedLibrary: (libraryId: string) => Promise<void>;

  // Phase 8: Unlimited Local Version History
  listSnapshots: (fileId: string) => Promise<Array<{
    id: string;
    label: string;
    note: string;
    snapshotKind: 'auto' | 'manual' | 'pre_ai' | 'pre_restore';
    byteSize: number;
    createdAt: string;
  }>>;
  createNamedSnapshot: (fileId: string, label: string, note?: string) => Promise<{ id: string; label: string }>;
  restoreSnapshot: (fileId: string, snapshotId: string) => Promise<void>;
  deleteSnapshot: (snapshotId: string) => Promise<void>;

  // Phase 4: Research Board, Interviews, Insights, Comments, Voting & Case Studies
  researchListInterviews: (workspaceId: string) => Promise<InterviewRecord[]>;
  researchCreateInterview: (input: {
    workspaceId: string;
    fileId?: string | null;
    participantAlias: string;
    summary?: string;
    notesMarkdown?: string;
    tags?: string[];
  }) => Promise<InterviewRecord>;
  researchDeleteInterview: (id: string) => Promise<void>;
  researchListInsights: (workspaceId: string) => Promise<ResearchInsightRecord[]>;
  researchCreateInsight: (input: {
    workspaceId: string;
    fileId?: string | null;
    boardNodeId?: string | null;
    title: string;
    body?: string;
    theme?: string | null;
    severity?: ResearchInsightRecord['severity'];
    isAiAssumption?: boolean;
  }) => Promise<ResearchInsightRecord>;
  researchVerifyInsight: (id: string) => Promise<void>;
  researchDeleteInsight: (id: string) => Promise<void>;
  researchListFrames: (workspaceId: string) => Promise<WorkspaceFrameOption[]>;
  researchListLinks: (workspaceId: string) => Promise<InsightScreenLinkRecord[]>;
  researchLinkInsight: (input: {
    insightId: string;
    fileId: string;
    pageId: string;
    frameId: string;
    note?: string;
  }) => Promise<void>;
  researchUnlinkInsight: (linkId: string) => Promise<void>;
  researchListComments: (fileId: string) => Promise<BoardCommentRecord[]>;
  researchAddComment: (input: {
    fileId: string;
    body: string;
    authorName?: string;
    parentCommentId?: string | null;
    targetNodeId?: string | null;
  }) => Promise<BoardCommentRecord>;
  researchToggleCommentResolved: (id: string, resolved: boolean) => Promise<void>;
  researchGetVotes: (fileId: string) => Promise<Record<string, number>>;
  researchAddVote: (fileId: string, nodeId: string) => Promise<Record<string, number>>;
  researchClearVotes: (fileId: string) => Promise<Record<string, number>>;
  researchListCaseStudies: (workspaceId: string) => Promise<CaseStudyRecord[]>;
  researchSaveCaseStudy: (input: {
    id?: string;
    workspaceId: string;
    title: string;
    subtitle: string;
    sections: CaseStudyRecord['sections'];
    themePreset: CaseStudyRecord['themePreset'];
  }) => Promise<CaseStudyRecord>;

  // Recovery
  dismissRecoverySession: (sessionId: string) => Promise<void>;
  restoreRecoverySession: (sessionId: string) => Promise<FileRecord | null>;

  // In-app Updates (GitHub Releases via electron-updater — opt-in)
  getUpdateStatus: () => Promise<UpdateStatusPayload>;
  checkForUpdates: () => Promise<UpdateStatusPayload>;
  downloadUpdate: () => Promise<UpdateStatusPayload>;
  installUpdate: () => Promise<void>;
  onUpdateStatus: (handler: (payload: UpdateStatusPayload) => void) => () => void;

  // Menu event subscription
  onMenuCommand: (handler: (command: MenuCommand) => void) => () => void;
}
