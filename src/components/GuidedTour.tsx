import { useState } from 'react';
import { ArrowLeft, ArrowRight, FolderTree, Layers, ShieldCheck, X } from 'lucide-react';
import { DraftloomLogo } from './DraftloomLogo';
import { useUiStore } from '@/store/uiStore';
import { formatShortcut } from '@/lib/shortcuts';

const STEPS = [
  {
    icon: <DraftloomLogo size={32} />,
    title: 'Welcome to Draftloom',
    body: 'An offline-first desktop studio built for speed and control. Pro mode is enabled by default — switch to Simple mode anytime from the top bar or Settings.'
  },
  {
    icon: <FolderTree className="h-7 w-7 text-[var(--dl-accent)]" />,
    title: 'Folders, Drafts & Flexible Projects',
    body: 'Organize work as Workspace → Folders (color-coded, up to 10 levels) → Files (design, whiteboard, prototype). Unfiled files live in Drafts. When creating a project, choose Blank (default) or Full UX process (7 subfolders).'
  },
  {
    icon: <Layers className="h-7 w-7 text-violet-500" />,
    title: 'Tabs, Drag & Drop, Right-Click Menus',
    body: 'Open multiple files as persistent tabs across the top bar, reorder tabs by dragging, move files or folders via drag-and-drop, and right-click any card or folder for quick actions.'
  },
  {
    icon: <ShieldCheck className="h-7 w-7 text-emerald-500" />,
    title: '100% Local & Safe Backups',
    body: `Everything persists in local SQLite with crash recovery and portable .draftloom ZIP backups. Press ${formatShortcut('Mod+K')} anytime to search or jump anywhere. You can store your own Gemini API key in Settings (encrypted with OS safeStorage) for Phase 6 AI tools.`
  }
];

export function GuidedTour() {
  const open = useUiStore((s) => s.tourOpen);
  const setOpen = useUiStore((s) => s.setTourOpen);
  const updateSettings = useUiStore((s) => s.updateSettings);
  const [step, setStep] = useState(0);

  if (!open) return null;

  const finish = async () => {
    setOpen(false);
    setStep(0);
    await updateSettings({ tourCompleted: true }).catch(() => {});
  };

  const current = STEPS[step];

  return (
    <div className="fixed inset-0 z-[88] flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]">
      <div className="dl-menu-shadow w-full max-w-md rounded-2xl border border-[var(--dl-border-strong)] bg-[var(--dl-bg-elevated)] p-6 text-[var(--dl-text)]">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex gap-1.5">
            {STEPS.map((_, idx) => (
              <span
                key={idx}
                className={`h-1.5 rounded-full transition-all ${
                  idx === step ? 'w-6 bg-[var(--dl-accent)]' : 'w-1.5 bg-[var(--dl-border-strong)]'
                }`}
              />
            ))}
          </div>
          <button
            type="button"
            onClick={finish}
            className="flex items-center gap-1 rounded-md px-2 py-1 text-[11px] text-[var(--dl-text-muted)] hover:bg-[var(--dl-bg-hover)] hover:text-[var(--dl-text)]"
          >
            Skip
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--dl-bg-input)]">
          {current.icon}
        </div>
        <h2 className="text-base font-semibold tracking-tight">{current.title}</h2>
        <p className="mt-2 text-xs leading-relaxed text-[var(--dl-text-secondary)]">{current.body}</p>

        <div className="mt-6 flex items-center justify-between">
          <span className="text-[11px] text-[var(--dl-text-muted)]">
            Step {step + 1} of {STEPS.length}
          </span>
          <div className="flex items-center gap-2">
            {step > 0 && (
              <button
                type="button"
                onClick={() => setStep((s) => s - 1)}
                className="flex items-center gap-1 rounded-lg border border-[var(--dl-border-strong)] px-3 py-1.5 text-xs font-medium text-[var(--dl-text-secondary)] hover:bg-[var(--dl-bg-hover)]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back
              </button>
            )}
            {step < STEPS.length - 1 ? (
              <button
                type="button"
                onClick={() => setStep((s) => s + 1)}
                className="flex items-center gap-1 rounded-lg bg-[var(--dl-accent)] px-3.5 py-1.5 text-xs font-medium text-[var(--dl-accent-text)] hover:bg-[var(--dl-accent-hover)]"
              >
                Next
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={finish}
                className="rounded-lg bg-[var(--dl-accent)] px-4 py-1.5 text-xs font-medium text-[var(--dl-accent-text)] hover:bg-[var(--dl-accent-hover)]"
              >
                Start using Draftloom
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
