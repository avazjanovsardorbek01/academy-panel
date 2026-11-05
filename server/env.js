'use strict';
// Мини-загрузчик .env (без зависимостей). Переменные окружения имеют приоритет над файлом.
const fs = require('fs');
const path = require('path');
try {
  for (const line of fs.readFileSync(path.join(__dirname, '..', '.env'), 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (!m || line.trim().startsWith('#')) continue;
    let v = m[2];
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
    if (process.env[m[1]] === undefined) process.env[m[1]] = v;
  }
} catch (e) { /* файла .env нет — это нормально */ }
// «Сегодня» считается по часовому поясу академии, а не сервера (на Vercel сервер работает в UTC).
process.env.TZ = process.env.APP_TZ || 'Asia/Tashkent';
