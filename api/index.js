'use strict';
// Точка входа для Vercel: все запросы /api/* обрабатывает это приложение (см. vercel.json).
const { boot, ConfigError } = require('../server/boot');

let booting;
module.exports = async (req, res) => {
  try {
    booting = booting || boot();
    const { app } = await booting;
    return app(req, res);
  } catch (e) {
    booting = null; // следующий запрос попробует запуститься заново
    console.error('Ошибка запуска сервера:', e);
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ error: e instanceof ConfigError ? e.message : 'Сервер не смог запуститься. Проверьте переменные окружения и логи Vercel.' }));
  }
};
