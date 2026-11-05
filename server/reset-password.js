'use strict';
// Сброс пароля администратора: npm run reset-password -- НОВЫЙ_ПАРОЛЬ [логин]
// Для облачной базы (Turso) задайте TURSO_DATABASE_URL и TURSO_AUTH_TOKEN в окружении или в .env.
require('./env');
const bcrypt = require('bcryptjs');
const { openConfiguredDb } = require('./boot');

const [pw, login] = process.argv.slice(2);
if (!pw || pw.length < 6 || pw.length > 72) {
  console.error('Использование: npm run reset-password -- НОВЫЙ_ПАРОЛЬ [логин]   (пароль от 6 до 72 символов)');
  process.exit(1);
}
(async () => {
  const db = await openConfiguredDb();
  const admin = login
    ? await db.one('SELECT * FROM admins WHERE login = ?', login)
    : await db.one('SELECT * FROM admins ORDER BY created_at LIMIT 1');
  if (!admin) { console.error('Администратор не найден.'); process.exit(1); }
  await db.run('UPDATE admins SET password_hash = ?, token_version = token_version + 1 WHERE id = ?', await bcrypt.hash(pw, 10), admin.id);
  console.log(`Пароль администратора «${admin.login}» изменён, все сессии сброшены.`);
  db.close();
})().catch(e => { console.error(e.message || e); process.exit(1); });
