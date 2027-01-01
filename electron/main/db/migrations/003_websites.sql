-- Phase 9: Websites (Framer-style static builder — 100% free & offline static export)
-- Non-destructive additive tables (no existing files/folders altered).

CREATE TABLE IF NOT EXISTS site_configs (
  file_id TEXT PRIMARY KEY REFERENCES files(id) ON DELETE CASCADE,
  site_title TEXT NOT NULL DEFAULT 'My Site',
  meta_description TEXT NOT NULL DEFAULT '',
  og_image_url TEXT NOT NULL DEFAULT '',
  base_path TEXT NOT NULL DEFAULT '/',
  enable_scroll_animations INTEGER NOT NULL DEFAULT 1,
  breakpoints_json TEXT NOT NULL DEFAULT '[1440, 768, 390]',
  redirects_json TEXT NOT NULL DEFAULT '[]',
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS cms_collections (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  file_id TEXT NOT NULL REFERENCES files(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  slug TEXT NOT NULL,
  fields_json TEXT NOT NULL DEFAULT '[]', -- supports linked collection references: {name, type: 'text'|'number'|'image'|'rich'|'reference', refCollectionId?}
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS cms_items (
  id TEXT PRIMARY KEY,
  collection_id TEXT NOT NULL REFERENCES cms_collections(id) ON DELETE CASCADE,
  slug TEXT NOT NULL,
  data_json TEXT NOT NULL DEFAULT '{}',
  is_published INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_cms_collections_file ON cms_collections(file_id);
CREATE INDEX IF NOT EXISTS idx_cms_items_collection ON cms_items(collection_id);
