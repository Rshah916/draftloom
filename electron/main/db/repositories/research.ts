import crypto from 'node:crypto';
import type { SqliteDatabase } from '../connection';
import type {
  BoardCommentRecord,
  CaseStudyRecord,
  InsightScreenLinkRecord,
  InterviewRecord,
  ResearchInsightRecord,
  WorkspaceFrameOption
} from '../../../../src/types/research';

export function listInterviews(db: SqliteDatabase, workspaceId: string): InterviewRecord[] {
  const rows = db
    .prepare('SELECT * FROM interviews WHERE workspace_id = ? ORDER BY updated_at DESC')
    .all(workspaceId) as unknown as Array<Record<string, unknown>>;
  return rows.map((r) => ({
    id: String(r.id),
    workspaceId: String(r.workspace_id),
    folderId: r.folder_id ? String(r.folder_id) : null,
    fileId: r.file_id ? String(r.file_id) : null,
    participantAlias: String(r.participant_alias),
    conductedAt: r.conducted_at ? String(r.conducted_at) : null,
    summary: String(r.summary ?? ''),
    notesMarkdown: String(r.notes_markdown ?? ''),
    tags: JSON.parse(String(r.tags_json ?? '[]')) as string[],
    isAiAssumption: Number(r.is_ai_assumption) === 1,
    verifiedAt: r.verified_at ? String(r.verified_at) : null,
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at)
  }));
}

export function createInterview(
  db: SqliteDatabase,
  input: {
    workspaceId: string;
    fileId?: string | null;
    participantAlias: string;
    summary?: string;
    notesMarkdown?: string;
    tags?: string[];
  }
): InterviewRecord {
  const id = `intv_${crypto.randomUUID()}`;
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO interviews
     (id, workspace_id, folder_id, file_id, participant_alias, conducted_at, summary, notes_markdown, tags_json, is_ai_assumption, verified_at, created_at, updated_at)
     VALUES (?, ?, NULL, ?, ?, ?, ?, ?, ?, 0, NULL, ?, ?)`
  ).run(
    id,
    input.workspaceId,
    input.fileId ?? null,
    input.participantAlias.trim(),
    now,
    input.summary?.trim() ?? '',
    input.notesMarkdown ?? '',
    JSON.stringify(input.tags ?? []),
    now,
    now
  );
  return listInterviews(db, input.workspaceId).find((x) => x.id === id)!;
}

export function deleteInterview(db: SqliteDatabase, id: string): void {
  db.prepare('DELETE FROM interviews WHERE id = ?').run(id);
}

export function listInsights(db: SqliteDatabase, workspaceId: string): ResearchInsightRecord[] {
  const rows = db
    .prepare('SELECT * FROM research_insights WHERE workspace_id = ? ORDER BY updated_at DESC')
    .all(workspaceId) as unknown as Array<Record<string, unknown>>;
  return rows.map((r) => ({
    id: String(r.id),
    workspaceId: String(r.workspace_id),
    folderId: r.folder_id ? String(r.folder_id) : null,
    fileId: r.file_id ? String(r.file_id) : null,
    boardNodeId: r.board_node_id ? String(r.board_node_id) : null,
    title: String(r.title),
    body: String(r.body ?? ''),
    theme: r.theme ? String(r.theme) : null,
    severity: String(r.severity ?? 'medium') as ResearchInsightRecord['severity'],
    evidenceInterviewIds: JSON.parse(String(r.evidence_interview_ids_json ?? '[]')) as string[],
    isAiAssumption: Number(r.is_ai_assumption) === 1,
    verifiedAt: r.verified_at ? String(r.verified_at) : null,
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at)
  }));
}

export function createInsight(
  db: SqliteDatabase,
  input: {
    workspaceId: string;
    fileId?: string | null;
    boardNodeId?: string | null;
    title: string;
    body?: string;
    theme?: string | null;
    severity?: ResearchInsightRecord['severity'];
    isAiAssumption?: boolean;
  }
): ResearchInsightRecord {
  const id = `ins_${crypto.randomUUID()}`;
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO research_insights
     (id, workspace_id, folder_id, file_id, board_node_id, title, body, theme, severity, evidence_interview_ids_json, is_ai_assumption, verified_at, created_at, updated_at)
     VALUES (?, ?, NULL, ?, ?, ?, ?, ?, ?, '[]', ?, NULL, ?, ?)`
  ).run(
    id,
    input.workspaceId,
    input.fileId ?? null,
    input.boardNodeId ?? null,
    input.title.trim(),
    input.body?.trim() ?? '',
    input.theme ?? null,
    input.severity ?? 'medium',
    input.isAiAssumption ? 1 : 0,
    now,
    now
  );
  return listInsights(db, input.workspaceId).find((x) => x.id === id)!;
}

export function verifyInsight(db: SqliteDatabase, id: string): void {
  const now = new Date().toISOString();
  db.prepare('UPDATE research_insights SET is_ai_assumption = 0, verified_at = ?, updated_at = ? WHERE id = ?').run(
    now,
    now,
    id
  );
}

export function deleteInsight(db: SqliteDatabase, id: string): void {
  db.prepare('DELETE FROM research_insights WHERE id = ?').run(id);
}

export function listWorkspaceFrames(db: SqliteDatabase, workspaceId: string): WorkspaceFrameOption[] {
  const rows = db
    .prepare(
      `SELECT fi.id AS frame_id, fi.name AS frame_name, fi.page_id, fi.width, fi.height, f.id AS file_id, f.title AS file_title
       FROM frames_index fi
       JOIN files f ON f.id = fi.file_id AND f.is_trashed = 0
       WHERE f.workspace_id = ?
       ORDER BY f.updated_at DESC, fi.name ASC`
    )
    .all(workspaceId) as unknown as Array<Record<string, unknown>>;
  return rows.map((r) => ({
    fileId: String(r.file_id),
    fileTitle: String(r.file_title),
    pageId: String(r.page_id),
    frameId: String(r.frame_id),
    frameName: String(r.frame_name),
    width: Number(r.width),
    height: Number(r.height)
  }));
}

export function listInsightLinks(db: SqliteDatabase, workspaceId: string): InsightScreenLinkRecord[] {
  const rows = db
    .prepare(
      `SELECT l.id, l.insight_id, l.file_id, l.page_id, l.frame_id, l.note, l.created_at,
              f.title AS file_title, COALESCE(fi.name, 'Screen') AS frame_name
       FROM insight_screen_links l
       JOIN research_insights i ON i.id = l.insight_id AND i.workspace_id = ?
       JOIN files f ON f.id = l.file_id
       LEFT JOIN frames_index fi ON fi.id = l.frame_id
       ORDER BY l.created_at DESC`
    )
    .all(workspaceId) as unknown as Array<Record<string, unknown>>;
  return rows.map((r) => ({
    id: String(r.id),
    insightId: String(r.insight_id),
    fileId: String(r.file_id),
    fileTitle: String(r.file_title),
    pageId: String(r.page_id),
    frameId: String(r.frame_id),
    frameName: String(r.frame_name),
    note: String(r.note ?? ''),
    createdAt: String(r.created_at)
  }));
}

export function linkInsightToFrame(
  db: SqliteDatabase,
  input: { insightId: string; fileId: string; pageId: string; frameId: string; note?: string }
): void {
  const id = `isl_${crypto.randomUUID()}`;
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO insight_screen_links (id, insight_id, file_id, page_id, frame_id, node_id, note, created_at)
     VALUES (?, ?, ?, ?, ?, NULL, ?, ?)`
  ).run(id, input.insightId, input.fileId, input.pageId, input.frameId, input.note ?? '', now);
}

export function unlinkInsightScreen(db: SqliteDatabase, linkId: string): void {
  db.prepare('DELETE FROM insight_screen_links WHERE id = ?').run(linkId);
}

export function listComments(db: SqliteDatabase, fileId: string): BoardCommentRecord[] {
  const rows = db
    .prepare('SELECT * FROM board_comments WHERE file_id = ? ORDER BY created_at ASC')
    .all(fileId) as unknown as Array<Record<string, unknown>>;
  return rows.map((r) => ({
    id: String(r.id),
    fileId: String(r.file_id),
    parentCommentId: r.parent_comment_id ? String(r.parent_comment_id) : null,
    targetNodeId: r.target_node_id ? String(r.target_node_id) : null,
    x: r.x !== null && r.x !== undefined ? Number(r.x) : null,
    y: r.y !== null && r.y !== undefined ? Number(r.y) : null,
    authorName: String(r.author_name),
    body: String(r.body),
    resolved: Number(r.resolved) === 1,
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at)
  }));
}

export function addComment(
  db: SqliteDatabase,
  input: { fileId: string; body: string; authorName?: string; parentCommentId?: string | null; targetNodeId?: string | null }
): BoardCommentRecord {
  const id = `cmt_${crypto.randomUUID()}`;
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO board_comments (id, file_id, parent_comment_id, target_node_id, x, y, author_name, body, resolved, created_at, updated_at)
     VALUES (?, ?, ?, ?, NULL, NULL, ?, ?, 0, ?, ?)`
  ).run(id, input.fileId, input.parentCommentId ?? null, input.targetNodeId ?? null, input.authorName?.trim() || 'Designer', input.body.trim(), now, now);
  return listComments(db, input.fileId).find((c) => c.id === id)!;
}

export function toggleCommentResolved(db: SqliteDatabase, id: string, resolved: boolean): void {
  db.prepare('UPDATE board_comments SET resolved = ?, updated_at = ? WHERE id = ?').run(
    resolved ? 1 : 0,
    new Date().toISOString(),
    id
  );
}

export function getVoteCounts(db: SqliteDatabase, fileId: string): Record<string, number> {
  const rows = db
    .prepare('SELECT target_node_id, COUNT(*) AS cnt FROM board_votes WHERE file_id = ? GROUP BY target_node_id')
    .all(fileId) as unknown as Array<{ target_node_id: string; cnt: number }>;
  const out: Record<string, number> = {};
  for (const r of rows) out[r.target_node_id] = Number(r.cnt);
  return out;
}

export function addVote(db: SqliteDatabase, fileId: string, nodeId: string): Record<string, number> {
  const id = `vt_${crypto.randomUUID()}`;
  db.prepare(
    'INSERT INTO board_votes (id, file_id, session_id, target_node_id, voter_id, voter_name, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
  ).run(id, fileId, 'default', nodeId, 'local', 'You', new Date().toISOString());
  return getVoteCounts(db, fileId);
}

export function clearVotes(db: SqliteDatabase, fileId: string): Record<string, number> {
  db.prepare('DELETE FROM board_votes WHERE file_id = ?').run(fileId);
  return {};
}

export function listCaseStudies(db: SqliteDatabase, workspaceId: string): CaseStudyRecord[] {
  const rows = db
    .prepare('SELECT * FROM case_studies WHERE workspace_id = ? ORDER BY updated_at DESC')
    .all(workspaceId) as unknown as Array<Record<string, unknown>>;
  return rows.map((r) => ({
    id: String(r.id),
    workspaceId: String(r.workspace_id),
    title: String(r.title),
    subtitle: String(r.subtitle ?? ''),
    sections: JSON.parse(String(r.sections_json ?? '{}')),
    themePreset: String(r.theme_preset ?? 'editorial-light') as CaseStudyRecord['themePreset'],
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at)
  }));
}

export function saveCaseStudy(
  db: SqliteDatabase,
  input: {
    id?: string;
    workspaceId: string;
    title: string;
    subtitle: string;
    sections: CaseStudyRecord['sections'];
    themePreset: CaseStudyRecord['themePreset'];
  }
): CaseStudyRecord {
  const now = new Date().toISOString();
  const id = input.id ?? `cs_${crypto.randomUUID()}`;
  db.prepare(
    `INSERT INTO case_studies (id, workspace_id, folder_id, title, subtitle, sections_json, theme_preset, created_at, updated_at)
     VALUES (?, ?, NULL, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET title=excluded.title, subtitle=excluded.subtitle, sections_json=excluded.sections_json, theme_preset=excluded.theme_preset, updated_at=excluded.updated_at`
  ).run(id, input.workspaceId, input.title, input.subtitle, JSON.stringify(input.sections), input.themePreset, now, now);
  return listCaseStudies(db, input.workspaceId).find((x) => x.id === id)!;
}
