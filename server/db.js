import initSqlJs from 'sql.js';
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

const SQL = await initSqlJs();
let db;

if (fs.existsSync(DB_PATH)) {
  try {
    const fileBuffer = fs.readFileSync(DB_PATH);
    db = new SQL.Database(fileBuffer);
  } catch (err) {
    console.warn('[SQLite] Failed to load existing DB file, creating fresh instance:', err.message);
    db = new SQL.Database();
  }
} else {
  db = new SQL.Database();
}

db.run('PRAGMA foreign_keys = ON;');
db.run(`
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

function persistDb() {
  const data = db.export();
  const buffer = Buffer.from(data);
  const tmpPath = `${DB_PATH}.tmp.${process.pid}.${Date.now()}`;
  fs.writeFileSync(tmpPath, buffer);
  fs.renameSync(tmpPath, DB_PATH);
}

function queryAll(sql, params = []) {
  const stmt = db.prepare(sql);
  try {
    stmt.bind(params);
    const rows = [];
    while (stmt.step()) {
      rows.push(stmt.getAsObject());
    }
    return rows;
  } finally {
    stmt.free();
  }
}

function queryOne(sql, params = []) {
  const rows = queryAll(sql, params);
  return rows.length > 0 ? rows[0] : null;
}

function hashToken(rawToken) {
  return crypto.createHash('sha256').update(String(rawToken)).digest('hex');
}

// One-time idempotent migration from legacy JSON files if SQLite tables are empty
function migrateJsonIfEmpty() {
  const userCount = Number(queryOne('SELECT COUNT(*) as c FROM users')?.c || 0);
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

  const projectCount = Number(queryOne('SELECT COUNT(*) as c FROM projects')?.c || 0);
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

  const settingsRow = queryOne('SELECT value FROM settings WHERE key = ?', ['app']);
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
  const rows = queryAll('SELECT id, data FROM users');
  const result = {};
  for (const row of rows) {
    try {
      result[row.id] = JSON.parse(row.data);
    } catch (_) {}
  }
  return result;
}

export function writeUsers(usersMap) {
  const now = Date.now();
  const entries = Object.entries(usersMap || {});
  const keepIds = new Set(entries.map(([id]) => id));

  db.run('BEGIN TRANSACTION;');
  try {
    const existingRows = queryAll('SELECT id FROM users');
    for (const row of existingRows) {
      if (!keepIds.has(row.id)) {
        db.run('DELETE FROM users WHERE id = ?', [row.id]);
      }
    }

    for (const [id, user] of entries) {
      if (!user || typeof user !== 'object') continue;
      db.run(
        `INSERT INTO users (id, email, role, data, updated_at)
         VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           email = excluded.email,
           role = excluded.role,
           data = excluded.data,
           updated_at = excluded.updated_at`,
        [
          id,
          (user.email || '').trim().toLowerCase() || null,
          user.role || 'Translator',
          JSON.stringify(user),
          now
        ]
      );
    }
    db.run('COMMIT;');
  } catch (err) {
    db.run('ROLLBACK;');
    throw err;
  }
  persistDb();
}

export function readProjects() {
  const rows = queryAll('SELECT id, data FROM projects');
  const result = {};
  for (const row of rows) {
    try {
      result[row.id] = JSON.parse(row.data);
    } catch (_) {}
  }
  return result;
}

export function writeProjects(projectsMap) {
  const now = Date.now();
  const entries = Object.entries(projectsMap || {});
  const keepIds = new Set(entries.map(([id]) => id));

  db.run('BEGIN TRANSACTION;');
  try {
    const existingRows = queryAll('SELECT id FROM projects');
    for (const row of existingRows) {
      if (!keepIds.has(row.id)) {
        db.run('DELETE FROM projects WHERE id = ?', [row.id]);
      }
    }

    for (const [id, proj] of entries) {
      if (!proj || typeof proj !== 'object') continue;
      db.run(
        `INSERT INTO projects (id, owner_id, auditor_id, folder_name, status, data, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           owner_id = excluded.owner_id,
           auditor_id = excluded.auditor_id,
           folder_name = excluded.folder_name,
           status = excluded.status,
           data = excluded.data,
           updated_at = excluded.updated_at`,
        [
          id,
          proj.ownerId || null,
          proj.auditorId || null,
          proj.projectName || 'Uncategorized',
          proj.status || null,
          JSON.stringify(proj),
          now
        ]
      );
    }
    db.run('COMMIT;');
  } catch (err) {
    db.run('ROLLBACK;');
    throw err;
  }
  persistDb();
}

export function readSettings() {
  const row = queryOne('SELECT value FROM settings WHERE key = ?', ['app']);
  if (!row) return null;
  try {
    return JSON.parse(row.value);
  } catch (_) {
    return null;
  }
}

export function writeSettings(data) {
  db.run(
    `INSERT INTO settings (key, value, updated_at)
     VALUES ('app', ?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
    [JSON.stringify(data || {}), Date.now()]
  );
  persistDb();
}

// ====================================================
// Server-Side Session Management (Opaque Tokens + SHA-256)
// ====================================================
export function createSession(userId) {
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashToken(rawToken);
  const now = Date.now();
  db.run(
    'INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)',
    [tokenHash, userId, now + SESSION_TTL_MS, now]
  );
  persistDb();
  return rawToken;
}

export function getSessionUserId(rawToken) {
  if (!rawToken || typeof rawToken !== 'string') return null;
  const tokenHash = hashToken(rawToken);
  const row = queryOne('SELECT user_id, expires_at FROM sessions WHERE token_hash = ?', [tokenHash]);
  if (!row) return null;
  if (Date.now() > Number(row.expires_at)) {
    db.run('DELETE FROM sessions WHERE token_hash = ?', [tokenHash]);
    persistDb();
    return null;
  }
  return row.user_id;
}

export function deleteSession(rawToken) {
  if (!rawToken || typeof rawToken !== 'string') return;
  db.run('DELETE FROM sessions WHERE token_hash = ?', [hashToken(rawToken)]);
  persistDb();
}

export function deleteUserSessions(userId) {
  if (!userId) return;
  db.run('DELETE FROM sessions WHERE user_id = ?', [userId]);
  persistDb();
}

export function listActiveSessions() {
  const now = Date.now();
  const rows = queryAll(
    `SELECT s.token_hash, s.user_id, s.expires_at, s.created_at, u.email, u.role, u.data
     FROM sessions s
     LEFT JOIN users u ON u.id = s.user_id
     WHERE s.expires_at > ?
     ORDER BY s.created_at DESC`,
    [now]
  );
  return rows.map(r => {
    let fullName = '';
    try {
      const parsed = r.data ? JSON.parse(r.data) : {};
      fullName = `${parsed.firstName || ''} ${parsed.lastName || ''}`.trim();
    } catch (_) {}
    return {
      sessionRef: String(r.token_hash || '').slice(0, 16),
      userId: r.user_id,
      email: r.email || 'Unknown',
      fullName: fullName || r.email || r.user_id,
      role: r.role || 'Translator',
      createdAt: Number(r.created_at),
      expiresAt: Number(r.expires_at)
    };
  });
}

export function revokeSessionByRef(sessionRef) {
  if (!sessionRef || typeof sessionRef !== 'string' || sessionRef.length < 8) return false;
  const rows = queryAll('SELECT token_hash FROM sessions WHERE token_hash LIKE ?', [`${sessionRef}%`]);
  if (rows.length === 0) return false;
  for (const row of rows) {
    db.run('DELETE FROM sessions WHERE token_hash = ?', [row.token_hash]);
  }
  persistDb();
  return true;
}

export function getDbBackupBuffer() {
  persistDb();
  return fs.existsSync(DB_PATH) ? fs.readFileSync(DB_PATH) : null;
}

export function pruneExpiredSessions() {
  const before = Number(queryOne('SELECT COUNT(*) as c FROM sessions WHERE expires_at < ?', [Date.now()])?.c || 0);
  if (before > 0) {
    db.run('DELETE FROM sessions WHERE expires_at < ?', [Date.now()]);
    persistDb();
  }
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

export function getDbDiagnostics() {
  const integrity = queryOne('PRAGMA integrity_check;')?.integrity_check || 'ok';
  const usersCount = Number(queryOne('SELECT COUNT(*) as c FROM users')?.c || 0);
  const projectsCount = Number(queryOne('SELECT COUNT(*) as c FROM projects')?.c || 0);
  const sessionsCount = Number(queryOne('SELECT COUNT(*) as c FROM sessions WHERE expires_at > ?', [Date.now()])?.c || 0);
  const sizeBytes = fs.existsSync(DB_PATH) ? fs.statSync(DB_PATH).size : 0;
  return {
    integrity,
    usersCount,
    projectsCount,
    sessionsCount,
    sizeBytes,
    dbPath: path.basename(DB_PATH)
  };
}

export function vacuumDb() {
  db.run('VACUUM;');
  db.run('PRAGMA optimize;');
  persistDb();
  return fs.existsSync(DB_PATH) ? fs.statSync(DB_PATH).size : 0;
}

migrateJsonIfEmpty();
persistDb();
setInterval(pruneExpiredSessions, 60 * 60 * 1000).unref();

export default db;
