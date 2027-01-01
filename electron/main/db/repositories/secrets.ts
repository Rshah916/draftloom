import { safeStorage } from 'electron';
import type { SqliteDatabase } from '../connection';
import type { SecretStatus } from '../../../../src/types/domain';

export type SecretKey = 'gemini_api_key';

export function isEncryptionAvailable(): boolean {
  try {
    return safeStorage.isEncryptionAvailable();
  } catch {
    return false;
  }
}

export function getSecretStatus(db: SqliteDatabase, key: SecretKey): SecretStatus {
  const row = db
    .prepare('SELECT updated_at FROM secure_secrets WHERE key = ?')
    .get(key) as { updated_at: string } | undefined;
  return {
    key,
    configured: Boolean(row),
    encryptionAvailable: isEncryptionAvailable(),
    updatedAt: row?.updated_at ?? null
  };
}

export function setSecret(db: SqliteDatabase, key: SecretKey, plaintext: string): SecretStatus {
  const trimmed = plaintext.trim();
  if (!trimmed) {
    throw new Error('API key cannot be empty');
  }
  if (!isEncryptionAvailable()) {
    throw new Error(
      'OS secure storage (Electron safeStorage) is unavailable on this system. Key was not saved.'
    );
  }
  const encrypted = safeStorage.encryptString(trimmed);
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO secure_secrets (key, encrypted_blob, updated_at)
     VALUES (?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET encrypted_blob = excluded.encrypted_blob, updated_at = excluded.updated_at`
  ).run(key, encrypted, now);

  return getSecretStatus(db, key);
}

/**
 * Only called inside the Electron main process (e.g., Phase 6 Gemini requests).
 * Never exposed directly via IPC.
 */
export function getSecretPlaintextForMainOnly(db: SqliteDatabase, key: SecretKey): string | null {
  if (!isEncryptionAvailable()) return null;
  const row = db
    .prepare('SELECT encrypted_blob FROM secure_secrets WHERE key = ?')
    .get(key) as { encrypted_blob: Buffer } | undefined;
  if (!row) return null;
  try {
    return safeStorage.decryptString(row.encrypted_blob);
  } catch {
    return null;
  }
}

export function clearSecret(db: SqliteDatabase, key: SecretKey): SecretStatus {
  db.prepare('DELETE FROM secure_secrets WHERE key = ?').run(key);
  return getSecretStatus(db, key);
}
