import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync, type StatementSync } from 'node:sqlite';
import migration001 from './migrations/001_init.sql?raw';
import migration002 from './migrations/002_libraries.sql?raw';
import migration003 from './migrations/003_websites.sql?raw';

export interface RunResult {
  changes: number | bigint;
  lastInsertRowid: number | bigint;
}

export class SqliteDatabase {
  private readonly raw: DatabaseSync;
  private txDepth = 0;

  constructor(dbPath: string) {
    this.raw = new DatabaseSync(dbPath, { timeout: 5000 });
  }

  exec(sql: string): void {
    this.raw.exec(sql);
  }

  pragma(statement: string): unknown {
    return this.raw.exec(`PRAGMA ${statement};`);
  }

  prepare(sql: string): StatementSync {
    return this.raw.prepare(sql);
  }

  /**
   * Matches better-sqlite3's db.transaction(fn) API with nested SAVEPOINT support.
   */
  transaction<T extends unknown[], R>(fn: (...args: T) => R): (...args: T) => R {
    return (...args: T): R => {
      const level = this.txDepth;
      const savepoint = `dl_sp_${level}`;
      if (level === 0) {
        this.raw.exec('BEGIN IMMEDIATE');
      } else {
        this.raw.exec(`SAVEPOINT ${savepoint}`);
      }
      this.txDepth++;
      try {
        const result = fn(...args);
        this.txDepth--;
        if (level === 0) {
          this.raw.exec('COMMIT');
        } else {
          this.raw.exec(`RELEASE SAVEPOINT ${savepoint}`);
        }
        return result;
      } catch (err) {
        this.txDepth--;
        if (level === 0) {
          this.raw.exec('ROLLBACK');
        } else {
          this.raw.exec(`ROLLBACK TO SAVEPOINT ${savepoint}`);
          this.raw.exec(`RELEASE SAVEPOINT ${savepoint}`);
        }
        throw err;
      }
    };
  }

  close(): void {
    this.raw.close();
  }
}

export interface DatabaseContext {
  db: SqliteDatabase;
  dbPath: string;
}

export function openDatabase(dbPath: string): DatabaseContext {
  if (dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }
  const db = new SqliteDatabase(dbPath);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec('PRAGMA busy_timeout = 5000;');

  runMigrations(db);
  return { db, dbPath };
}

function runMigrations(db: SqliteDatabase): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY,
      applied_at TEXT NOT NULL
    );
  `);

  const applied = new Set<number>(
    (db.prepare('SELECT version FROM schema_migrations').all() as Array<{ version: number }>).map(
      (r) => r.version
    )
  );

  const migrations: Array<{ version: number; sql: string }> = [
    { version: 1, sql: migration001 },
    { version: 2, sql: migration002 },
    { version: 3, sql: migration003 }
  ];

  for (const m of migrations) {
    if (applied.has(m.version)) continue;
    const tx = db.transaction(() => {
      db.exec(m.sql);
      db.prepare('INSERT INTO schema_migrations (version, applied_at) VALUES (?, ?)').run(
        m.version,
        new Date().toISOString()
      );
    });
    tx();
  }
}

export function closeDatabase(ctx: DatabaseContext | null): void {
  if (!ctx) return;
  try {
    ctx.db.exec('PRAGMA wal_checkpoint(TRUNCATE);');
  } catch {
    // Ignore checkpoint errors during shutdown
  }
  ctx.db.close();
}
