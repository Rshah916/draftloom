import { useState } from 'react';
import * as Y from 'yjs';
import { Download, Layers, Plus, Scale } from 'lucide-react';
import {
  buildEditableComponentNodes,
  buildTokenDocFromStyle,
  DESIGN_SYSTEM_ENTRIES,
  LIBRARY_COMPONENT_KINDS,
  STYLE_PRESETS,
  type LibraryComponentKind
} from '@/data/designSystemsLibrary';
import { useWorkspaceStore } from '@/store/workspaceStore';
import { useToastStore } from '@/store/toastStore';
import { getDraftloomAPI } from '@/lib/api';

export function DesignSystemsScreen() {
  const navigate = useWorkspaceStore((s) => s.navigate);
  const createFile = useWorkspaceStore((s) => s.createFile);
  const openFileInTab = useWorkspaceStore((s) => s.openFileInTab);
  const toast = useToastStore((s) => s.push);

  const [activeSystemId, setActiveSystemId] = useState(DESIGN_SYSTEM_ENTRIES[0].id);
  const [activeStyleId, setActiveStyleId] = useState(STYLE_PRESETS[0].id);

  const activeSystem = DESIGN_SYSTEM_ENTRIES.find((s) => s.id === activeSystemId) ?? DESIGN_SYSTEM_ENTRIES[0];
  const activeStyle = STYLE_PRESETS.find((s) => s.id === activeStyleId) ?? STYLE_PRESETS[0];

  const handleOpenKitInNewFile = async (singleKind?: LibraryComponentKind) => {
    try {
      const file = await createFile({
        folderId: null,
        type: 'design',
        title: singleKind
          ? `${activeSystem.name} — ${singleKind}`
          : `${activeSystem.name} (${activeStyle.label})`
      });
      const loaded = await getDraftloomAPI().loadDocument(file.id);
      const doc = new Y.Doc();
      if (loaded.yjsStateBase64) {
        const bin = atob(loaded.yjsStateBase64);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        Y.applyUpdate(doc, bytes);
      }
      const pageId = loaded.activePageId ?? 'pg_1';
      const nodesMap = doc.getMap<string>('nodes');
      const kinds = singleKind ? [singleKind] : LIBRARY_COMPONENT_KINDS.map((k) => k.id);

      let cx = 80;
      let cy = 80;
      kinds.forEach((k, idx) => {
        const built = buildEditableComponentNodes(k, activeSystem, activeStyle, pageId, cx, cy);
        for (const n of built) nodesMap.set(n.id, JSON.stringify(n));
        cx += (built[0]?.width ?? 220) + 48;
        if ((idx + 1) % 3 === 0) {
          cx = 80;
          cy += 260;
        }
      });

      const tok = buildTokenDocFromStyle(activeStyle);
      doc.getMap('meta').set('variableModes', JSON.stringify(tok.modes));
      doc.getMap('meta').set('variables', JSON.stringify(tok.variables.map((v, i) => ({ ...v, id: `var_lib_${i}` }))));

      const upd = Y.encodeStateAsUpdate(doc);
      let b = '';
      for (let i = 0; i < upd.length; i++) b += String.fromCharCode(upd[i]);

      await getDraftloomAPI().saveDocument({
        fileId: file.id,
        yjsUpdateBase64: btoa(b),
        activePageId: pageId,
        pages: [{ id: pageId, name: 'Components', sortOrder: 0, backgroundColor: activeStyle.bg, tokenModeId: 'light' }],
        sections: [],
        frames: []
      });

      await openFileInTab(file.id);
      toast({
        tone: 'success',
        message: `Created editable ${activeSystem.name} canvas (${activeStyle.label})`
      });
    } catch (err) {
      toast({ tone: 'error', message: err instanceof Error ? err.message : 'Failed to generate kit' });
    }
  };

  const handleExportTokens = async () => {
    const doc = buildTokenDocFromStyle(activeStyle);
    const res = await getDraftloomAPI().saveExportText({
      defaultName: `${activeStyle.id}-tokens.json`,
      content: JSON.stringify(doc, null, 2),
      extension: 'json',
      filterName: 'Design Tokens JSON'
    });
    if (!res.canceled) toast({ tone: 'success', message: `Exported ${activeStyle.label} tokens JSON` });
  };

  return (
    <div className="h-full overflow-y-auto bg-[var(--dl-bg-app)] p-6">
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="dl-r flex h-10 w-10 items-center justify-center bg-[var(--dl-accent-soft)] text-[var(--dl-accent)]">
              <Layers className="h-5 w-5" />
            </span>
            <div>
              <h1 className="dl-t-xl font-semibold text-[var(--dl-text)]">Design Systems Library</h1>
              <p className="dl-t-xs text-[var(--dl-text-muted)]">
                Rebuilt as native editable layers — shared token format, zero company logos, no SF Pro/SF Symbols.
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleExportTokens}
              className="dl-r dl-t-xs flex h-9 items-center gap-1.5 bg-[var(--dl-bg-input)] px-3 font-medium text-[var(--dl-text)] hover:bg-[var(--dl-bg-hover)]"
            >
              <Download className="h-3.5 w-3.5" /> Export tokens JSON
            </button>
            <button
              type="button"
              onClick={() => navigate('credits')}
              className="dl-r dl-t-xs flex h-9 items-center gap-1.5 bg-[var(--dl-bg-input)] px-3 font-medium text-[var(--dl-text)] hover:bg-[var(--dl-bg-hover)]"
            >
              <Scale className="h-3.5 w-3.5" /> Credits & Licenses
            </button>
            <button
              type="button"
              onClick={() => handleOpenKitInNewFile()}
              className="dl-r dl-t-xs flex h-9 items-center gap-1.5 bg-[var(--dl-accent)] px-4 font-medium text-[var(--dl-accent-text)] hover:bg-[var(--dl-accent-hover)]"
            >
              <Plus className="h-4 w-4" /> Open full kit (10 components)
            </button>
          </div>
        </div>

        {/* 9 One-Click Style Presets */}
        <section className="space-y-2">
          <div className="dl-t-xs font-semibold uppercase tracking-wide text-[var(--dl-text-muted)]">
            Visual style presets (9)
          </div>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-9">
            {STYLE_PRESETS.map((st) => (
              <button
                key={st.id}
                type="button"
                onClick={() => setActiveStyleId(st.id)}
                className={`dl-r flex flex-col items-center gap-1.5 p-2 text-center transition-all ${
                  activeStyleId === st.id
                    ? 'bg-[var(--dl-accent-soft)] ring-2 ring-[var(--dl-accent)]'
                    : 'bg-[var(--dl-bg-surface)] hover:bg-[var(--dl-bg-hover)]'
                }`}
              >
                <span
                  className="h-6 w-full rounded"
                  style={{
                    backgroundColor: st.surface,
                    border: `${Math.min(2, st.borderWidth)}px solid ${st.border === 'transparent' ? '#CBD5E1' : st.border}`,
                    borderRadius: Math.min(8, st.radius)
                  }}
                />
                <span className="dl-t-xs truncate font-medium text-[var(--dl-text)]">{st.label.split(' ')[0]}</span>
              </button>
            ))}
          </div>
        </section>

        {/* 8 Design System Libraries */}
        <section className="space-y-2">
          <div className="dl-t-xs font-semibold uppercase tracking-wide text-[var(--dl-text-muted)]">
            Component systems
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {DESIGN_SYSTEM_ENTRIES.map((sys) => (
              <button
                key={sys.id}
                type="button"
                onClick={() => setActiveSystemId(sys.id)}
                className={`dl-r-lg p-3 text-left transition-all ${
                  activeSystemId === sys.id
                    ? 'bg-[var(--dl-accent-soft)] ring-2 ring-[var(--dl-accent)]'
                    : 'bg-[var(--dl-bg-surface)] hover:bg-[var(--dl-bg-hover)]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="dl-t-sm truncate font-semibold text-[var(--dl-text)]">{sys.name}</span>
                  <span className="h-3 w-3 shrink-0 rounded-full" style={{ backgroundColor: sys.accent }} />
                </div>
                <div className="dl-t-xs mt-1 truncate font-mono text-[var(--dl-text-muted)]">{sys.license}</div>
              </button>
            ))}
          </div>
        </section>

        {/* 10 Editable Components Grid */}
        <section className="space-y-2">
          <div className="dl-t-xs font-semibold uppercase tracking-wide text-[var(--dl-text-muted)]">
            {activeSystem.name} × {activeStyle.label} — 10 editable components
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {LIBRARY_COMPONENT_KINDS.map((comp) => (
              <button
                key={comp.id}
                type="button"
                onClick={() => handleOpenKitInNewFile(comp.id)}
                className="dl-r-lg flex flex-col items-start gap-2 bg-[var(--dl-bg-surface)] p-3 text-left hover:bg-[var(--dl-bg-hover)]"
              >
                <div
                  className="flex h-16 w-full items-center justify-center rounded-md"
                  style={{ backgroundColor: activeStyle.bg }}
                >
                  <div
                    className="px-3 py-1 text-xs font-semibold"
                    style={{
                      backgroundColor: comp.id === 'button' ? activeStyle.accent : activeStyle.surface,
                      color: comp.id === 'button' ? '#FFFFFF' : activeStyle.text,
                      border: `${Math.min(2, activeStyle.borderWidth)}px solid ${activeStyle.border}`,
                      borderRadius: comp.id === 'avatar' || comp.id === 'toggle' ? 999 : Math.min(12, activeStyle.radius)
                    }}
                  >
                    {comp.label}
                  </div>
                </div>
                <span className="dl-t-xs font-medium text-[var(--dl-text)]">Open {comp.label}</span>
              </button>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
