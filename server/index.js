'use strict';
require('./env');
const { boot } = require('./boot');

const PORT = Number(process.env.PORT) || 3000;

boot().then(({ app, db, admin }) => {
  if (admin) {
    console.log(`Создан администратор «${admin.login}».`);
    if (admin.defaultPassword) console.warn('ВНИМАНИЕ: используется пароль по умолчанию (admin123). Смените его в «Настройках» или задайте ADMIN_PASSWORD.');
  }
  const server = app.listen(PORT, () => console.log(`EduPanel запущен: http://localhost:${PORT}  (TZ=${process.env.TZ})`));
  const shutdown = () => server.close(() => { db.close(); process.exit(0); });
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}).catch(e => { console.error(e.message || e); process.exit(1); });
