import { afterEach, describe, expect, it } from 'vitest';
import { closeDatabase, openDatabase, type DatabaseContext } from '../electron/main/db/connection';
import { ensureDefaultWorkspace } from '../electron/main/db/repositories/workspaces';
import { createFile, getFileYjsState } from '../electron/main/db/repositories/files';
import * as researchRepo from '../electron/main/db/repositories/research';
import * as snapshotsRepo from '../electron/main/db/repositories/snapshots';
import * as webRepo from '../electron/main/db/repositories/websites';
import { buildCaseStudyHtml } from '@/engine/caseStudyPdf';
import { runAccessibilityAudit } from '@/engine/accessibility';
import { generateReactTailwindCode } from '@/engine/codegen/reactTailwind';
import { buildStaticSiteFiles } from '@/engine/codegen/staticSite';
import { buildEditableComponentNodes, DESIGN_SYSTEM_ENTRIES, LIBRARY_COMPONENT_KINDS, STYLE_PRESETS } from '@/data/designSystemsLibrary';
import { RESEARCH_TEMPLATES } from '@/data/researchTemplates';
import { DEFAULT_AUTO_LAYOUT, DEFAULT_CONSTRAINTS, type DesignNode } from '@/types/editor';

let ctx: DatabaseContext | null = null;
afterEach(() => {
  closeDatabase(ctx);
  ctx = null;
});

function mkText(id: string, fill: string, parentId: string | null = 'f1'): DesignNode {
  return {
    id, pageId: 'p1', parentId, childrenIds: [], type: 'text', name: 'Btn Label',
    x: 10, y: 10, width: 32, height: 24, rotation: 0, opacity: 1, visible: true, locked: false,
    fill, fillOpacity: 1, stroke: 'transparent', strokeWidth: 0, cornerRadius: 0, clipContent: false, effects: [],
    text: 'Click me', fontFamily: 'Inter', fontSize: 14, fontWeight: 500, lineHeight: 1.4, letterSpacing: 0, textAlign: 'left',
    constraints: { ...DEFAULT_CONSTRAINTS }, autoLayout: { ...DEFAULT_AUTO_LAYOUT }, layoutGrids: [], absolutePosition: false,
    tokenBindings: {}, exportPresets: []
  };
}

describe('Phases 4–10 Verification', () => {
  it('Phase 4: provides 7 research templates, insight linking & Case Study PDF HTML', () => {
    expect(RESEARCH_TEMPLATES).toHaveLength(7);
    ctx = openDatabase(':memory:');
    const ws = ensureDefaultWorkspace(ctx.db);
    const board = createFile(ctx.db, { workspaceId: ws.id, folderId: null, type: 'whiteboard', title: 'Discovery' });
    const design = createFile(ctx.db, { workspaceId: ws.id, folderId: null, type: 'design', title: 'App UI' });
    const pageId = design.activePageId!;

    ctx.db.prepare(
      `INSERT INTO frames_index (id, file_id, page_id, section_id, name, x, y, width, height, is_ready_for_dev, updated_at)
       VALUES ('frm_1', ?, ?, NULL, 'Checkout', 0, 0, 390, 844, 0, ?)`
    ).run(design.id, pageId, new Date().toISOString());

    const intv = researchRepo.createInterview(ctx.db, { workspaceId: ws.id, fileId: board.id, participantAlias: 'P01', summary: 'Shipping confused user' });
    const ins = researchRepo.createInsight(ctx.db, { workspaceId: ws.id, fileId: board.id, title: 'Clarify fees', body: 'Users hesitated on step 3', isAiAssumption: true });
    expect(ins.isAiAssumption).toBe(true);
    researchRepo.verifyInsight(ctx.db, ins.id);
    expect(researchRepo.listInsights(ctx.db, ws.id)[0].isAiAssumption).toBe(false);

    researchRepo.linkInsightToFrame(ctx.db, { insightId: ins.id, fileId: design.id, pageId, frameId: 'frm_1' });
    const links = researchRepo.listInsightLinks(ctx.db, ws.id);
    expect(links).toHaveLength(1);
    expect(links[0].frameName).toBe('Checkout');

    const votes = researchRepo.addVote(ctx.db, board.id, 'sticky_1');
    expect(votes['sticky_1']).toBe(1);

    const html = buildCaseStudyHtml({
      caseStudy: { title: 'Checkout Study', subtitle: '2027', themePreset: 'editorial-light', sections: { problem: 'Drop-off', process: 'Interviews', interviewIds: [intv.id], insightIds: [ins.id], frameIds: ['frm_1'], outcomes: '+18% completion' } },
      interviews: [intv],
      insights: researchRepo.listInsights(ctx.db, ws.id),
      frames: researchRepo.listWorkspaceFrames(ctx.db, ws.id)
    });
    expect(html).toContain('Checkout Study');
    expect(html).toContain('Clarify fees');
  });

  it('Phase 5: offers 8 design systems, 10 editable components, and 9 style presets', () => {
    expect(DESIGN_SYSTEM_ENTRIES).toHaveLength(8);
    expect(LIBRARY_COMPONENT_KINDS).toHaveLength(10);
    expect(STYLE_PRESETS).toHaveLength(9);
    const built = buildEditableComponentNodes('card', DESIGN_SYSTEM_ENTRIES[0], STYLE_PRESETS[3], 'pg_1');
    expect(built[0].type).toBe('component');
    expect(built.length).toBeGreaterThan(1);
  });

  it('Phase 6: offline accessibility audit catches low contrast and small touch targets', () => {
    const parent: DesignNode = { ...mkText('f1', '#FFFFFF', null), type: 'frame', width: 390, height: 844 };
    const badText = mkText('t1', '#E2E8F0', 'f1'); // very low contrast on #FFFFFF + 32×24 touch target named "Btn Label"
    const issues = runAccessibilityAudit({ f1: parent, t1: badText }, 'p1', '#FFFFFF', 44);
    expect(issues.some((i) => i.kind === 'contrast' && i.suggestedFix === '#0F172A')).toBe(true);
    expect(issues.some((i) => i.kind === 'touch-target')).toBe(true);
  });

  it('Phase 8: creates named version snapshots, backs up pre_restore, and generates React + Tailwind', () => {
    ctx = openDatabase(':memory:');
    const ws = ensureDefaultWorkspace(ctx.db);
    const f = createFile(ctx.db, { workspaceId: ws.id, folderId: null, type: 'design', title: 'Landing' });
    const snap = snapshotsRepo.createNamedSnapshotFromCurrent(ctx.db, f.id, 'v1 Initial');
    expect(snap.label).toBe('v1 Initial');
    snapshotsRepo.restoreSnapshot(ctx.db, f.id, snap.id);
    const list = snapshotsRepo.listSnapshots(ctx.db, f.id);
    expect(list.some((s) => s.snapshotKind === 'pre_restore')).toBe(true);
    expect(getFileYjsState(ctx.db, f.id)).not.toBeNull();

    const code = generateReactTailwindCode([mkText('t1', '#0F172A', null)], { t1: mkText('t1', '#0F172A', null) }, [], 'light', 'Hero Banner');
    expect(code).toContain('export function HeroBanner()');
    expect(code).toContain('Click me');
  });

  it('Phase 9: stores CMS linked collections and exports clean static HTML + redirects', () => {
    ctx = openDatabase(':memory:');
    const ws = ensureDefaultWorkspace(ctx.db);
    const f = createFile(ctx.db, { workspaceId: ws.id, folderId: null, type: 'design', title: 'Portfolio' });
    const authors = webRepo.createCmsCollection(ctx.db, { workspaceId: ws.id, fileId: f.id, name: 'Authors', slug: 'authors', fields: [{ name: 'name', type: 'text' }] });
    const posts = webRepo.createCmsCollection(ctx.db, { workspaceId: ws.id, fileId: f.id, name: 'Posts', slug: 'posts', fields: [{ name: 'title', type: 'text' }, { name: 'author', type: 'reference', refCollectionId: authors.id }] });
    const a1 = webRepo.createCmsItem(ctx.db, { collectionId: authors.id, slug: 'maya', data: { name: 'Maya' } });
    const p1 = webRepo.createCmsItem(ctx.db, { collectionId: posts.id, slug: 'hello', data: { title: 'Hello', author: a1.id } });
    expect(p1.data.author).toBe(a1.id);

    const out = buildStaticSiteFiles([mkText('t1', '#0F172A', null)], { t1: mkText('t1', '#0F172A', null) }, [], 'light', {
      siteTitle: 'My Portfolio',
      metaDescription: 'Free static export',
      enableScrollAnimations: true,
      breakpoints: [1440, 768, 390],
      redirects: [{ from: '/old', to: '/new', status: 301 }]
    });
    expect(out.html).toContain('<title>My Portfolio</title>');
    expect(out.html).toContain('IntersectionObserver');
    expect(out.redirectsFile).toBe('/old /new 301');
  });
});
