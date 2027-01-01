import { Scale } from 'lucide-react';
import { PLANNED_DESIGN_SYSTEMS } from '@/types/domain';

const BUNDLED_DEPS = [
  { name: 'Electron', license: 'MIT', note: 'Desktop application runtime' },
  { name: 'React & React DOM', license: 'MIT', note: 'User interface library' },
  { name: 'Vite & electron-vite', license: 'MIT', note: 'Build tooling' },
  { name: 'Tailwind CSS', license: 'MIT', note: 'Utility-first styling' },
  { name: 'Lucide Icons (lucide-react)', license: 'ISC (+ Feather MIT notice)', note: 'Original UI iconography' },
  { name: 'Inter (@fontsource/inter)', license: 'OFL-1.1', note: 'Offline-bundled UI typography' },
  { name: 'Zustand', license: 'MIT', note: 'Client state management' },
  { name: 'Yjs', license: 'MIT', note: 'CRDT document engine' },
  { name: 'SQLite (node:sqlite)', license: 'Public Domain / Node MIT', note: 'Built-in zero-native-dependency local SQLite storage with WAL & FTS5' },
  { name: 'JSZip', license: 'MIT OR GPL-3.0-or-later', note: 'Portable .draftloom backup archive (used under MIT)' },
  { name: 'Zod', license: 'MIT', note: 'Schema & IPC validation' },
  { name: 'Konva & react-konva', license: 'MIT', note: 'Hardware-accelerated 2D canvas engine (Phase 2)' },
  { name: 'rbush', license: 'MIT', note: 'R-tree spatial index for 1,000+ layer viewport culling (Phase 2)' },
  { name: '@tanstack/react-virtual', license: 'MIT', note: 'Virtualized layers panel (Phase 2)' },
  { name: 'electron-updater', license: 'MIT', note: 'Opt-in delta in-app updates via free public GitHub Releases' }
];

export function CreditsScreen() {
  return (
    <div className="h-full overflow-y-auto bg-[var(--dl-bg-app)] p-6">
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--dl-accent-soft)]">
            <Scale className="h-5 w-5 text-[var(--dl-accent)]" />
          </div>
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-[var(--dl-text)]">
              Credits & Open Source Licenses
            </h1>
            <p className="text-xs text-[var(--dl-text-muted)]">
              Attribution notices for bundled dependencies and planned Design Systems imports. No third-party logos or proprietary Apple fonts/icons are bundled.
            </p>
          </div>
        </div>

        <section className="overflow-hidden rounded-xl border border-[var(--dl-border)] bg-[var(--dl-bg-surface)]">
          <div className="border-b border-[var(--dl-border)] px-4 py-2.5 text-xs font-semibold text-[var(--dl-text)]">
            Bundled in Phase 1
          </div>
          <div className="divide-y divide-[var(--dl-border)]">
            {BUNDLED_DEPS.map((dep) => (
              <div key={dep.name} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs">
                <div>
                  <div className="font-medium text-[var(--dl-text)]">{dep.name}</div>
                  <div className="text-[11px] text-[var(--dl-text-muted)]">{dep.note}</div>
                </div>
                <span className="rounded-md bg-[var(--dl-bg-input)] px-2 py-0.5 text-[10.5px] font-semibold text-[var(--dl-text-secondary)]">
                  {dep.license}
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="overflow-hidden rounded-xl border border-[var(--dl-border)] bg-[var(--dl-bg-surface)]">
          <div className="border-b border-[var(--dl-border)] px-4 py-2.5 text-xs font-semibold text-[var(--dl-text)]">
            Design Systems License Verification Registry (Phase 5)
          </div>
          <div className="divide-y divide-[var(--dl-border)]">
            {PLANNED_DESIGN_SYSTEMS.map((sys) => (
              <div key={sys.repoSlug} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs">
                <div className="min-w-0 flex-1">
                  <div className="font-medium text-[var(--dl-text)]">
                    {sys.name} <span className="font-mono text-[11px] text-[var(--dl-text-muted)]">({sys.repoSlug})</span>
                  </div>
                  <div className="text-[11px] text-[var(--dl-text-muted)]">{sys.notes}</div>
                </div>
                <span className="shrink-0 rounded-md bg-[var(--dl-bg-input)] px-2 py-0.5 text-[10.5px] font-semibold text-[var(--dl-text-secondary)]">
                  {sys.licenseSpdx}
                </span>
              </div>
            ))}
          </div>
        </section>

        <p className="text-[11px] text-[var(--dl-text-muted)]">
          Full verbatim LICENSE texts for each imported design system repository will be added here in Phase 5 prior to importing component patterns.
        </p>
      </div>
    </div>
  );
}
