import Database from 'better-sqlite3';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.join(__dirname, 'data');
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

const DB_PATH = process.env.SQLITE_DB_PATH || path.join(DATA_DIR, 'subtie.db');
const USERS_JSON = path.join(DATA_DIR, 'users.json');
const PROJECTS_JSON = path.join(DATA_DIR, 'projects.json');
const SETTINGS_JSON = path.join(DATA_DIR, 'settings.json');

export const SESSION_COOKIE_NAME = 'subtie_session';
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');
db.pragma('busy_timeout = 5000');

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT UNIQUE COLLATE NOCASE,
    role TEXT NOT NULL DEFAULT 'Translator',
    data TEXT NOT NULL,
    updated_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS projects (
    id TEXT PRIMARY KEY,
    owner_id TEXT,
    auditor_id TEXT,
    folder_name TEXT,
    status TEXT,
    data TEXT NOT NULL,
    updated_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    expires_at INTEGER NOT NULL,
    created_at INTEGER NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE INDEX IF NOT EXISTS idx_projects_owner ON projects(owner_id);
  CREATE INDEX IF NOT EXISTS idx_projects_auditor ON projects(auditor_id);
  CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
  CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions(expires_at);
`);

function hashToken(rawToken) {
  return crypto.createHash('sha256').update(String(rawToken)).digest('hex');
}

// One-time idempotent migration from legacy JSON files if SQLite tables are empty
function migrateJsonIfEmpty() {
  const userCount = db.prepare('SELECT COUNT(*) as c FROM users').get().c;
  if (userCount === 0 && fs.existsSync(USERS_JSON)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(USERS_JSON, 'utf8'));
      if (parsed && typeof parsed === 'object' && Object.keys(parsed).length > 0) {
        writeUsers(parsed);
        console.log(`[SQLite] Migrated ${Object.keys(parsed).length} users from users.json`);
      }
    } catch (err) {
      console.warn('[SQLite] Failed to migrate users.json:', err.message);
    }
  }

  const projectCount = db.prepare('SELECT COUNT(*) as c FROM projects').get().c;
  if (projectCount === 0 && fs.existsSync(PROJECTS_JSON)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(PROJECTS_JSON, 'utf8'));
      if (parsed && typeof parsed === 'object' && Object.keys(parsed).length > 0) {
        writeProjects(parsed);
        console.log(`[SQLite] Migrated ${Object.keys(parsed).length} projects from projects.json`);
      }
    } catch (err) {
      console.warn('[SQLite] Failed to migrate projects.json:', err.message);
    }
  }

  const settingsRow = db.prepare('SELECT value FROM settings WHERE key = ?').get('app');
  if (!settingsRow && fs.existsSync(SETTINGS_JSON)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(SETTINGS_JSON, 'utf8'));
      if (parsed && typeof parsed === 'object') {
        writeSettings(parsed);
        console.log('[SQLite] Migrated settings from settings.json');
      }
    } catch (err) {
      console.warn('[SQLite] Failed to migrate settings.json:', err.message);
    }
  }
}

export function readUsers() {
  const rows = db.prepare('SELECT id, data FROM users').all();
  const result = {};
  for (const row of rows) {
    try {
      result[row.id] = JSON.parse(row.data);
    } catch (_) {}
  }
  return result;
}

const upsertUserStmt = db.prepare(`
  INSERT INTO users (id, email, role, data, updated_at)
  VALUES (@id, @email, @role, @data, @updated_at)
  ON CONFLICT(id) DO UPDATE SET
    email = excluded.email,
    role = excluded.role,
    data = excluded.data,
    updated_at = excluded.updated_at
`);

export const writeUsers = db.transaction((usersMap) => {
  const now = Date.now();
  const entries = Object.entries(usersMap || {});
  const keepIds = new Set(entries.map(([id]) => id));

  const existingIds = db.prepare('SELECT id FROM users').all().map(r => r.id);
  const deleteStmt = db.prepare('DELETE FROM users WHERE id = ?');
  for (const existingId of existingIds) {
    if (!keepIds.has(existingId)) deleteStmt.run(existingId);
  }

  for (const [id, user] of entries) {
    if (!user || typeof user !== 'object') continue;
    upsertUserStmt.run({
      id,
      email: (user.email || '').trim().toLowerCase() || null,
      role: user.role || 'Translator',
      data: JSON.stringify(user),
      updated_at: now
    });
  }
});

export function readProjects() {
  const rows = db.prepare('SELECT id, data FROM projects').all();
  const result = {};
  for (const row of rows) {
    try {
      result[row.id] = JSON.parse(row.data);
    } catch (_) {}
  }
  return result;
}

const upsertProjectStmt = db.prepare(`
  INSERT INTO projects (id, owner_id, auditor_id, folder_name, status, data, updated_at)
  VALUES (@id, @owner_id, @auditor_id, @folder_name, @status, @data, @updated_at)
  ON CONFLICT(id) DO UPDATE SET
    owner_id = excluded.owner_id,
    auditor_id = excluded.auditor_id,
    folder_name = excluded.folder_name,
    status = excluded.status,
    data = excluded.data,
    updated_at = excluded.updated_at
`);

export const writeProjects = db.transaction((projectsMap) => {
  const now = Date.now();
  const entries = Object.entries(projectsMap || {});
  const keepIds = new Set(entries.map(([id]) => id));

  const existingIds = db.prepare('SELECT id FROM projects').all().map(r => r.id);
  const deleteStmt = db.prepare('DELETE FROM projects WHERE id = ?');
  for (const existingId of existingIds) {
    if (!keepIds.has(existingId)) deleteStmt.run(existingId);
  }

  for (const [id, proj] of entries) {
    if (!proj || typeof proj !== 'object') continue;
    upsertProjectStmt.run({
      id,
      owner_id: proj.ownerId || null,
      auditor_id: proj.auditorId || null,
      folder_name: proj.projectName || 'Uncategorized',
      status: proj.status || null,
      data: JSON.stringify(proj),
      updated_at: now
    });
  }
});

export function readSettings() {
  const row = db.prepare('SELECT value FROM settings WHERE key = ?').get('app');
  if (!row) return null;
  try {
    return JSON.parse(row.value);
  } catch (_) {
    return null;
  }
}

export function writeSettings(data) {
  db.prepare(`
    INSERT INTO settings (key, value, updated_at)
    VALUES ('app', ?, ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
  `).run(JSON.stringify(data || {}), Date.now());
}

// ====================================================
// Server-Side Session Management (Opaque Tokens + SHA-256)
// ====================================================
export function createSession(userId) {
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashToken(rawToken);
  const now = Date.now();
  db.prepare('INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)')
    .run(tokenHash, userId, now + SESSION_TTL_MS, now);
  return rawToken;
}

export function getSessionUserId(rawToken) {
  if (!rawToken || typeof rawToken !== 'string') return null;
  const tokenHash = hashToken(rawToken);
  const row = db.prepare('SELECT user_id, expires_at FROM sessions WHERE token_hash = ?').get(tokenHash);
  if (!row) return null;
  if (Date.now() > row.expires_at) {
    db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash);
    return null;
  }
  return row.user_id;
}

export function deleteSession(rawToken) {
  if (!rawToken || typeof rawToken !== 'string') return;
  db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(hashToken(rawToken));
}

export function deleteUserSessions(userId) {
  if (!userId) return;
  db.prepare('DELETE FROM sessions WHERE user_id = ?').run(userId);
}

export function pruneExpiredSessions() {
  db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(Date.now());
}

export function parseCookie(req, name = SESSION_COOKIE_NAME) {
  const header = req.headers?.cookie;
  if (!header) return null;
  const parts = header.split(';');
  for (const part of parts) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    if (key === name) {
      return decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return null;
}

export function setSessionCookie(res, rawToken) {
  const isProd = process.env.NODE_ENV === 'production';
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(rawToken)}`,
    'HttpOnly',
    'SameSite=Lax',
    'Path=/',
    `Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}`
  ];
  if (isProd) parts.push('Secure');
  res.setHeader('Set-Cookie', parts.join('; '));
}

export function clearSessionCookie(res) {
  const isProd = process.env.NODE_ENV === 'production';
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    'HttpOnly',
    'SameSite=Lax',
    'Path=/',
    'Max-Age=0'
  ];
  if (isProd) parts.push('Secure');
  res.setHeader('Set-Cookie', parts.join('; '));
}

migrateJsonIfEmpty();
setInterval(pruneExpiredSessions, 60 * 60 * 1000).unref();

export default db;
