#!/usr/bin/env node
/**
 * Draftloom Local MCP Server (100% Free, Offline, Read-Only Stdio JSON-RPC 2.0)
 *
 * Allows AI coding tools (Antigravity, Claude Desktop, Cursor, etc.) to read local
 * Draftloom workspaces, files, pages, frames, layers, and design tokens straight from SQLite.
 *
 * Usage:
 *   node mcp-server/draftloom-mcp.mjs --db "C:\Users\<YOU>\AppData\Roaming\draftloom\draftloom.db"
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';
import { DatabaseSync } from 'node:sqlite';
import * as Y from 'yjs';

function resolveDbPath() {
  const idx = process.argv.indexOf('--db');
  if (idx !== -1 && process.argv[idx + 1]) return process.argv[idx + 1];
  if (process.env.DRAFTLOOM_DB_PATH) return process.env.DRAFTLOOM_DB_PATH;
  const home = os.homedir();
  if (process.platform === 'win32') return path.join(process.env.APPDATA || path.join(home, 'AppData', 'Roaming'), 'draftloom', 'draftloom.db');
  if (process.platform === 'darwin') return path.join(home, 'Library', 'Application Support', 'draftloom', 'draftloom.db');
  return path.join(home, '.config', 'draftloom', 'draftloom.db');
}

const dbPath = resolveDbPath();
let db = null;
function getDb() {
  if (!db) {
    if (!fs.existsSync(dbPath)) {
      throw new Error(`Draftloom database not found at ${dbPath}. Pass --db <path-to-draftloom.db>.`);
    }
    db = new DatabaseSync(dbPath, { readOnly: true });
  }
  return db;
}

const TOOLS = [
  {
    name: 'list_workspaces',
    description: 'List local Draftloom workspaces',
    inputSchema: { type: 'object', properties: {} }
  },
  {
    name: 'list_files',
    description: 'List non-trashed Draftloom files (design, whiteboard, prototype)',
    inputSchema: {
      type: 'object',
      properties: { workspaceId: { type: 'string' } }
    }
  },
  {
    name: 'get_design_tokens',
    description: 'Read variable modes and design tokens from a Draftloom file',
    inputSchema: {
      type: 'object',
      properties: { fileId: { type: 'string' } },
      required: ['fileId']
    }
  },
  {
    name: 'get_file_layers',
    description: 'Read pages and layer JSON summary from a Draftloom design file',
    inputSchema: {
      type: 'object',
      properties: { fileId: { type: 'string' } },
      required: ['fileId']
    }
  }
];

function handleToolCall(name, args = {}) {
  const conn = getDb();
  if (name === 'list_workspaces') {
    return conn.prepare('SELECT id, name, description, updated_at FROM workspaces').all();
  }
  if (name === 'list_files') {
    return args.workspaceId
      ? conn.prepare('SELECT id, workspace_id, folder_id, type, title, updated_at FROM files WHERE is_trashed = 0 AND workspace_id = ?').all(args.workspaceId)
      : conn.prepare('SELECT id, workspace_id, folder_id, type, title, updated_at FROM files WHERE is_trashed = 0').all();
  }
  if (name === 'get_design_tokens' || name === 'get_file_layers') {
    const row = conn.prepare('SELECT id, title, yjs_state FROM files WHERE id = ?').get(args.fileId);
    if (!row) throw new Error('File not found');
    const doc = new Y.Doc();
    if (row.yjs_state) Y.applyUpdate(doc, new Uint8Array(row.yjs_state));
    if (name === 'get_design_tokens') {
      const meta = doc.getMap('meta');
      return {
        fileId: row.id,
        title: row.title,
        modes: JSON.parse(String(meta.get('variableModes') || '[]')),
        variables: JSON.parse(String(meta.get('variables') || '[]'))
      };
    }
    const pages = [];
    doc.getMap('pages').forEach((p, id) => {
      pages.push({ id, name: p instanceof Y.Map ? p.get('name') : p?.name });
    });
    const layers = [];
    doc.getMap('nodes').forEach((raw) => {
      if (typeof raw === 'string') {
        try { layers.push(JSON.parse(raw)); } catch { /* skip */ }
      }
    });
    return { fileId: row.id, title: row.title, pages, layers };
  }
  throw new Error(`Unknown tool: ${name}`);
}

const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
rl.on('line', (line) => {
  if (!line.trim()) return;
  let req;
  try {
    req = JSON.parse(line);
  } catch {
    return;
  }
  const reply = (result) => {
    process.stdout.write(`${JSON.stringify({ jsonrpc: '2.0', id: req.id, result })}\n`);
  };
  const replyErr = (code, message) => {
    process.stdout.write(`${JSON.stringify({ jsonrpc: '2.0', id: req.id, error: { code, message } })}\n`);
  };

  if (req.method === 'initialize') {
    return reply({
      protocolVersion: '2024-11-05',
      capabilities: { tools: {} },
      serverInfo: { name: 'draftloom-local-mcp', version: '1.0.0' }
    });
  }
  if (req.method === 'notifications/initialized') return;
  if (req.method === 'tools/list') return reply({ tools: TOOLS });
  if (req.method === 'tools/call') {
    try {
      const data = handleToolCall(req.params?.name, req.params?.arguments || {});
      return reply({ content: [{ type: 'text', text: JSON.stringify(data, null, 2) }] });
    } catch (err) {
      return replyErr(-32000, err instanceof Error ? err.message : String(err));
    }
  }
  replyErr(-32601, `Method not found: ${req.method}`);
});
