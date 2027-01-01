import fs from 'node:fs';
import path from 'node:path';

let logFilePath: string | null = null;

export function initLogger(userDataPath: string): void {
  const dir = path.join(userDataPath, 'logs');
  fs.mkdirSync(dir, { recursive: true });
  logFilePath = path.join(dir, 'draftloom.log');
}

export function logInfo(message: string, meta?: unknown): void {
  write('INFO', message, meta);
}

export function logError(message: string, err?: unknown): void {
  const details = err instanceof Error ? `${err.name}: ${err.message}\n${err.stack ?? ''}` : err;
  write('ERROR', message, details);
}

function write(level: 'INFO' | 'ERROR', message: string, meta?: unknown): void {
  const line = `[${new Date().toISOString()}] [${level}] ${message}${
    meta !== undefined ? ` | ${safeStringify(meta)}` : ''
  }\n`;
  if (level === 'ERROR') console.error(line.trim());
  else console.log(line.trim());
  if (!logFilePath) return;
  try {
    fs.appendFileSync(logFilePath, line, 'utf8');
  } catch {
    // Never crash on logging failures
  }
}

function safeStringify(value: unknown): string {
  try {
    return typeof value === 'string' ? value : JSON.stringify(value);
  } catch {
    return '[unserializable]';
  }
}
