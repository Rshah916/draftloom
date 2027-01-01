PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS schema_migrations (
  version INTEGER PRIMARY KEY,
  applied_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS app_settings (
  key TEXT PRIMARY KEY,
  value_json TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS secure_secrets (
  key TEXT PRIMARY KEY,
  encrypted_blob BLOB NOT NULL,
  updated_at TEXT NOT NULL
);

-- Level 1: Workspace (Team)
CREATE TABLE IF NOT EXISTS workspaces (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  icon_color TEXT NOT NULL DEFAULT '#2563EB',
  is_personal INTEGER NOT NULL DEFAULT 1,
  cloud_team_id TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

-- Level 2: Folders (nested up to 10 levels, color-coded)
CREATE TABLE IF NOT EXISTS folders (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  parent_id TEXT REFERENCES folders(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  color TEXT NOT NULL DEFAULT '#64748B',
  depth INTEGER NOT NULL DEFAULT 1 CHECK (depth BETWEEN 1 AND 10),
  is_project_root INTEGER NOT NULL DEFAULT 0,
  system_role TEXT CHECK (system_role IN ('research','wireframes','ui_design','components','assets','prototype','handoff')),
  description TEXT NOT NULL DEFAULT '',
  is_starred INTEGER NOT NULL DEFAULT 0,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_trashed INTEGER NOT NULL DEFAULT 0,
  trashed_at TEXT,
  trashed_with_parent_id TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_folders_workspace_parent ON folders(workspace_id, parent_id, is_trashed);
CREATE INDEX IF NOT EXISTS idx_folders_starred ON folders(workspace_id, is_starred, is_trashed);

-- Level 3: Files (folder_id IS NULL => Drafts)
CREATE TABLE IF NOT EXISTS files (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  folder_id TEXT REFERENCES folders(id) ON DELETE SET NULL,
  type TEXT NOT NULL CHECK (type IN ('design','whiteboard','prototype')),
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  thumbnail_path TEXT,
  yjs_state BLOB,
  yjs_clock INTEGER NOT NULL DEFAULT 0,
  active_page_id TEXT,
  is_starred INTEGER NOT NULL DEFAULT 0,
  is_trashed INTEGER NOT NULL DEFAULT 0,
  trashed_at TEXT,
  trashed_with_parent_id TEXT,
  last_opened_at TEXT,
  remixed_from_item_id TEXT,
  remixed_from_author TEXT,
  cloud_file_id TEXT,
  cloud_sync_status TEXT NOT NULL DEFAULT 'local' CHECK (cloud_sync_status IN ('local','synced','dirty','conflict')),
  cloud_synced_at TEXT,
  schema_version INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_files_workspace_folder ON files(workspace_id, folder_id, is_trashed);
CREATE INDEX IF NOT EXISTS idx_files_recents ON files(workspace_id, is_trashed, last_opened_at DESC);
CREATE INDEX IF NOT EXISTS idx_files_starred ON files(workspace_id, is_starred, is_trashed);

-- Persisted Open File Tabs
CREATE TABLE IF NOT EXISTS open_file_tabs (
  file_id TEXT PRIMARY KEY REFERENCES files(id) ON DELETE CASCADE,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  tab_order INTEGER NOT NULL,
  is_active INTEGER NOT NULL DEFAULT 0,
  opened_at TEXT NOT NULL
);

-- Level 4: Pages (inside a File)
CREATE TABLE IF NOT EXISTS pages (
  id TEXT PRIMARY KEY,
  file_id TEXT NOT NULL REFERENCES files(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  background_color TEXT NOT NULL DEFAULT '#F5F5F7',
  token_mode_id TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

-- Level 5: Sections (indexed projection inside a Page)
CREATE TABLE IF NOT EXISTS sections_index (
  id TEXT PRIMARY KEY,
  file_id TEXT NOT NULL REFERENCES files(id) ON DELETE CASCADE,
  page_id TEXT NOT NULL REFERENCES pages(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  color TEXT NOT NULL DEFAULT '#64748B',
  x REAL NOT NULL,
  y REAL NOT NULL,
  width REAL NOT NULL,
  height REAL NOT NULL,
  is_ready_for_dev INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL
);

-- Level 6: Frames (indexed projection inside a Page or Section)
CREATE TABLE IF NOT EXISTS frames_index (
  id TEXT PRIMARY KEY,
  file_id TEXT NOT NULL REFERENCES files(id) ON DELETE CASCADE,
  page_id TEXT NOT NULL REFERENCES pages(id) ON DELETE CASCADE,
  section_id TEXT REFERENCES sections_index(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  x REAL NOT NULL,
  y REAL NOT NULL,
  width REAL NOT NULL,
  height REAL NOT NULL,
  is_ready_for_dev INTEGER NOT NULL DEFAULT 0,
  thumbnail_path TEXT,
  updated_at TEXT NOT NULL
);

-- Assets (images, sanitized SVGs, AI references, exports)
CREATE TABLE IF NOT EXISTS assets (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  folder_id TEXT REFERENCES folders(id) ON DELETE SET NULL,
  file_id TEXT REFERENCES files(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  file_path TEXT NOT NULL,
  sha256 TEXT NOT NULL,
  width INTEGER,
  height INTEGER,
  size_bytes INTEGER NOT NULL,
  source TEXT NOT NULL CHECK (source IN ('upload','svg','ai_reference','export')),
  created_at TEXT NOT NULL
);

-- Shared Design Tokens (Phase 2 & 5)
CREATE TABLE IF NOT EXISTS token_sets (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  folder_id TEXT REFERENCES folders(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  source_library TEXT,
  style_preset TEXT,
  format_version TEXT NOT NULL DEFAULT '1.0',
  modes_json TEXT NOT NULL,
  tokens_json TEXT NOT NULL,
  is_active INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

-- Design System Credits & License Notices (Phase 5)
CREATE TABLE IF NOT EXISTS design_system_credits (
  id TEXT PRIMARY KEY,
  repo_slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  version_or_commit TEXT NOT NULL,
  license_spdx TEXT NOT NULL,
  license_url TEXT NOT NULL,
  notice_text TEXT NOT NULL,
  attribution_required INTEGER NOT NULL DEFAULT 1,
  imported_at TEXT NOT NULL
);

-- Prototype Flows (Phase 3)
CREATE TABLE IF NOT EXISTS prototype_flows (
  id TEXT PRIMARY KEY,
  file_id TEXT NOT NULL REFERENCES files(id) ON DELETE CASCADE,
  page_id TEXT NOT NULL REFERENCES pages(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  start_frame_id TEXT NOT NULL,
  device_preset TEXT NOT NULL DEFAULT 'phone-generic',
  variables_json TEXT NOT NULL DEFAULT '[]',
  updated_at TEXT NOT NULL
);

-- Research Interviews & Insights (Phase 4)
CREATE TABLE IF NOT EXISTS interviews (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  folder_id TEXT REFERENCES folders(id) ON DELETE SET NULL,
  file_id TEXT REFERENCES files(id) ON DELETE SET NULL,
  participant_alias TEXT NOT NULL,
  conducted_at TEXT,
  summary TEXT NOT NULL DEFAULT '',
  notes_markdown TEXT NOT NULL DEFAULT '',
  tags_json TEXT NOT NULL DEFAULT '[]',
  is_ai_assumption INTEGER NOT NULL DEFAULT 0,
  verified_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS research_insights (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  folder_id TEXT REFERENCES folders(id) ON DELETE SET NULL,
  file_id TEXT REFERENCES files(id) ON DELETE SET NULL,
  board_node_id TEXT,
  title TEXT NOT NULL,
  body TEXT NOT NULL DEFAULT '',
  theme TEXT,
  severity TEXT NOT NULL DEFAULT 'medium' CHECK (severity IN ('low','medium','high','critical')),
  evidence_interview_ids_json TEXT NOT NULL DEFAULT '[]',
  is_ai_assumption INTEGER NOT NULL DEFAULT 0,
  verified_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS insight_screen_links (
  id TEXT PRIMARY KEY,
  insight_id TEXT NOT NULL REFERENCES research_insights(id) ON DELETE CASCADE,
  file_id TEXT NOT NULL REFERENCES files(id) ON DELETE CASCADE,
  page_id TEXT NOT NULL REFERENCES pages(id) ON DELETE CASCADE,
  frame_id TEXT NOT NULL,
  node_id TEXT,
  note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);

-- Whiteboard Comments & Voting (Phase 4)
CREATE TABLE IF NOT EXISTS board_comments (
  id TEXT PRIMARY KEY,
  file_id TEXT NOT NULL REFERENCES files(id) ON DELETE CASCADE,
  parent_comment_id TEXT REFERENCES board_comments(id) ON DELETE CASCADE,
  target_node_id TEXT,
  x REAL,
  y REAL,
  author_name TEXT NOT NULL,
  body TEXT NOT NULL,
  resolved INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS board_votes (
  id TEXT PRIMARY KEY,
  file_id TEXT NOT NULL REFERENCES files(id) ON DELETE CASCADE,
  session_id TEXT NOT NULL,
  target_node_id TEXT NOT NULL,
  voter_id TEXT NOT NULL,
  voter_name TEXT NOT NULL,
  created_at TEXT NOT NULL
);

-- Case Study Builder (Phase 4)
CREATE TABLE IF NOT EXISTS case_studies (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  folder_id TEXT REFERENCES folders(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  subtitle TEXT NOT NULL DEFAULT '',
  sections_json TEXT NOT NULL,
  theme_preset TEXT NOT NULL DEFAULT 'editorial-light',
  last_exported_pdf_path TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

-- AI Generation Log (Phase 6; never stores API keys)
CREATE TABLE IF NOT EXISTS ai_generations (
  id TEXT PRIMARY KEY,
  workspace_id TEXT REFERENCES workspaces(id) ON DELETE SET NULL,
  file_id TEXT REFERENCES files(id) ON DELETE SET NULL,
  feature_type TEXT NOT NULL,
  model TEXT NOT NULL,
  prompt_summary TEXT NOT NULL,
  reference_asset_id TEXT REFERENCES assets(id) ON DELETE SET NULL,
  raw_json_valid INTEGER NOT NULL DEFAULT 1,
  applied_node_ids_json TEXT NOT NULL DEFAULT '[]',
  is_assumption_flagged INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

-- Version History & Crash Recovery (Phase 1 tables; full history UI in Phase 8)
CREATE TABLE IF NOT EXISTS version_snapshots (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  file_id TEXT NOT NULL REFERENCES files(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  snapshot_kind TEXT NOT NULL CHECK (snapshot_kind IN ('auto','manual','pre_ai','pre_restore')),
  yjs_state BLOB NOT NULL,
  byte_size INTEGER NOT NULL,
  created_by TEXT NOT NULL DEFAULT 'local',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS recovery_sessions (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  file_id TEXT REFERENCES files(id) ON DELETE CASCADE,
  started_at TEXT NOT NULL,
  last_heartbeat_at TEXT NOT NULL,
  clean_exit INTEGER NOT NULL DEFAULT 0,
  recovery_yjs_blob BLOB
);

-- Offline Instant Full-Text Search
CREATE VIRTUAL TABLE IF NOT EXISTS search_fts USING fts5 (
  entity_type,
  entity_id,
  workspace_id,
  title,
  body
);
