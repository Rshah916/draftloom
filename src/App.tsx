import { useEffect, useState } from 'react';
import { TopTabBar } from '@/components/TopTabBar';
import { Sidebar } from '@/components/Sidebar';
import { ContextMenu } from '@/components/ContextMenu';
import { Modals } from '@/components/Modals';
import { CommandPalette } from '@/components/CommandPalette';
import { GuidedTour } from '@/components/GuidedTour';
import { ToastContainer } from '@/components/ToastContainer';
import { DraftloomLogo } from '@/components/DraftloomLogo';
import { BrowserScreen } from '@/screens/BrowserScreen';
import { FileWorkspaceScreen } from '@/screens/FileWorkspaceScreen';
import { DesignEditorScreen } from '@/screens/DesignEditor/DesignEditorScreen';
import { ResearchBoardScreen } from '@/screens/ResearchBoard/ResearchBoardScreen';
import { CommunityScreen } from '@/screens/CommunityScreen';
import { DesignSystemsScreen } from '@/screens/DesignSystemsScreen';
import { CreditsScreen } from '@/screens/CreditsScreen';
import { SettingsScreen } from '@/screens/SettingsScreen';
import { useWorkspaceStore } from '@/store/workspaceStore';
import { useUiStore } from '@/store/uiStore';
import { useToastStore } from '@/store/toastStore';
import { getDraftloomAPI } from '@/lib/api';

export function App() {
  const ready = useWorkspaceStore((s) => s.ready);
  const files = useWorkspaceStore((s) => s.files);
  const activeFileTabId = useWorkspaceStore((s) => s.activeFileTabId);
  const sidebarSection = useWorkspaceStore((s) => s.sidebarSection);
  const currentFolderId = useWorkspaceStore((s) => s.currentFolderId);
  const activeWorkspace = useWorkspaceStore((s) => s.activeWorkspace);
  const hydrateWorkspace = useWorkspaceStore((s) => s.hydrate);
  const navigate = useWorkspaceStore((s) => s.navigate);
  const activateHomeTab = useWorkspaceStore((s) => s.activateHomeTab);
  const refreshWorkspaceData = useWorkspaceStore((s) => s.refreshWorkspaceData);

  const hydrateUi = useUiStore((s) => s.hydrateFromBootstrap);
  const setSystemPrefersDark = useUiStore((s) => s.setSystemPrefersDark);
  const setOnline = useUiStore((s) => s.setOnline);
  const setCommandPaletteOpen = useUiStore((s) => s.setCommandPaletteOpen);
  const openModal = useUiStore((s) => s.openModal);
  const toggleTheme = useUiStore((s) => s.toggleTheme);
  const toggleUiMode = useUiStore((s) => s.toggleUiMode);
  const setTourOpen = useUiStore((s) => s.setTourOpen);
  const toast = useToastStore((s) => s.push);

  const [bootError, setBootError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    getDraftloomAPI()
      .bootstrap()
      .then((payload) => {
        if (!mounted) return;
        hydrateUi({
          appInfo: payload.appInfo,
          settings: payload.settings,
          geminiKeyStatus: payload.geminiKeyStatus,
          recoverySessions: payload.recoverySessions
        });
        hydrateWorkspace({
          workspaces: payload.workspaces,
          activeWorkspace: payload.activeWorkspace,
          folders: payload.folders,
          files: payload.files,
          openTabs: payload.openTabs
        });
      })
      .catch((err) => {
        if (mounted) {
          setBootError(err instanceof Error ? err.message : String(err));
        }
      });
    return () => {
      mounted = false;
    };
  }, [hydrateUi, hydrateWorkspace]);

  // OS color-scheme listener (for "Follow system" theme)
  useEffect(() => {
    if (!window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e: MediaQueryListEvent) => setSystemPrefersDark(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [setSystemPrefersDark]);

  // Online / offline status listeners
  useEffect(() => {
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [setOnline]);

  // Global keyboard shortcuts (Ctrl/Cmd + K)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen(!useUiStore.getState().commandPaletteOpen);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [setCommandPaletteOpen]);

  // Native Electron menu commands
  useEffect(() => {
    if (!window.draftloom) return;
    return window.draftloom.onMenuCommand((cmd) => {
      const folderId = useWorkspaceStore.getState().sidebarSection === 'folder' ? useWorkspaceStore.getState().currentFolderId : null;
      const ws = useWorkspaceStore.getState().activeWorkspace;
      switch (cmd) {
        case 'new-design':
          openModal({ kind: 'new-file', fileType: 'design', folderId });
          break;
        case 'new-whiteboard':
          openModal({ kind: 'new-file', fileType: 'whiteboard', folderId });
          break;
        case 'new-prototype':
          openModal({ kind: 'new-file', fileType: 'prototype', folderId });
          break;
        case 'new-folder':
          openModal({ kind: 'new-folder', parentId: folderId });
          break;
        case 'new-project':
          openModal({ kind: 'new-project', parentId: folderId });
          break;
        case 'command-palette':
          setCommandPaletteOpen(true);
          break;
        case 'toggle-theme':
          toggleTheme();
          break;
        case 'toggle-mode':
          toggleUiMode();
          break;
        case 'open-settings':
          navigate('settings');
          break;
        case 'open-credits':
          navigate('credits');
          break;
        case 'start-tour':
          setTourOpen(true);
          break;
        case 'go-home':
          activateHomeTab();
          break;
        case 'import-backup':
          if (ws) {
            getDraftloomAPI()
              .importBackup(ws.id, folderId)
              .then((res) => {
                if (!res.canceled) {
                  refreshWorkspaceData();
                  toast({
                    tone: 'success',
                    message: `Imported ${res.importedFolders ?? 0} folder(s), ${res.importedFiles ?? 0} file(s)`
                  });
                }
              })
              .catch((err) => toast({ tone: 'error', message: String(err) }));
          }
          break;
        case 'export-workspace':
          if (ws) {
            getDraftloomAPI()
              .exportBackup({ scope: 'workspace', workspaceId: ws.id })
              .then((res) => {
                if (!res.canceled) {
                  toast({
                    tone: 'success',
                    message: `Exported ${res.exportedFolders} folder(s), ${res.exportedFiles} file(s)`
                  });
                }
              })
              .catch((err) => toast({ tone: 'error', message: String(err) }));
          }
          break;
      }
    });
  }, [
    openModal,
    setCommandPaletteOpen,
    toggleTheme,
    toggleUiMode,
    navigate,
    setTourOpen,
    activateHomeTab,
    refreshWorkspaceData,
    toast,
    currentFolderId,
    activeWorkspace
  ]);

  if (bootError) {
    return (
      <div className="flex h-full items-center justify-center bg-[var(--dl-bg-app)] p-8 text-[var(--dl-text)]">
        <div className="max-w-md rounded-xl border border-[var(--dl-danger)]/40 bg-[var(--dl-bg-surface)] p-6">
          <h1 className="text-sm font-semibold text-[var(--dl-danger)]">Failed to start Draftloom</h1>
          <p className="mt-2 font-mono text-xs text-[var(--dl-text-secondary)]">{bootError}</p>
        </div>
      </div>
    );
  }

  if (!ready) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 bg-[var(--dl-bg-app)] text-[var(--dl-text)]">
        <DraftloomLogo size={36} />
        <span className="text-xs text-[var(--dl-text-muted)]">Loading workspace…</span>
      </div>
    );
  }

  const renderMainContent = () => {
    if (activeFileTabId) {
      const f = files.find((x) => x.id === activeFileTabId);
      if (f?.type === 'design') {
        return <DesignEditorScreen fileId={activeFileTabId} defaultRightTab="design" />;
      }
      if (f?.type === 'prototype') {
        return <DesignEditorScreen fileId={activeFileTabId} defaultRightTab="prototype" />;
      }
      if (f?.type === 'whiteboard') {
        return <ResearchBoardScreen fileId={activeFileTabId} />;
      }
      return <FileWorkspaceScreen fileId={activeFileTabId} />;
    }
    if (sidebarSection === 'community') return <CommunityScreen />;
    if (sidebarSection === 'design_systems') return <DesignSystemsScreen />;
    if (sidebarSection === 'credits') return <CreditsScreen />;
    if (sidebarSection === 'settings') return <SettingsScreen />;
    return <BrowserScreen />;
  };

  return (
    <div className="flex h-full flex-col overflow-hidden bg-[var(--dl-bg-app)] text-[var(--dl-text)]">
      <TopTabBar />
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {activeFileTabId === null && <Sidebar />}
        <main className="min-w-0 flex-1 overflow-hidden">{renderMainContent()}</main>
      </div>
      <ContextMenu />
      <Modals />
      <CommandPalette />
      <GuidedTour />
      <ToastContainer />
    </div>
  );
}
