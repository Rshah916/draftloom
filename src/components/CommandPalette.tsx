import { useEffect, useMemo, useState } from 'react';
import {
  Clock,
  Download,
  FileText,
  Folder,
  FolderPlus,
  GitBranch,
  LayoutGrid,
  Moon,
  PlayCircle,
  Search,
  Settings,
  Sparkles,
  Star,
  Sun,
  Trash2,
  Upload
} from 'lucide-react';
import { useUiStore } from '@/store/uiStore';
import { useWorkspaceStore } from '@/store/workspaceStore';
import { useToastStore } from '@/store/toastStore';
import { getDraftloomAPI } from '@/lib/api';

interface CommandItem {
  id: string;
  group: string;
  label: string;
  hint?: string;
  icon: React.ReactNode;
  run: () => void | Promise<void>;
}

export function CommandPalette() {
  const open = useUiStore((s) => s.commandPaletteOpen);
  const setOpen = useUiStore((s) => s.setCommandPaletteOpen);
  const openModal = useUiStore((s) => s.openModal);
  const toggleTheme = useUiStore((s) => s.toggleTheme);
  const toggleUiMode = useUiStore((s) => s.toggleUiMode);
  const setTourOpen = useUiStore((s) => s.setTourOpen);
  const settings = useUiStore((s) => s.settings);

  const activeWorkspace = useWorkspaceStore((s) => s.activeWorkspace);
  const folders = useWorkspaceStore((s) => s.folders);
  const files = useWorkspaceStore((s) => s.files);
  const currentFolderId = useWorkspaceStore((s) => s.currentFolderId);
  const sidebarSection = useWorkspaceStore((s) => s.sidebarSection);
  const navigate = useWorkspaceStore((s) => s.navigate);
  const openFileInTab = useWorkspaceStore((s) => s.openFileInTab);
  const refreshWorkspaceData = useWorkspaceStore((s) => s.refreshWorkspaceData);
  const toast = useToastStore((s) => s.push);

  const [query, setQuery] = useState('');
  const [selectedIdx, setSelectedIdx] = useState(0);

  useEffect(() => {
    if (open) {
      setQuery('');
      setSelectedIdx(0);
    }
  }, [open]);

  const targetFolderId = sidebarSection === 'folder' ? currentFolderId : null;

  const items = useMemo<CommandItem[]>(() => {
    const actions: CommandItem[] = [
      {
        id: 'act-new-design',
        group: 'Create',
        label: 'New design file',
        hint: 'Ctrl+N',
        icon: <LayoutGrid className="h-4 w-4 text-blue-500" />,
        run: () => openModal({ kind: 'new-file', fileType: 'design', folderId: targetFolderId })
      },
      {
        id: 'act-new-board',
        group: 'Create',
        label: 'New whiteboard',
        icon: <GitBranch className="h-4 w-4 text-violet-500" />,
        run: () => openModal({ kind: 'new-file', fileType: 'whiteboard', folderId: targetFolderId })
      },
      {
        id: 'act-new-proto',
        group: 'Create',
        label: 'New prototype',
        icon: <PlayCircle className="h-4 w-4 text-pink-500" />,
        run: () => openModal({ kind: 'new-file', fileType: 'prototype', folderId: targetFolderId })
      },
      {
        id: 'act-new-project',
        group: 'Create',
        label: 'New project',
        hint: 'Ctrl+Shift+P',
        icon: <FolderPlus className="h-4 w-4 text-[var(--dl-accent)]" />,
        run: () => openModal({ kind: 'new-project', parentId: targetFolderId })
      },
      {
        id: 'act-new-folder',
        group: 'Create',
        label: 'New folder',
        hint: 'Ctrl+Shift+N',
        icon: <Folder className="h-4 w-4" />,
        run: () => openModal({ kind: 'new-folder', parentId: targetFolderId })
      },
      {
        id: 'nav-recents',
        group: 'Navigate',
        label: 'Go to Recents',
        icon: <Clock className="h-4 w-4" />,
        run: () => navigate('recents')
      },
      {
        id: 'nav-drafts',
        group: 'Navigate',
        label: 'Go to Drafts',
        icon: <FileText className="h-4 w-4" />,
        run: () => navigate('drafts')
      },
      {
        id: 'nav-folders',
        group: 'Navigate',
        label: 'Go to All folders',
        icon: <Folder className="h-4 w-4" />,
        run: () => navigate('all_folders')
      },
      {
        id: 'nav-starred',
        group: 'Navigate',
        label: 'Go to Starred',
        icon: <Star className="h-4 w-4" />,
        run: () => navigate('starred')
      },
      {
        id: 'nav-trash',
        group: 'Navigate',
        label: 'Go to Trash',
        icon: <Trash2 className="h-4 w-4" />,
        run: () => navigate('trash')
      },
      {
        id: 'nav-settings',
        group: 'Navigate',
        label: 'Open Settings',
        icon: <Settings className="h-4 w-4" />,
        run: () => navigate('settings')
      },
      {
        id: 'pref-theme',
        group: 'Preferences',
        label: `Switch to ${settings.appTheme === 'dark' ? 'Light' : 'Dark'} theme`,
        icon: settings.appTheme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />,
        run: () => toggleTheme()
      },
      {
        id: 'pref-mode',
        group: 'Preferences',
        label: `Switch to ${settings.uiMode === 'pro' ? 'Simple' : 'Pro'} mode`,
        icon: <Sparkles className="h-4 w-4" />,
        run: () => toggleUiMode()
      },
      {
        id: 'pref-tour',
        group: 'Help',
        label: 'Restart welcome tour',
        icon: <Sparkles className="h-4 w-4 text-[var(--dl-accent)]" />,
        run: () => setTourOpen(true)
      },
      {
        id: 'bk-export',
        group: 'Backup',
        label: 'Export workspace backup (.draftloom)',
        icon: <Download className="h-4 w-4" />,
        run: async () => {
          if (!activeWorkspace) return;
          const res = await getDraftloomAPI().exportBackup({
            scope: 'workspace',
            workspaceId: activeWorkspace.id
          });
          if (!res.canceled) {
            toast({ tone: 'success', message: `Exported ${res.exportedFiles} file(s), ${res.exportedFolders} folder(s)` });
          }
        }
      },
      {
        id: 'bk-import',
        group: 'Backup',
        label: 'Import .draftloom backup…',
        icon: <Upload className="h-4 w-4" />,
        run: async () => {
          if (!activeWorkspace) return;
          const res = await getDraftloomAPI().importBackup(activeWorkspace.id, targetFolderId);
          if (!res.canceled) {
            await refreshWorkspaceData();
            toast({ tone: 'success', message: `Imported ${res.importedFiles ?? 0} file(s), ${res.importedFolders ?? 0} folder(s)` });
          }
        }
      }
    ];

    const fileItems: CommandItem[] = files
      .filter((f) => !f.isTrashed)
      .map((f) => ({
        id: `file-${f.id}`,
        group: 'Files',
        label: f.title,
        hint: f.type,
        icon:
          f.type === 'whiteboard' ? (
            <GitBranch className="h-4 w-4 text-violet-500" />
          ) : f.type === 'prototype' ? (
            <PlayCircle className="h-4 w-4 text-pink-500" />
          ) : (
            <LayoutGrid className="h-4 w-4 text-blue-500" />
          ),
        run: () => openFileInTab(f.id)
      }));

    const folderItems: CommandItem[] = folders
      .filter((f) => !f.isTrashed)
      .map((f) => ({
        id: `fld-${f.id}`,
        group: 'Folders',
        label: f.name,
        hint: `Level ${f.depth}`,
        icon: <Folder className="h-4 w-4" style={{ color: f.color }} />,
        run: () => navigate('folder', f.id)
      }));

    const all = [...actions, ...fileItems, ...folderItems];
    const q = query.trim().toLowerCase();
    if (!q) return all.slice(0, 24);
    return all.filter(
      (i) => i.label.toLowerCase().includes(q) || i.group.toLowerCase().includes(q) || (i.hint?.toLowerCase().includes(q) ?? false)
    ).slice(0, 30);
  }, [
    query,
    files,
    folders,
    activeWorkspace,
    targetFolderId,
    settings.appTheme,
    settings.uiMode,
    openModal,
    navigate,
    openFileInTab,
    toggleTheme,
    toggleUiMode,
    setTourOpen,
    refreshWorkspaceData,
    toast
  ]);

  useEffect(() => {
    setSelectedIdx(0);
  }, [query]);

  if (!open) return null;

  const execute = (item: CommandItem) => {
    setOpen(false);
    Promise.resolve(item.run()).catch((err) => {
      toast({ tone: 'error', message: err instanceof Error ? err.message : 'Command failed' });
    });
  };

  return (
    <div
      className="fixed inset-0 z-[85] flex items-start justify-center bg-black/50 pt-[14vh] px-4 backdrop-blur-[1px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) setOpen(false);
      }}
    >
      <div className="dl-menu-shadow w-full max-w-lg overflow-hidden rounded-xl border border-[var(--dl-border-strong)] bg-[var(--dl-bg-elevated)]">
        <div className="flex items-center gap-2.5 border-b border-[var(--dl-border)] px-3.5 py-3">
          <Search className="h-4 w-4 shrink-0 text-[var(--dl-text-muted)]" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                setOpen(false);
              } else if (e.key === 'ArrowDown') {
                e.preventDefault();
                setSelectedIdx((i) => Math.min(items.length - 1, i + 1));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setSelectedIdx((i) => Math.max(0, i - 1));
              } else if (e.key === 'Enter' && items[selectedIdx]) {
                e.preventDefault();
                execute(items[selectedIdx]);
              }
            }}
            placeholder="Search files, folders, or run a command…"
            className="w-full bg-transparent text-sm text-[var(--dl-text)] placeholder:text-[var(--dl-text-muted)] focus:outline-none"
          />
          <kbd className="rounded bg-[var(--dl-bg-input)] px-1.5 py-0.5 text-[10px] text-[var(--dl-text-muted)]">
            Esc
          </kbd>
        </div>

        <div className="max-h-80 overflow-y-auto p-1.5">
          {items.length === 0 ? (
            <div className="px-4 py-8 text-center text-xs text-[var(--dl-text-muted)]">
              No matching files, folders, or commands.
            </div>
          ) : (
            items.map((item, idx) => {
              const showHeader = idx === 0 || items[idx - 1].group !== item.group;
              const selected = idx === selectedIdx;
              return (
                <div key={item.id}>
                  {showHeader && (
                    <div className="px-2.5 pt-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--dl-text-muted)]">
                      {item.group}
                    </div>
                  )}
                  <button
                    type="button"
                    onMouseEnter={() => setSelectedIdx(idx)}
                    onClick={() => execute(item)}
                    className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs transition-colors ${
                      selected
                        ? 'bg-[var(--dl-accent-soft)] text-[var(--dl-text)]'
                        : 'text-[var(--dl-text-secondary)] hover:bg-[var(--dl-bg-hover)]'
                    }`}
                  >
                    {item.icon}
                    <span className="flex-1 truncate font-medium">{item.label}</span>
                    {item.hint && (
                      <span className="rounded bg-[var(--dl-bg-input)] px-1.5 py-0.5 text-[10px] text-[var(--dl-text-muted)]">
                        {item.hint}
                      </span>
                    )}
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
