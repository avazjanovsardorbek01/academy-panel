'use strict';
// Резервная копия локальной базы (безопасна при работающем сервере): npm run backup [-- путь/к/файлу.db]
require('./env');
const fs = require('fs');
const path = require('path');
const { configFromEnv, openDb } = require('./db');

(async () => {
  const cfg = configFromEnv();
  if (cfg.remote) {
    console.log('База данных находится в облаке Turso. Резервную копию делайте средствами Turso:\n  turso db shell <имя-базы> .dump > backup.sql');
    return;
  }
  const file = cfg.file || cfg.url.replace(/^file:/, '');
  if (!fs.existsSync(file)) { console.error('База данных не найдена: ' + file); process.exit(1); }
  const pad = n => String(n).padStart(2, '0');
  const d = new Date();
  const stamp = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
  const dest = path.resolve(process.argv[2] || path.join(path.dirname(file), 'backups', `academy-${stamp}.db`));
  if (fs.existsSync(dest)) { console.error('Файл уже существует: ' + dest); process.exit(1); }
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  const db = await openDb(cfg);
  await db.run('VACUUM INTO ?', dest);
  db.close();
  console.log('Резервная копия создана: ' + dest);
})().catch(e => { console.error('Ошибка резервного копирования: ' + (e.message || e)); process.exit(1); });
