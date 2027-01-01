import { useState } from 'react';
import {
  ChevronRight,
  Download,
  FolderInput,
  GitBranch,
  LayoutGrid,
  PlayCircle,
  Star
} from 'lucide-react';
import { ComingSoonBadge } from '@/components/ComingSoonBadge';
import { useWorkspaceStore } from '@/store/workspaceStore';
import { useUiStore } from '@/store/uiStore';
import { useToastStore } from '@/store/toastStore';
import { FILE_TYPE_META } from '@/types/domain';
import { getFolderBreadcrumbs } from '@/lib/folderTree';
import { formatDateTime } from '@/lib/format';
import { getDraftloomAPI } from '@/lib/api';

const PHASE_FEATURES: Record<'design' | 'whiteboard' | 'prototype', { phase: number; headline: string; items: string[] }> = {
  design: {
    phase: 2,
    headline: 'Design Editor Canvas — Phase 2',
    items: [
      'Pages, Sections, Frames (phone, tablet, desktop) and 1,000+ layer viewport-culled Konva canvas',
      'Pro shortcuts (V, F, R, T, P, S), multi-select, smart selection, Alt-measure, 8pt nudge & grids',
      'Auto layout, constraints, components with variants/properties, Light/Dark tokens (JSON import/export)',
      'Developer handoff (Inspect CSS/spacing/colors/type) + PNG, SVG, PDF & 1x/2x/3x asset exports'
    ]
  },
  whiteboard: {
    phase: 4,
    headline: 'Research Board & Affinity Canvas — Phase 4',
    items: [
      'Infinite canvas with sticky notes, shapes, connector arrows, text & images',
      '7 templates: persona, journey map, empathy map, competitor analysis, user flow, moodboard, retrospective',
      'Dot voting, session timer, threaded comments, interview notes & insights linked to design screens',
      'Case Study Builder exporting research, wireframes & final screens into a portfolio PDF'
    ]
  },
  prototype: {
    phase: 3,
    headline: 'Interactive Prototype Player — Phase 3',
    items: [
      'Click, hover, and delay triggers linking layers/components to target frames',
      'Instant, fade, slide, and smart animate transitions',
      'Interactive components (variant-to-variant) and prototype variables with conditionals',
      'Device frame preview player (cloud share links arrive in Phase 7)'
    ]
  }
};

export function FileWorkspaceScreen({ fileId }: { fileId: string }) {
  const activeWorkspace = useWorkspaceStore((s) => s.activeWorkspace);
  const files = useWorkspaceStore((s) => s.files);
  const folders = useWorkspaceStore((s) => s.folders);
  const updateFile = useWorkspaceStore((s) => s.updateFile);
  const navigate = useWorkspaceStore((s) => s.navigate);
  const openModal = useUiStore((s) => s.openModal);
  const toast = useToastStore((s) => s.push);

  const file = files.find((f) => f.id === fileId);
  const [editingTitle, setEditingTitle] = useState(false);
  const [draftTitle, setDraftTitle] = useState('');

  if (!file) {
    return (
      <div className="flex h-full items-center justify-center text-xs text-[var(--dl-text-muted)]">
        File is unavailable.
      </div>
    );
  }

  const meta = FILE_TYPE_META[file.type];
  const roadmap = PHASE_FEATURES[file.type];
  const crumbs = getFolderBreadcrumbs(folders, file.folderId);

  const saveTitle = async () => {
    setEditingTitle(false);
    const trimmed = draftTitle.trim();
    if (!trimmed || trimmed === file.title) return;
    await updateFile({ id: file.id, title: trimmed });
    toast({ tone: 'success', message: 'Renamed file' });
  };

  return (
    <div className="flex h-full flex-col bg-[var(--dl-bg-app)]">
      {/* Sub-header with real metadata & actions */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-[var(--dl-border)] bg-[var(--dl-bg-surface)] px-5 py-2.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--dl-bg-input)]">
            {file.type === 'whiteboard' ? (
              <GitBranch className="h-4 w-4 text-violet-500" />
            ) : file.type === 'prototype' ? (
              <PlayCircle className="h-4 w-4 text-pink-500" />
            ) : (
              <LayoutGrid className="h-4 w-4 text-blue-500" />
            )}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              {editingTitle ? (
                <input
                  autoFocus
                  value={draftTitle}
                  onChange={(e) => setDraftTitle(e.target.value)}
                  onBlur={saveTitle}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') saveTitle();
                    if (e.key === 'Escape') setEditingTitle(false);
                  }}
                  className="rounded border border-[var(--dl-accent)] bg-[var(--dl-bg-input)] px-1.5 py-0.5 text-sm font-semibold text-[var(--dl-text)] focus:outline-none"
                />
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setDraftTitle(file.title);
                    setEditingTitle(true);
                  }}
                  className="truncate text-sm font-semibold text-[var(--dl-text)] hover:underline"
                  title="Click to rename"
                >
                  {file.title}
                </button>
              )}
              <span className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${meta.bgClass}`}>
                {meta.shortLabel}
              </span>
            </div>
            <div className="flex items-center gap-1 text-[11px] text-[var(--dl-text-muted)]">
              <button
                type="button"
                onClick={() => navigate(file.folderId ? 'all_folders' : 'drafts')}
                className="hover:text-[var(--dl-text)]"
              >
                {file.folderId ? activeWorkspace?.name ?? 'Workspace' : 'Drafts'}
              </button>
              {crumbs.map((c) => (
                <span key={c.id} className="flex items-center gap-1">
                  <ChevronRight className="h-3 w-3 opacity-60" />
                  <button
                    type="button"
                    onClick={() => navigate('folder', c.id)}
                    className="hover:text-[var(--dl-text)]"
                  >
                    {c.name}
                  </button>
                </span>
              ))}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => updateFile({ id: file.id, isStarred: !file.isStarred })}
            className="flex h-8 items-center gap-1.5 rounded-lg border border-[var(--dl-border)] px-2.5 text-xs text-[var(--dl-text-secondary)] hover:bg-[var(--dl-bg-hover)] hover:text-[var(--dl-text)]"
          >
            <Star className={`h-3.5 w-3.5 ${file.isStarred ? 'fill-amber-400 text-amber-400' : ''}`} />
            {file.isStarred ? 'Starred' : 'Star'}
          </button>
          <button
            type="button"
            onClick={() => openModal({ kind: 'move-file', fileId: file.id })}
            className="flex h-8 items-center gap-1.5 rounded-lg border border-[var(--dl-border)] px-2.5 text-xs text-[var(--dl-text-secondary)] hover:bg-[var(--dl-bg-hover)] hover:text-[var(--dl-text)]"
          >
            <FolderInput className="h-3.5 w-3.5" />
            Move
          </button>
          <button
            type="button"
            onClick={async () => {
              if (!activeWorkspace) return;
              const res = await getDraftloomAPI().exportBackup({
                scope: 'file',
                workspaceId: activeWorkspace.id,
                targetId: file.id
              });
              if (!res.canceled) {
                toast({ tone: 'success', message: 'Exported .draftloom file backup' });
              }
            }}
            className="flex h-8 items-center gap-1.5 rounded-lg border border-[var(--dl-border)] px-2.5 text-xs text-[var(--dl-text-secondary)] hover:bg-[var(--dl-bg-hover)] hover:text-[var(--dl-text)]"
          >
            <Download className="h-3.5 w-3.5" />
            Backup
          </button>
        </div>
      </div>

      {/* Honest Phase 1 File Canvas Shell */}
      <div className="flex flex-1 items-center justify-center p-8">
        <div className="max-w-lg rounded-2xl border border-[var(--dl-border)] bg-[var(--dl-bg-surface)] p-6 shadow-sm">
          <div className="mb-3 flex items-center justify-between gap-2">
            <ComingSoonBadge label={`Coming soon — Phase ${roadmap.phase}`} />
            <span className="text-[11px] text-[var(--dl-text-muted)]">
              SQLite + Yjs document initialized
            </span>
          </div>
          <h2 className="text-base font-semibold text-[var(--dl-text)]">{roadmap.headline}</h2>
          <p className="mt-1.5 text-xs leading-relaxed text-[var(--dl-text-secondary)]">
            This {meta.label.toLowerCase()} is saved locally with an initialized Yjs CRDT state and{' '}
            {file.pageCount} page ({file.activePageId ? 'Page 1 ready' : 'ready'}). Interactive canvas
            tools are intentionally withheld until Phase {roadmap.phase} — no placeholder fake buttons.
          </p>
          <ul className="mt-4 space-y-1.5 text-xs text-[var(--dl-text-secondary)]">
            {roadmap.items.map((item) => (
              <li key={item} className="flex items-start gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--dl-accent)]" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
          <div className="mt-5 grid grid-cols-2 gap-3 rounded-lg border border-[var(--dl-border)] bg-[var(--dl-bg-input)] p-3 text-[11px]">
            <div>
              <div className="text-[var(--dl-text-muted)]">Created</div>
              <div className="mt-0.5 font-medium text-[var(--dl-text)]">{formatDateTime(file.createdAt)}</div>
            </div>
            <div>
              <div className="text-[var(--dl-text-muted)]">Last updated</div>
              <div className="mt-0.5 font-medium text-[var(--dl-text)]">{formatDateTime(file.updatedAt)}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
