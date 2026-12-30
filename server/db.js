'use strict';
const fs = require('fs');
const path = require('path');

// Один диалект SQLite везде: локальный файл (для компьютера, сервера, Docker) или облачная база Turso (для Vercel и т.п.).
const SCHEMA = `
CREATE TABLE IF NOT EXISTS admins (
  id            TEXT PRIMARY KEY,
  login         TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL,
  role          TEXT NOT NULL DEFAULT 'admin',
  token_version INTEGER NOT NULL DEFAULT 0,
  created_at    INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS settings (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS students (
  id           TEXT PRIMARY KEY,
  full_name    TEXT NOT NULL,
  phone        TEXT NOT NULL,
  parent_phone TEXT NOT NULL DEFAULT '',
  birth_date   TEXT NOT NULL DEFAULT '',
  status       TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','frozen','left','archived')),
  note         TEXT NOT NULL DEFAULT '',
  created_at   TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS study_groups (
  id         TEXT PRIMARY KEY,
  name       TEXT NOT NULL UNIQUE,
  course     TEXT NOT NULL DEFAULT '',
  teacher    TEXT NOT NULL DEFAULT '',
  days       TEXT NOT NULL,
  time_start TEXT NOT NULL,
  time_end   TEXT NOT NULL,
  price      INTEGER NOT NULL CHECK (price >= 0),
  start_date TEXT NOT NULL,
  status     TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','closed'))
);

CREATE TABLE IF NOT EXISTS enrollments (
  id         TEXT PRIMARY KEY,
  student_id TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  group_id   TEXT NOT NULL REFERENCES study_groups(id) ON DELETE CASCADE,
  joined_at  TEXT NOT NULL,
  left_at    TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_enrollment_active ON enrollments(student_id, group_id) WHERE left_at IS NULL;
CREATE INDEX IF NOT EXISTS ix_enrollment_group ON enrollments(group_id);

CREATE TABLE IF NOT EXISTS attendance (
  id         TEXT PRIMARY KEY,
  student_id TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  group_id   TEXT NOT NULL REFERENCES study_groups(id) ON DELETE CASCADE,
  date       TEXT NOT NULL,
  status     TEXT NOT NULL CHECK (status IN ('present','late','absent')),
  reason     TEXT NOT NULL DEFAULT '',
  comment    TEXT NOT NULL DEFAULT '',
  UNIQUE (student_id, group_id, date)
);
CREATE INDEX IF NOT EXISTS ix_attendance_group_date ON attendance(group_id, date);

CREATE TABLE IF NOT EXISTS payments (
  id           TEXT PRIMARY KEY,
  student_id   TEXT NOT NULL REFERENCES students(id),
  group_id     TEXT NOT NULL REFERENCES study_groups(id),
  amount       INTEGER NOT NULL CHECK (amount > 0),
  method       TEXT NOT NULL CHECK (method IN ('cash','card','transfer')),
  paid_at      TEXT NOT NULL,
  period_month TEXT NOT NULL,
  comment      TEXT NOT NULL DEFAULT '',
  created_at   INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS ix_payments_paid_at ON payments(paid_at);
CREATE INDEX IF NOT EXISTS ix_payments_student ON payments(student_id);

-- Заявки тех, кто хочет учиться (приходят с публичной страницы /apply.html)
CREATE TABLE IF NOT EXISTS applications (
  id           TEXT PRIMARY KEY,
  full_name    TEXT NOT NULL,
  phone        TEXT NOT NULL,
  group_id     TEXT REFERENCES study_groups(id) ON DELETE SET NULL,
  course_title TEXT NOT NULL DEFAULT '',
  message      TEXT NOT NULL DEFAULT '',
  status       TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new','contacted','enrolled','rejected')),
  note         TEXT NOT NULL DEFAULT '',
  student_id   TEXT REFERENCES students(id) ON DELETE SET NULL,
  created_at   INTEGER NOT NULL,
  updated_at   INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS ix_applications_status ON applications(status, created_at);
-- ---------- LMS ----------
CREATE TABLE IF NOT EXISTS teachers (
  id            TEXT PRIMARY KEY,
  full_name     TEXT NOT NULL,
  login         TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL,
  token_version INTEGER NOT NULL DEFAULT 0,
  status        TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','disabled')),
  created_at    INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS group_teachers (
  group_id   TEXT NOT NULL REFERENCES study_groups(id) ON DELETE CASCADE,
  teacher_id TEXT NOT NULL REFERENCES teachers(id) ON DELETE CASCADE,
  PRIMARY KEY (group_id, teacher_id)
);
CREATE TABLE IF NOT EXISTS student_accounts (
  student_id    TEXT PRIMARY KEY REFERENCES students(id) ON DELETE CASCADE,
  login         TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL,
  token_version INTEGER NOT NULL DEFAULT 0,
  created_at    INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS lessons (
  id         TEXT PRIMARY KEY,
  group_id   TEXT NOT NULL REFERENCES study_groups(id) ON DELETE CASCADE,
  title      TEXT NOT NULL,
  body       TEXT NOT NULL DEFAULT '',
  video_url  TEXT NOT NULL DEFAULT '',
  links      TEXT NOT NULL DEFAULT '[]',
  position   INTEGER NOT NULL DEFAULT 0,
  published  INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS ix_lessons_group ON lessons(group_id, position);
CREATE TABLE IF NOT EXISTS lesson_progress (
  student_id TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  lesson_id  TEXT NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
  done_at    INTEGER NOT NULL,
  PRIMARY KEY (student_id, lesson_id)
);
CREATE TABLE IF NOT EXISTS assignments (
  id          TEXT PRIMARY KEY,
  group_id    TEXT NOT NULL REFERENCES study_groups(id) ON DELETE CASCADE,
  lesson_id   TEXT REFERENCES lessons(id) ON DELETE SET NULL,
  title       TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  due_date    TEXT NOT NULL DEFAULT '',
  max_score   INTEGER NOT NULL DEFAULT 100,
  published   INTEGER NOT NULL DEFAULT 1,
  created_at  INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS ix_assignments_group ON assignments(group_id);
CREATE TABLE IF NOT EXISTS submissions (
  id           TEXT PRIMARY KEY,
  assignment_id TEXT NOT NULL REFERENCES assignments(id) ON DELETE CASCADE,
  student_id   TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  text         TEXT NOT NULL DEFAULT '',
  link         TEXT NOT NULL DEFAULT '',
  status       TEXT NOT NULL DEFAULT 'submitted' CHECK (status IN ('submitted','graded','returned')),
  score        INTEGER,
  feedback     TEXT NOT NULL DEFAULT '',
  submitted_at INTEGER NOT NULL,
  graded_at    INTEGER,
  UNIQUE (assignment_id, student_id)
);
CREATE TABLE IF NOT EXISTS quizzes (
  id          TEXT PRIMARY KEY,
  group_id    TEXT NOT NULL REFERENCES study_groups(id) ON DELETE CASCADE,
  title       TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  published   INTEGER NOT NULL DEFAULT 0,
  created_at  INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS ix_quizzes_group ON quizzes(group_id);
CREATE TABLE IF NOT EXISTS quiz_questions (
  id       TEXT PRIMARY KEY,
  quiz_id  TEXT NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  text     TEXT NOT NULL,
  options  TEXT NOT NULL,
  correct  INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS quiz_attempts (
  id         TEXT PRIMARY KEY,
  quiz_id    TEXT NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  answers    TEXT NOT NULL,
  score      INTEGER NOT NULL,
  total      INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS ix_attempts_quiz ON quiz_attempts(quiz_id, student_id);
-- ---------- Баллы, коины, магазин ----------
-- Журнал начислений: одна строка = одно изменение баллов и/или коинов. ref защищает от двойного начисления.
CREATE TABLE IF NOT EXISTS point_tx (
  id         TEXT PRIMARY KEY,
  student_id TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  group_id   TEXT,
  points     INTEGER NOT NULL DEFAULT 0,
  coins      INTEGER NOT NULL DEFAULT 0,
  reason     TEXT NOT NULL DEFAULT '',
  ref        TEXT,
  created_at INTEGER NOT NULL,
  UNIQUE (student_id, ref)
);
CREATE INDEX IF NOT EXISTS ix_tx_student ON point_tx(student_id);
CREATE TABLE IF NOT EXISTS products (
  id          TEXT PRIMARY KEY,
  title       TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  icon        TEXT NOT NULL DEFAULT '🎁',
  price       INTEGER NOT NULL CHECK (price >= 1),
  stock       INTEGER CHECK (stock IS NULL OR stock >= 0),
  active      INTEGER NOT NULL DEFAULT 1,
  created_at  INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS orders (
  id         TEXT PRIMARY KEY,
  student_id TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  status     TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new','done','cancelled')),
  total      INTEGER NOT NULL,
  items      TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS ix_orders_student ON orders(student_id, created_at);
`;

// Столбцы, добавленные после первых версий: для уже существующих баз (CREATE TABLE IF NOT EXISTS их не меняет)
const COLUMNS = [
  ['study_groups', 'branch', "TEXT NOT NULL DEFAULT ''"],
  ['study_groups', 'strict_deadline', 'INTEGER NOT NULL DEFAULT 0'],
  ['lessons', 'module', "TEXT NOT NULL DEFAULT ''"],
  ['assignments', 'kind', "TEXT NOT NULL DEFAULT 'text'"],
  ['assignments', 'starter', "TEXT NOT NULL DEFAULT ''"],
  ['submissions', 'files', "TEXT NOT NULL DEFAULT ''"],
];

/** URL локального файла вида file:путь (с прямыми слэшами, работает и на Windows). */
function localUrl(file) {
  const abs = path.resolve(file);
  const rel = path.relative(process.cwd(), abs);
  const p = rel && !rel.startsWith('..') && !path.isAbsolute(rel) ? rel : abs;
  return 'file:' + p.split(path.sep).join('/');
}

/**
 * Откуда брать базу:
 *  1) TURSO_DATABASE_URL (+ TURSO_AUTH_TOKEN) — облачная база, данные сохраняются всегда (нужна для Vercel);
 *  2) иначе локальный файл DB_FILE или DATA_DIR/academy.db.
 */
function configFromEnv(env = process.env) {
  if (env.TURSO_DATABASE_URL) return { url: env.TURSO_DATABASE_URL, authToken: env.TURSO_AUTH_TOKEN || undefined, remote: !/^file:/.test(env.TURSO_DATABASE_URL) };
  const root = path.join(__dirname, '..');
  const dataDir = path.resolve(root, env.DATA_DIR || 'data');
  const file = env.DB_FILE ? path.resolve(root, env.DB_FILE) : path.join(dataDir, 'academy.db');
  return { url: localUrl(file), file, remote: false };
}

const toObj = (rs, row) => { const o = {}; rs.columns.forEach((c, i) => { o[c] = row[i]; }); return o; };
const norm = p => p.map(v => (v === undefined ? null : v));

class Db {
  constructor(client, remote) { this.client = client; this.remote = remote; }
  async all(sql, ...p) { const rs = await this.client.execute({ sql, args: norm(p) }); return rs.rows.map(r => toObj(rs, r)); }
  async one(sql, ...p) { return (await this.all(sql, ...p))[0]; }
  async run(sql, ...p) { const rs = await this.client.execute({ sql, args: norm(p) }); return { changes: rs.rowsAffected }; }
  /** Атомарно: все запросы выполняются одной транзакцией (при любой ошибке откат). stmts: [[sql, ...params], ...] */
  async batch(stmts) {
    if (!stmts.length) return;
    await this.client.batch(stmts.map(([sql, ...p]) => ({ sql, args: norm(p) })), 'write');
  }
  /** Создаёт таблицы, если их ещё нет (безопасно вызывать при каждом запуске). */
  async init() {
    await this.client.executeMultiple(SCHEMA);
    for (const [table, col, def] of COLUMNS) {
      const cols = await this.all(`PRAGMA table_info(${table})`);
      if (!cols.some(c => c.name === col)) await this.client.execute(`ALTER TABLE ${table} ADD COLUMN ${col} ${def}`);
    }
  }
  close() { try { this.client.close(); } catch (e) { /* уже закрыто */ } }
}

/** cfg: { url, authToken, file? } */
async function openDb(cfg) {
  if (!cfg || !cfg.url) throw new Error('Не указан адрес базы данных');
  const remote = !/^file:/.test(cfg.url);
  let client;
  if (remote) {
    // Облачный вариант без нативных модулей: работает на Vercel и в любом serverless.
    client = require('@libsql/client/web').createClient({ url: cfg.url, authToken: cfg.authToken });
  } else {
    if (cfg.file) fs.mkdirSync(path.dirname(cfg.file), { recursive: true });
    client = require('@libsql/client').createClient({ url: cfg.url });
    try { await client.execute('PRAGMA journal_mode = WAL'); } catch (e) { /* не критично */ }
  }
  return new Db(client, remote);
}

module.exports = { openDb, configFromEnv, localUrl, SCHEMA };
