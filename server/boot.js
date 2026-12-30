'use strict';
require('./env');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const { openDb, configFromEnv } = require('./db');
const { createApp } = require('./app');

/** Ошибка настройки: её текст безопасно показать пользователю. */
class ConfigError extends Error {}

/** Секрет подписи сессий: из JWT_SECRET, иначе один раз создаётся и хранится В БАЗЕ — общий для всех экземпляров сервера. */
async function getSecret(db, env = process.env) {
  if (env.JWT_SECRET) return env.JWT_SECRET;
  const read = () => db.one("SELECT value FROM settings WHERE key = 'jwt_secret'");
  const row = await read();
  if (row) return row.value;
  await db.run("INSERT OR IGNORE INTO settings (key, value) VALUES ('jwt_secret', ?)", crypto.randomBytes(48).toString('hex'));
  return (await read()).value;
}

/** Создаёт первого администратора, если администраторов ещё нет. */
async function ensureAdmin(db, env = process.env) {
  if ((await db.one('SELECT COUNT(*) AS n FROM admins')).n > 0) return null;
  const login = env.ADMIN_LOGIN || 'admin';
  let password = env.ADMIN_PASSWORD;
  if (!password) {
    if (db.remote) throw new ConfigError('Задайте переменную окружения ADMIN_PASSWORD — пароль первого администратора (минимум 6 символов).');
    password = 'admin123';
  }
  await db.run('INSERT OR IGNORE INTO admins (id, login, password_hash, role, token_version, created_at) VALUES (?,?,?,?,0,?)',
    crypto.randomUUID(), login, await bcrypt.hash(password, 10), 'admin', Date.now());
  return { login, defaultPassword: !env.ADMIN_PASSWORD };
}

/** Открывает базу, создаёт таблицы. На Vercel без внешней БД не запускается — иначе данные бы пропадали. */
async function openConfiguredDb(env = process.env) {
  const cfg = configFromEnv(env);
  if (env.VERCEL && !cfg.remote) {
    throw new ConfigError('База данных не настроена: на Vercel файлы не сохраняются. Задайте TURSO_DATABASE_URL и TURSO_AUTH_TOKEN (см. README).');
  }
  const db = await openDb(cfg);
  await db.init();
  return db;
}

async function boot(env = process.env) {
  const db = await openConfiguredDb(env);
  const jwtSecret = await getSecret(db, env);
  const admin = await ensureAdmin(db, env);
  const app = createApp(db, {
    jwtSecret,
    cookieSecure: env.COOKIE_SECURE === 'true' || !!env.VERCEL,
    trustProxy: env.TRUST_PROXY === 'true' || !!env.VERCEL,
    academyName: (env.ACADEMY_NAME || '').trim().slice(0, 80) || undefined,
  });
  return { app, db, admin };
}

module.exports = { boot, openConfiguredDb, getSecret, ensureAdmin, ConfigError };
