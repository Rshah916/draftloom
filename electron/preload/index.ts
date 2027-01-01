import { contextBridge, ipcRenderer } from 'electron';
import type { DraftloomAPI, MenuCommand } from '../../src/types/ipc';
import type { UpdateStatusPayload } from '../../src/types/domain';

const api: DraftloomAPI = {
  bootstrap: () => ipcRenderer.invoke('app:bootstrap'),
  getAppInfo: () => ipcRenderer.invoke('app:info'),
  openDataFolder: () => ipcRenderer.invoke('app:openDataFolder'),

  listWorkspaces: () => ipcRenderer.invoke('workspaces:list'),
  createWorkspace: (input) => ipcRenderer.invoke('workspaces:create', input),
  renameWorkspace: (id, name) => ipcRenderer.invoke('workspaces:rename', id, name),

  listFolders: (workspaceId) => ipcRenderer.invoke('folders:list', workspaceId),
  createFolder: (input) => ipcRenderer.invoke('folders:create', input),
  createProjectFolder: (input) => ipcRenderer.invoke('folders:createProject', input),
  updateFolder: (input) => ipcRenderer.invoke('folders:update', input),
  moveFolder: (input) => ipcRenderer.invoke('folders:move', input),
  duplicateFolder: (id) => ipcRenderer.invoke('folders:duplicate', id),
  trashFolder: (id) => ipcRenderer.invoke('folders:trash', id),
  restoreFolder: (id) => ipcRenderer.invoke('folders:restore', id),
  deleteFolderPermanently: (id) => ipcRenderer.invoke('folders:deletePermanently', id),

  listFiles: (workspaceId) => ipcRenderer.invoke('files:list', workspaceId),
  createFile: (input) => ipcRenderer.invoke('files:create', input),
  updateFile: (input) => ipcRenderer.invoke('files:update', input),
  moveFile: (input) => ipcRenderer.invoke('files:move', input),
  duplicateFile: (id) => ipcRenderer.invoke('files:duplicate', id),
  trashFile: (id) => ipcRenderer.invoke('files:trash', id),
  restoreFile: (id) => ipcRenderer.invoke('files:restore', id),
  deleteFilePermanently: (id) => ipcRenderer.invoke('files:deletePermanently', id),
  emptyTrash: (workspaceId) => ipcRenderer.invoke('files:emptyTrash', workspaceId),

  openTab: (workspaceId, fileId) => ipcRenderer.invoke('tabs:open', workspaceId, fileId),
  closeTab: (workspaceId, fileId) => ipcRenderer.invoke('tabs:close', workspaceId, fileId),
  setActiveTab: (workspaceId, fileId) => ipcRenderer.invoke('tabs:setActive', workspaceId, fileId),
  reorderTabs: (workspaceId, orderedFileIds) =>
    ipcRenderer.invoke('tabs:reorder', workspaceId, orderedFileIds),

  search: (workspaceId, query) => ipcRenderer.invoke('search:query', workspaceId, query),

  getSettings: () => ipcRenderer.invoke('settings:get'),
  updateSettings: (input) => ipcRenderer.invoke('settings:update', input),

  getGeminiKeyStatus: () => ipcRenderer.invoke('secrets:getGeminiStatus'),
  setGeminiKey: (apiKey) => ipcRenderer.invoke('secrets:setGeminiKey', apiKey),
  clearGeminiKey: () => ipcRenderer.invoke('secrets:clearGeminiKey'),

  exportBackup: (input) => ipcRenderer.invoke('backup:export', input),
  importBackup: (workspaceId, targetFolderId) =>
    ipcRenderer.invoke('backup:import', workspaceId, targetFolderId),

  exportTheme: (theme, name) => ipcRenderer.invoke('theme:export', theme, name),
  importTheme: () => ipcRenderer.invoke('theme:import'),

  loadDocument: (fileId) => ipcRenderer.invoke('doc:load', fileId),
  saveDocument: (input) => ipcRenderer.invoke('doc:save', input),
  importMediaAsset: (workspaceId, fileId) => ipcRenderer.invoke('assets:importMedia', workspaceId, fileId),
  saveExportDataUrl: (input) => ipcRenderer.invoke('export:writeBinary', input),
  saveExportText: (input) => ipcRenderer.invoke('export:writeText', input),
  exportPdfFromHtml: (input) => ipcRenderer.invoke('export:pdf', input),
  importTokensJson: () => ipcRenderer.invoke('tokens:importJson'),
  listSharedLibraries: (workspaceId) => ipcRenderer.invoke('libraries:list', workspaceId),
  publishSharedLibrary: (input) => ipcRenderer.invoke('libraries:publish', input),
  removeSharedLibrary: (libraryId) => ipcRenderer.invoke('libraries:remove', libraryId),

  listSnapshots: (fileId) => ipcRenderer.invoke('snapshots:list', fileId),
  createNamedSnapshot: (fileId, label, note) =>
    ipcRenderer.invoke('snapshots:createNamed', fileId, label, note),
  restoreSnapshot: (fileId, snapshotId) =>
    ipcRenderer.invoke('snapshots:restore', fileId, snapshotId),
  deleteSnapshot: (snapshotId) => ipcRenderer.invoke('snapshots:delete', snapshotId),

  researchListInterviews: (wsId) => ipcRenderer.invoke('research:listInterviews', wsId),
  researchCreateInterview: (input) => ipcRenderer.invoke('research:createInterview', input),
  researchDeleteInterview: (id) => ipcRenderer.invoke('research:deleteInterview', id),
  researchListInsights: (wsId) => ipcRenderer.invoke('research:listInsights', wsId),
  researchCreateInsight: (input) => ipcRenderer.invoke('research:createInsight', input),
  researchVerifyInsight: (id) => ipcRenderer.invoke('research:verifyInsight', id),
  researchDeleteInsight: (id) => ipcRenderer.invoke('research:deleteInsight', id),
  researchListFrames: (wsId) => ipcRenderer.invoke('research:listFrames', wsId),
  researchListLinks: (wsId) => ipcRenderer.invoke('research:listLinks', wsId),
  researchLinkInsight: (input) => ipcRenderer.invoke('research:linkInsight', input),
  researchUnlinkInsight: (id) => ipcRenderer.invoke('research:unlinkInsight', id),
  researchListComments: (fid) => ipcRenderer.invoke('research:listComments', fid),
  researchAddComment: (input) => ipcRenderer.invoke('research:addComment', input),
  researchToggleCommentResolved: (id, resolved) =>
    ipcRenderer.invoke('research:toggleCommentResolved', id, resolved),
  researchGetVotes: (fid) => ipcRenderer.invoke('research:getVotes', fid),
  researchAddVote: (fid, nid) => ipcRenderer.invoke('research:addVote', fid, nid),
  researchClearVotes: (fid) => ipcRenderer.invoke('research:clearVotes', fid),
  researchListCaseStudies: (wsId) => ipcRenderer.invoke('research:listCaseStudies', wsId),
  researchSaveCaseStudy: (input) => ipcRenderer.invoke('research:saveCaseStudy', input),

  dismissRecoverySession: (sessionId) => ipcRenderer.invoke('recovery:dismiss', sessionId),
  restoreRecoverySession: (sessionId) => ipcRenderer.invoke('recovery:restore', sessionId),

  getUpdateStatus: () => ipcRenderer.invoke('updater:getStatus'),
  checkForUpdates: () => ipcRenderer.invoke('updater:check'),
  downloadUpdate: () => ipcRenderer.invoke('updater:download'),
  installUpdate: () => ipcRenderer.invoke('updater:install'),
  onUpdateStatus: (handler) => {
    const listener = (_event: Electron.IpcRendererEvent, payload: UpdateStatusPayload): void => {
      handler(payload);
    };
    ipcRenderer.on('updater:status', listener);
    return () => {
      ipcRenderer.removeListener('updater:status', listener);
    };
  },

  onMenuCommand: (handler) => {
    const listener = (_event: Electron.IpcRendererEvent, command: MenuCommand): void => {
      handler(command);
    };
    ipcRenderer.on('menu:command', listener);
    return () => {
      ipcRenderer.removeListener('menu:command', listener);
    };
  }
};

contextBridge.exposeInMainWorld('draftloom', api);
