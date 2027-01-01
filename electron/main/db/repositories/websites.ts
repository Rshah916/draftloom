import crypto from 'node:crypto';
import type { SqliteDatabase } from '../connection';

export interface SiteConfig {
  fileId: string;
  siteTitle: string;
  metaDescription: string;
  ogImageUrl: string;
  basePath: string;
  enableScrollAnimations: boolean;
  breakpoints: number[];
  redirects: Array<{ from: string; to: string; status: 301 | 302 }>;
}

export interface CmsFieldDef {
  name: string;
  type: 'text' | 'number' | 'rich' | 'image' | 'reference';
  refCollectionId?: string;
}

export interface CmsCollection {
  id: string;
  workspaceId: string;
  fileId: string;
  name: string;
  slug: string;
  fields: CmsFieldDef[];
}

export interface CmsItem {
  id: string;
  collectionId: string;
  slug: string;
  data: Record<string, string | number | boolean>;
  isPublished: boolean;
}

export function getSiteConfig(db: SqliteDatabase, fileId: string): SiteConfig {
  const row = db.prepare('SELECT * FROM site_configs WHERE file_id = ?').get(fileId) as
    | Record<string, unknown>
    | undefined;
  if (!row) {
    return {
      fileId,
      siteTitle: 'Draftloom Site',
      metaDescription: '',
      ogImageUrl: '',
      basePath: '/',
      enableScrollAnimations: true,
      breakpoints: [1440, 768, 390],
      redirects: []
    };
  }
  return {
    fileId: String(row.file_id),
    siteTitle: String(row.site_title),
    metaDescription: String(row.meta_description ?? ''),
    ogImageUrl: String(row.og_image_url ?? ''),
    basePath: String(row.base_path ?? '/'),
    enableScrollAnimations: Number(row.enable_scroll_animations) === 1,
    breakpoints: JSON.parse(String(row.breakpoints_json ?? '[1440,768,390]')) as number[],
    redirects: JSON.parse(String(row.redirects_json ?? '[]')) as SiteConfig['redirects']
  };
}

export function saveSiteConfig(db: SqliteDatabase, cfg: SiteConfig): SiteConfig {
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO site_configs (file_id, site_title, meta_description, og_image_url, base_path, enable_scroll_animations, breakpoints_json, redirects_json, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(file_id) DO UPDATE SET
       site_title=excluded.site_title,
       meta_description=excluded.meta_description,
       og_image_url=excluded.og_image_url,
       base_path=excluded.base_path,
       enable_scroll_animations=excluded.enable_scroll_animations,
       breakpoints_json=excluded.breakpoints_json,
       redirects_json=excluded.redirects_json,
       updated_at=excluded.updated_at`
  ).run(
    cfg.fileId,
    cfg.siteTitle,
    cfg.metaDescription,
    cfg.ogImageUrl,
    cfg.basePath,
    cfg.enableScrollAnimations ? 1 : 0,
    JSON.stringify(cfg.breakpoints),
    JSON.stringify(cfg.redirects),
    now
  );
  return getSiteConfig(db, cfg.fileId);
}

export function listCmsCollections(db: SqliteDatabase, fileId: string): CmsCollection[] {
  const rows = db
    .prepare('SELECT * FROM cms_collections WHERE file_id = ? ORDER BY created_at ASC')
    .all(fileId) as unknown as Array<Record<string, unknown>>;
  return rows.map((r) => ({
    id: String(r.id),
    workspaceId: String(r.workspace_id),
    fileId: String(r.file_id),
    name: String(r.name),
    slug: String(r.slug),
    fields: JSON.parse(String(r.fields_json ?? '[]')) as CmsFieldDef[]
  }));
}

export function createCmsCollection(
  db: SqliteDatabase,
  input: { workspaceId: string; fileId: string; name: string; slug: string; fields: CmsFieldDef[] }
): CmsCollection {
  const id = `cms_${crypto.randomUUID()}`;
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO cms_collections (id, workspace_id, file_id, name, slug, fields_json, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(id, input.workspaceId, input.fileId, input.name.trim(), input.slug.trim(), JSON.stringify(input.fields), now, now);
  return listCmsCollections(db, input.fileId).find((c) => c.id === id)!;
}

export function listCmsItems(db: SqliteDatabase, collectionId: string): CmsItem[] {
  const rows = db
    .prepare('SELECT * FROM cms_items WHERE collection_id = ? ORDER BY created_at DESC')
    .all(collectionId) as unknown as Array<Record<string, unknown>>;
  return rows.map((r) => ({
    id: String(r.id),
    collectionId: String(r.collection_id),
    slug: String(r.slug),
    data: JSON.parse(String(r.data_json ?? '{}')) as CmsItem['data'],
    isPublished: Number(r.is_published) === 1
  }));
}

export function createCmsItem(
  db: SqliteDatabase,
  input: { collectionId: string; slug: string; data: CmsItem['data'] }
): CmsItem {
  const id = `ci_${crypto.randomUUID()}`;
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO cms_items (id, collection_id, slug, data_json, is_published, created_at, updated_at)
     VALUES (?, ?, ?, ?, 1, ?, ?)`
  ).run(id, input.collectionId, input.slug.trim(), JSON.stringify(input.data), now, now);
  return listCmsItems(db, input.collectionId).find((i) => i.id === id)!;
}
