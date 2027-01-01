import { useEffect, useRef, useState } from 'react';
import {
  Arrow as KonvaArrow,
  Circle,
  Ellipse,
  Group,
  Layer,
  Rect,
  Stage,
  Text
} from 'react-konva';
import type Konva from 'konva';
import * as Y from 'yjs';
import {
  CheckCircle2,
  FileDown,
  Layers,
  Link2,
  MessageSquare,
  Plus,
  StickyNote,
  Timer,
  Trash2,
  Vote,
  X
} from 'lucide-react';
import { RESEARCH_TEMPLATES } from '@/data/researchTemplates';
import { buildCaseStudyHtml } from '@/engine/caseStudyPdf';
import { useWorkspaceStore } from '@/store/workspaceStore';
import { useToastStore } from '@/store/toastStore';
import { getDraftloomAPI } from '@/lib/api';
import type {
  BoardCommentRecord,
  InsightScreenLinkRecord,
  InterviewRecord,
  ResearchInsightRecord,
  WhiteboardStickyNode,
  WorkspaceFrameOption
} from '@/types/research';

const STICKY_COLORS = ['#FEF3C7', '#DBEAFE', '#DCFCE7', '#FEE2E2', '#EDE9FE', '#FCE7F3'];

function uint8ToBase64(bytes: Uint8Array): string {
  let b = '';
  for (let i = 0; i < bytes.length; i++) b += String.fromCharCode(bytes[i]);
  return btoa(b);
}
function base64ToUint8(b64: string): Uint8Array {
  const s = atob(b64);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

export function ResearchBoardScreen({ fileId }: { fileId: string }) {
  const activeWorkspace = useWorkspaceStore((s) => s.activeWorkspace);
  const files = useWorkspaceStore((s) => s.files);
  const openFileInTab = useWorkspaceStore((s) => s.openFileInTab);
  const toast = useToastStore((s) => s.push);
  const file = files.find((f) => f.id === fileId);

  const stageRef = useRef<Konva.Stage>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const ydocRef = useRef<Y.Doc | null>(null);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [size, setSize] = useState({ width: 900, height: 600 });
  const [nodes, setNodes] = useState<WhiteboardStickyNode[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState('');
  const [zoom, setZoom] = useState(0.95);
  const [pan, setPan] = useState({ x: 40, y: 40 });
  const [votingMode, setVotingMode] = useState(false);
  const [votes, setVotes] = useState<Record<string, number>>({});
  const [templateMenuOpen, setTemplateMenuOpen] = useState(false);
  const [drawerTab, setDrawerTab] = useState<'comments' | 'interviews' | 'insights' | 'case_study'>('insights');

  // Timer state
  const [timerSec, setTimerSec] = useState(300);
  const [timerRunning, setTimerRunning] = useState(false);

  // SQLite research records
  const [comments, setComments] = useState<BoardCommentRecord[]>([]);
  const [interviews, setInterviews] = useState<InterviewRecord[]>([]);
  const [insights, setInsights] = useState<ResearchInsightRecord[]>([]);
  const [links, setLinks] = useState<InsightScreenLinkRecord[]>([]);
  const [frames, setFrames] = useState<WorkspaceFrameOption[]>([]);

  // Forms
  const [commentBody, setCommentBody] = useState('');
  const [intvAlias, setIntvAlias] = useState('');
  const [intvSummary, setIntvSummary] = useState('');
  const [insTitle, setInsTitle] = useState('');
  const [insBody, setInsBody] = useState('');
  const [csTitle, setCsTitle] = useState(file?.title ? `${file.title} — Case Study` : 'UX Case Study');
  const [csSubtitle, setCsSubtitle] = useState('Research, wireframes, and final design decisions');
  const [csProblem, setCsProblem] = useState('');
  const [csProcess, setCsProcess] = useState('');
  const [csOutcomes, setCsOutcomes] = useState('');
  const [csTheme, setCsTheme] = useState<'editorial-light' | 'studio-dark'>('editorial-light');

  // Resize observer
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      const r = entries[0]?.contentRect;
      if (r && r.width > 0 && r.height > 0) setSize({ width: r.width, height: r.height });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Load board Y.Doc + research tables
  useEffect(() => {
    if (!activeWorkspace) return;
    const api = getDraftloomAPI();
    Promise.all([
      api.loadDocument(fileId),
      api.researchGetVotes(fileId),
      api.researchListComments(fileId),
      api.researchListInterviews(activeWorkspace.id),
      api.researchListInsights(activeWorkspace.id),
      api.researchListLinks(activeWorkspace.id),
      api.researchListFrames(activeWorkspace.id)
    ])
      .then(([docData, v, c, intv, ins, lnk, frm]) => {
        const doc = new Y.Doc();
        if (docData.yjsStateBase64) {
          try {
            Y.applyUpdate(doc, base64ToUint8(docData.yjsStateBase64));
          } catch {
            // start fresh
          }
        }
        ydocRef.current = doc;
        const raw = doc.getMap('meta').get('wbNodes');
        if (typeof raw === 'string') {
          setNodes(JSON.parse(raw) as WhiteboardStickyNode[]);
        } else {
          setNodes([]);
        }
        setVotes(v);
        setComments(c);
        setInterviews(intv);
        setInsights(ins);
        setLinks(lnk);
        setFrames(frm);
      })
      .catch((err) => toast({ tone: 'error', message: String(err) }));

    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      ydocRef.current?.destroy();
      ydocRef.current = null;
    };
  }, [activeWorkspace, fileId, toast]);

  // Timer tick + subtle Web Audio chime on finish
  useEffect(() => {
    if (!timerRunning) return;
    const id = setInterval(() => {
      setTimerSec((s) => {
        if (s <= 1) {
          setTimerRunning(false);
          toast({ tone: 'info', message: 'Timer finished!' });
          try {
            const ctx = new AudioContext();
            const osc = ctx.createOscillator();
            osc.frequency.value = 660;
            osc.connect(ctx.destination);
            osc.start();
            osc.stop(ctx.currentTime + 0.25);
          } catch {
            // ignore audio error
          }
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [timerRunning, toast]);

  const persistNodes = (next: WhiteboardStickyNode[]) => {
    setNodes(next);
    const doc = ydocRef.current;
    if (!doc) return;
    doc.getMap('meta').set('wbNodes', JSON.stringify(next));
    // Mirror stickies into Y.Doc nodes map so Home real-canvas thumbnails work!
    const yNodes = doc.getMap<string>('nodes');
    yNodes.forEach((_v, k) => yNodes.delete(k));
    next.forEach((n) => {
      yNodes.set(
        n.id,
        JSON.stringify({
          id: n.id,
          type: n.kind === 'ellipse' ? 'ellipse' : n.kind === 'text' ? 'text' : 'sticky',
          x: n.x,
          y: n.y,
          width: n.width,
          height: n.height,
          fill: n.color,
          text: n.text
        })
      );
    });

    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => {
      const thumb = stageRef.current?.toDataURL({ mimeType: 'image/png', pixelRatio: 0.3 }) ?? null;
      getDraftloomAPI()
        .saveDocument({
          fileId,
          yjsUpdateBase64: uint8ToBase64(Y.encodeStateAsUpdate(doc)),
          activePageId: null,
          pages: [{ id: `pg_${fileId}`, name: 'Board', sortOrder: 0, backgroundColor: '#F8F9FB', tokenModeId: null }],
          sections: [],
          frames: [],
          thumbnailDataUrl: thumb
        })
        .catch(() => {});
    }, 550);
  };

  const addSticky = (color = STICKY_COLORS[0]) => {
    const n: WhiteboardStickyNode = {
      id: `wb_${Date.now().toString(36)}`,
      kind: 'sticky',
      x: Math.round((-pan.x + 180) / zoom),
      y: Math.round((-pan.y + 140) / zoom),
      width: 200,
      height: 150,
      color,
      text: 'Double-click to edit'
    };
    persistNodes([...nodes, n]);
    setSelectedIds([n.id]);
  };

  const applyTemplate = (templateId: string) => {
    const tpl = RESEARCH_TEMPLATES.find((t) => t.id === templateId);
    if (!tpl) return;
    const ox = Math.round((-pan.x + 60) / zoom);
    const oy = Math.round((-pan.y + 60) / zoom);
    persistNodes([...nodes, ...tpl.buildNodes(ox, oy)]);
    setTemplateMenuOpen(false);
    toast({ tone: 'success', message: `Inserted "${tpl.label}" template` });
  };

  const clusterSelected = () => {
    if (selectedIds.length < 2) {
      toast({ tone: 'warning', message: 'Shift-click 2+ sticky notes to group into an affinity cluster' });
      return;
    }
    const sel = nodes.filter((n) => selectedIds.includes(n.id));
    const minX = Math.min(...sel.map((n) => n.x)) - 24;
    const minY = Math.min(...sel.map((n) => n.y)) - 48;
    const maxX = Math.max(...sel.map((n) => n.x + n.width)) + 24;
    const maxY = Math.max(...sel.map((n) => n.y + n.height)) + 24;
    const cluster: WhiteboardStickyNode = {
      id: `wb_cl_${Date.now().toString(36)}`,
      kind: 'cluster',
      x: minX,
      y: minY,
      width: maxX - minX,
      height: maxY - minY,
      color: '#E2E8F0',
      text: 'Affinity Theme'
    };
    persistNodes([cluster, ...nodes]);
    setSelectedIds([cluster.id]);
    toast({ tone: 'success', message: 'Grouped selected notes into Affinity Theme' });
  };

  const exportCaseStudyPdf = async () => {
    if (!activeWorkspace) return;
    const csData = {
      title: csTitle.trim() || 'UX Case Study',
      subtitle: csSubtitle,
      themePreset: csTheme,
      sections: {
        problem: csProblem,
        process: csProcess,
        interviewIds: interviews.map((i) => i.id),
        insightIds: insights.map((i) => i.id),
        frameIds: frames.map((f) => f.frameId),
        outcomes: csOutcomes
      }
    };
    await getDraftloomAPI().researchSaveCaseStudy({ workspaceId: activeWorkspace.id, ...csData });
    const html = buildCaseStudyHtml({ caseStudy: csData, interviews, insights, frames });
    const res = await getDraftloomAPI().exportPdfFromHtml({
      defaultName: `${csData.title.replace(/[^a-z0-9-_]/gi, '_')}.pdf`,
      html,
      landscape: false
    });
    if (!res.canceled) toast({ tone: 'success', message: 'Exported portfolio case study PDF' });
  };

  const formatTimer = `${Math.floor(timerSec / 60)}:${String(timerSec % 60).padStart(2, '0')}`;
  const editingNode = editingId ? nodes.find((n) => n.id === editingId) : null;

  return (
    <div className="flex h-full flex-col bg-[var(--dl-bg-app)]">
      {/* Research Board Toolbar */}
      <div className="flex h-11 shrink-0 items-center justify-between gap-2 border-b border-[var(--dl-border)] bg-[var(--dl-bg-surface)] px-3">
        <div className="flex items-center gap-2">
          <span className="dl-t-sm truncate font-semibold text-[var(--dl-text)]">
            {file?.title ?? 'Research board'}
          </span>

          <div className="mx-1 h-5 w-px bg-[var(--dl-border)]" />

          <button type="button" onClick={() => addSticky()} className={tbBtn}>
            <StickyNote className="h-3.5 w-3.5 text-amber-500" /> Sticky
          </button>

          <div className="flex items-center gap-1">
            {STICKY_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => addSticky(c)}
                className="h-4 w-4 rounded-full ring-1 ring-black/15 hover:scale-110"
                style={{ backgroundColor: c }}
                title="Add sticky note"
              />
            ))}
          </div>

          <button type="button" onClick={clusterSelected} className={tbBtn} title="Group selected stickies into affinity theme">
            <Layers className="h-3.5 w-3.5" /> Cluster
          </button>

          <div className="relative">
            <button type="button" onClick={() => setTemplateMenuOpen((v) => !v)} className={tbBtn}>
              <Plus className="h-3.5 w-3.5" /> Templates (7)
            </button>
            {templateMenuOpen && (
              <div className="dl-menu-shadow dl-r-lg absolute left-0 top-9 z-40 w-60 bg-[var(--dl-bg-elevated)] p-2">
                {RESEARCH_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => applyTemplate(tpl.id)}
                    className="dl-r flex w-full flex-col px-2.5 py-2 text-left hover:bg-[var(--dl-bg-hover)]"
                  >
                    <span className="dl-t-xs font-semibold text-[var(--dl-text)]">{tpl.label}</span>
                    <span className="dl-t-xs text-[var(--dl-text-muted)]">{tpl.description}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setVotingMode((v) => !v)}
            className={`dl-r dl-t-xs flex h-8 items-center gap-1.5 px-2.5 font-medium ${
              votingMode ? 'bg-[var(--dl-accent)] text-[var(--dl-accent-text)]' : 'bg-[var(--dl-bg-input)] text-[var(--dl-text)]'
            }`}
          >
            <Vote className="h-3.5 w-3.5" /> {votingMode ? 'Voting ON' : 'Vote'}
          </button>
          {Object.keys(votes).length > 0 && (
            <button
              type="button"
              onClick={async () => setVotes(await getDraftloomAPI().researchClearVotes(fileId))}
              className="dl-t-xs text-[var(--dl-text-muted)] hover:text-[var(--dl-danger)]"
            >
              Clear votes
            </button>
          )}

          <div className="dl-r flex items-center gap-1.5 bg-[var(--dl-bg-input)] px-2 py-1">
            <Timer className="h-3.5 w-3.5 text-[var(--dl-accent)]" />
            <span className="dl-t-xs font-mono font-semibold text-[var(--dl-text)]">{formatTimer}</span>
            <button
              type="button"
              onClick={() => setTimerRunning((v) => !v)}
              className="dl-t-xs text-[var(--dl-accent)] hover:underline"
            >
              {timerRunning ? 'Pause' : 'Start'}
            </button>
            <button
              type="button"
              onClick={() => {
                setTimerRunning(false);
                setTimerSec(300);
              }}
              className="dl-t-xs text-[var(--dl-text-muted)]"
            >
              5m
            </button>
          </div>

          {selectedIds.length > 0 && (
            <button
              type="button"
              onClick={() => {
                persistNodes(nodes.filter((n) => !selectedIds.includes(n.id)));
                setSelectedIds([]);
              }}
              className="dl-r flex h-8 w-8 items-center justify-center text-[var(--dl-danger)] hover:bg-[var(--dl-danger-soft)]"
              title="Delete selected"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Main Split: Infinite Board + Research Drawer */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        <div
          ref={containerRef}
          className="relative min-w-0 flex-1 overflow-hidden"
          style={{
            backgroundColor: '#F8F9FB',
            backgroundImage: 'radial-gradient(rgba(15,23,42,0.14) 1px, transparent 1px)',
            backgroundSize: '20px 20px'
          }}
        >
          <Stage
            ref={stageRef}
            width={size.width}
            height={size.height}
            x={pan.x}
            y={pan.y}
            scaleX={zoom}
            scaleY={zoom}
            draggable
            onDragEnd={(e) => {
              if (e.target === e.target.getStage()) setPan({ x: e.target.x(), y: e.target.y() });
            }}
            onWheel={(e) => {
              e.evt.preventDefault();
              if (e.evt.ctrlKey || e.evt.metaKey) {
                setZoom((z) => Math.min(3, Math.max(0.25, e.evt.deltaY > 0 ? z / 1.1 : z * 1.1)));
              } else {
                setPan((p) => ({ x: p.x - e.evt.deltaX, y: p.y - e.evt.deltaY }));
              }
            }}
            onMouseDown={(e) => {
              if (e.target === e.target.getStage()) setSelectedIds([]);
            }}
          >
            <Layer>
              {nodes.map((n) => {
                const isSel = selectedIds.includes(n.id);
                const vCount = votes[n.id] ?? 0;

                if (n.kind === 'arrow') {
                  return (
                    <KonvaArrow
                      key={n.id}
                      points={[n.x, n.y, n.toX ?? n.x + n.width, n.toY ?? n.y]}
                      stroke={n.color}
                      fill={n.color}
                      strokeWidth={2}
                      pointerLength={8}
                      pointerWidth={7}
                    />
                  );
                }

                return (
                  <Group
                    key={n.id}
                    x={n.x}
                    y={n.y}
                    draggable={!votingMode}
                    onClick={async (e) => {
                      e.cancelBubble = true;
                      if (votingMode) {
                        const updated = await getDraftloomAPI().researchAddVote(fileId, n.id);
                        setVotes(updated);
                        return;
                      }
                      setSelectedIds((prev) =>
                        e.evt.shiftKey
                          ? prev.includes(n.id)
                            ? prev.filter((x) => x !== n.id)
                            : [...prev, n.id]
                          : [n.id]
                      );
                    }}
                    onDblClick={(e) => {
                      e.cancelBubble = true;
                      setEditingId(n.id);
                      setEditingText(n.text);
                    }}
                    onDragEnd={(e) => {
                      persistNodes(
                        nodes.map((x) => (x.id === n.id ? { ...x, x: Math.round(e.target.x()), y: Math.round(e.target.y()) } : x))
                      );
                    }}
                  >
                    {n.kind === 'ellipse' ? (
                      <Ellipse
                        x={n.width / 2}
                        y={n.height / 2}
                        radiusX={n.width / 2}
                        radiusY={n.height / 2}
                        fill={n.color}
                        stroke={isSel ? '#2563EB' : 'rgba(15,23,42,0.16)'}
                        strokeWidth={isSel ? 2 : 1}
                      />
                    ) : (
                      <Rect
                        width={n.width}
                        height={n.height}
                        rx={n.kind === 'cluster' ? 14 : 8}
                        fill={n.kind === 'cluster' ? `${n.color}66` : n.color}
                        stroke={isSel ? '#2563EB' : n.kind === 'cluster' ? '#94A3B8' : 'rgba(15,23,42,0.12)'}
                        strokeWidth={isSel ? 2 : 1}
                        dash={n.kind === 'cluster' ? [6, 4] : undefined}
                        shadowEnabled={n.kind === 'sticky'}
                        shadowBlur={10}
                        shadowOffsetY={4}
                        shadowColor="rgba(15,23,42,0.12)"
                      />
                    )}

                    <Text
                      x={12}
                      y={n.kind === 'cluster' ? 12 : 14}
                      width={n.width - 24}
                      height={n.kind === 'cluster' ? 28 : n.height - 28}
                      text={n.text}
                      fontSize={n.kind === 'cluster' ? 14 : 13}
                      fontStyle={n.kind === 'cluster' || n.kind === 'rect' ? '600' : '400'}
                      fill={n.color === '#2563EB' ? '#FFFFFF' : '#0F172A'}
                      fontFamily="Inter, sans-serif"
                      align={n.kind === 'rect' || n.kind === 'ellipse' ? 'center' : 'left'}
                      verticalAlign={n.kind === 'rect' || n.kind === 'ellipse' ? 'middle' : 'top'}
                    />

                    {vCount > 0 && (
                      <Group x={n.width - 26} y={-10}>
                        <Circle radius={13} fill="#2563EB" />
                        <Text x={-13} y={-6} width={26} align="center" text={String(vCount)} fontSize={12} fontStyle="700" fill="#FFFFFF" />
                      </Group>
                    )}
                  </Group>
                );
              })}
            </Layer>
          </Stage>

          {editingNode && (
            <textarea
              autoFocus
              value={editingText}
              onChange={(e) => setEditingText(e.target.value)}
              onBlur={() => {
                persistNodes(nodes.map((n) => (n.id === editingNode.id ? { ...n, text: editingText } : n)));
                setEditingId(null);
              }}
              style={{
                position: 'absolute',
                left: editingNode.x * zoom + pan.x,
                top: editingNode.y * zoom + pan.y,
                width: editingNode.width * zoom,
                height: editingNode.height * zoom
              }}
              className="z-30 rounded-lg border-2 border-[var(--dl-accent)] bg-white p-2 text-xs text-slate-900 focus:outline-none"
            />
          )}
        </div>

        {/* Right Research & Case Study Drawer */}
        <aside className="flex w-80 shrink-0 flex-col border-l border-[var(--dl-border)] bg-[var(--dl-bg-sidebar)]">
          <div className="flex border-b border-[var(--dl-border)] px-2 pt-2 gap-1">
            {(
              [
                { id: 'insights', label: 'Insights' },
                { id: 'interviews', label: 'Notes' },
                { id: 'comments', label: 'Chat' },
                { id: 'case_study', label: 'PDF' }
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setDrawerTab(t.id)}
                className={`dl-t-xs flex-1 rounded-t-md py-2 font-medium ${
                  drawerTab === t.id ? 'bg-[var(--dl-bg-surface)] text-[var(--dl-text)]' : 'text-[var(--dl-text-muted)]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto p-3">
            {drawerTab === 'insights' && (
              <>
                <div className="space-y-1.5">
                  <input value={insTitle} onChange={(e) => setInsTitle(e.target.value)} placeholder="New insight title" className={inpCls} />
                  <textarea rows={2} value={insBody} onChange={(e) => setInsBody(e.target.value)} placeholder="Evidence & takeaway…" className={inpCls} />
                  <button
                    type="button"
                    onClick={async () => {
                      if (!insTitle.trim() || !activeWorkspace) return;
                      const created = await getDraftloomAPI().researchCreateInsight({
                        workspaceId: activeWorkspace.id,
                        fileId,
                        boardNodeId: selectedIds[0] ?? null,
                        title: insTitle,
                        body: insBody
                      });
                      setInsights((prev) => [created, ...prev]);
                      setInsTitle('');
                      setInsBody('');
                    }}
                    className="dl-r dl-t-xs w-full bg-[var(--dl-accent)] py-1.5 font-medium text-[var(--dl-accent-text)]"
                  >
                    + Save insight
                  </button>
                </div>

                {insights.map((ins) => {
                  const insLinks = links.filter((l) => l.insightId === ins.id);
                  return (
                    <div key={ins.id} className="dl-r space-y-1.5 bg-[var(--dl-bg-surface)] p-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="dl-t-xs font-semibold text-[var(--dl-text)]">{ins.title}</div>
                        <button
                          type="button"
                          onClick={async () => {
                            await getDraftloomAPI().researchDeleteInsight(ins.id);
                            setInsights((p) => p.filter((x) => x.id !== ins.id));
                          }}
                          className="text-[var(--dl-text-muted)] hover:text-[var(--dl-danger)]"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      {ins.isAiAssumption && (
                        <div className="dl-t-xs flex items-center justify-between rounded bg-amber-500/15 px-2 py-1 text-amber-500">
                          <span>AI assumption — verify</span>
                          <button
                            type="button"
                            onClick={async () => {
                              await getDraftloomAPI().researchVerifyInsight(ins.id);
                              setInsights((p) => p.map((x) => (x.id === ins.id ? { ...x, isAiAssumption: false } : x)));
                            }}
                            className="underline"
                          >
                            Verify
                          </button>
                        </div>
                      )}
                      <p className="dl-t-xs text-[var(--dl-text-secondary)]">{ins.body}</p>
                      {insLinks.map((lnk) => (
                        <div key={lnk.id} className="dl-r-sm dl-t-xs flex items-center justify-between bg-[var(--dl-bg-input)] px-2 py-1">
                          <button
                            type="button"
                            onClick={() => openFileInTab(lnk.fileId)}
                            className="flex items-center gap-1 truncate text-[var(--dl-accent)] hover:underline"
                          >
                            <Link2 className="h-3 w-3 shrink-0" />
                            <span className="truncate">{lnk.frameName} ({lnk.fileTitle})</span>
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await getDraftloomAPI().researchUnlinkInsight(lnk.id);
                              setLinks((p) => p.filter((x) => x.id !== lnk.id));
                            }}
                            className="text-[var(--dl-text-muted)]"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </div>
                      ))}
                      {frames.length > 0 && (
                        <select
                          defaultValue=""
                          onChange={async (e) => {
                            const f = frames.find((x) => x.frameId === e.target.value);
                            if (!f || !activeWorkspace) return;
                            await getDraftloomAPI().researchLinkInsight({
                              insightId: ins.id,
                              fileId: f.fileId,
                              pageId: f.pageId,
                              frameId: f.frameId
                            });
                            setLinks(await getDraftloomAPI().researchListLinks(activeWorkspace.id));
                            e.target.value = '';
                          }}
                          className={inpCls}
                        >
                          <option value="">+ Link to design screen…</option>
                          {frames.map((f) => (
                            <option key={f.frameId} value={f.frameId}>
                              {f.frameName} — {f.fileTitle}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                  );
                })}
              </>
            )}

            {drawerTab === 'interviews' && (
              <>
                <div className="space-y-1.5">
                  <input value={intvAlias} onChange={(e) => setIntvAlias(e.target.value)} placeholder="Participant alias (e.g. P01)" className={inpCls} />
                  <textarea rows={3} value={intvSummary} onChange={(e) => setIntvSummary(e.target.value)} placeholder="Key quotes & observations…" className={inpCls} />
                  <button
                    type="button"
                    onClick={async () => {
                      if (!intvAlias.trim() || !activeWorkspace) return;
                      const created = await getDraftloomAPI().researchCreateInterview({
                        workspaceId: activeWorkspace.id,
                        fileId,
                        participantAlias: intvAlias,
                        summary: intvSummary,
                        notesMarkdown: intvSummary
                      });
                      setInterviews((p) => [created, ...p]);
                      setIntvAlias('');
                      setIntvSummary('');
                    }}
                    className="dl-r dl-t-xs w-full bg-[var(--dl-accent)] py-1.5 font-medium text-[var(--dl-accent-text)]"
                  >
                    + Add interview note
                  </button>
                </div>
                {interviews.map((i) => (
                  <div key={i.id} className="dl-r space-y-1 bg-[var(--dl-bg-surface)] p-2.5">
                    <div className="flex justify-between">
                      <span className="dl-t-xs font-semibold text-[var(--dl-text)]">{i.participantAlias}</span>
                      <button
                        type="button"
                        onClick={async () => {
                          await getDraftloomAPI().researchDeleteInterview(i.id);
                          setInterviews((p) => p.filter((x) => x.id !== i.id));
                        }}
                        className="text-[var(--dl-text-muted)] hover:text-[var(--dl-danger)]"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                    <p className="dl-t-xs text-[var(--dl-text-secondary)]">{i.summary}</p>
                  </div>
                ))}
              </>
            )}

            {drawerTab === 'comments' && (
              <>
                <div className="flex gap-1.5">
                  <input value={commentBody} onChange={(e) => setCommentBody(e.target.value)} placeholder="Add comment…" className={`${inpCls} flex-1`} />
                  <button
                    type="button"
                    onClick={async () => {
                      if (!commentBody.trim()) return;
                      const c = await getDraftloomAPI().researchAddComment({
                        fileId,
                        body: commentBody,
                        targetNodeId: selectedIds[0] ?? null
                      });
                      setComments((p) => [...p, c]);
                      setCommentBody('');
                    }}
                    className="dl-r dl-t-xs bg-[var(--dl-accent)] px-2.5 text-[var(--dl-accent-text)]"
                  >
                    <MessageSquare className="h-3.5 w-3.5" />
                  </button>
                </div>
                {comments.map((c) => (
                  <div key={c.id} className={`dl-r space-y-1 bg-[var(--dl-bg-surface)] p-2.5 ${c.resolved ? 'opacity-60' : ''}`}>
                    <div className="flex items-center justify-between">
                      <span className="dl-t-xs font-semibold text-[var(--dl-text)]">{c.authorName}</span>
                      <button
                        type="button"
                        onClick={async () => {
                          await getDraftloomAPI().researchToggleCommentResolved(c.id, !c.resolved);
                          setComments((p) => p.map((x) => (x.id === c.id ? { ...x, resolved: !x.resolved } : x)));
                        }}
                        className="text-[var(--dl-success)]"
                        title="Resolve"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <p className="dl-t-xs text-[var(--dl-text-secondary)]">{c.body}</p>
                  </div>
                ))}
              </>
            )}

            {drawerTab === 'case_study' && (
              <div className="space-y-2.5">
                <div className="dl-t-xs text-[var(--dl-text-muted)]">
                  Bundles {interviews.length} interview(s), {insights.length} insight(s), and {frames.length} screen(s) into a portfolio PDF.
                </div>
                <input value={csTitle} onChange={(e) => setCsTitle(e.target.value)} placeholder="Title" className={inpCls} />
                <input value={csSubtitle} onChange={(e) => setCsSubtitle(e.target.value)} placeholder="Subtitle" className={inpCls} />
                <textarea rows={2} value={csProblem} onChange={(e) => setCsProblem(e.target.value)} placeholder="Problem statement…" className={inpCls} />
                <textarea rows={2} value={csProcess} onChange={(e) => setCsProcess(e.target.value)} placeholder="Process…" className={inpCls} />
                <textarea rows={2} value={csOutcomes} onChange={(e) => setCsOutcomes(e.target.value)} placeholder="Outcomes & metrics…" className={inpCls} />
                <select value={csTheme} onChange={(e) => setCsTheme(e.target.value as 'editorial-light' | 'studio-dark')} className={inpCls}>
                  <option value="editorial-light">Editorial Light PDF</option>
                  <option value="studio-dark">Studio Dark PDF</option>
                </select>
                <button
                  type="button"
                  onClick={exportCaseStudyPdf}
                  className="dl-r dl-t-xs flex h-9 w-full items-center justify-center gap-1.5 bg-[var(--dl-accent)] font-semibold text-[var(--dl-accent-text)]"
                >
                  <FileDown className="h-4 w-4" /> Export Portfolio PDF
                </button>
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}

const tbBtn =
  'dl-r dl-t-xs flex h-8 items-center gap-1.5 bg-[var(--dl-bg-input)] px-2.5 font-medium text-[var(--dl-text)] hover:bg-[var(--dl-bg-hover)]';
const inpCls =
  'dl-r-sm dl-t-xs w-full bg-[var(--dl-bg-input)] px-2 py-1.5 text-[var(--dl-text)] placeholder:text-[var(--dl-text-muted)] focus:outline-none focus:ring-1 focus:ring-[var(--dl-accent)]';
