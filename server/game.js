'use strict';
/**
 * Геймификация: баллы (рейтинг) и коины (валюта магазина), рейтинг учеников, магазин CoinShop.
 * Все начисления идут через журнал point_tx. Поле ref уникально для ученика, поэтому одно и то же событие
 * (например, «урок пройден») нельзя засчитать дважды. Баланс = сумма журнала, отдельного счётчика нет — рассинхрон невозможен.
 */
const crypto = require('crypto');
const { bad, v } = require('./validate');

const uid = () => crypto.randomUUID();
const RULE_KEYS = ['lesson_points', 'lesson_coins', 'quiz_points', 'quiz_coins', 'task_coins_per_10'];
const DEFAULT_RULES = { lesson_points: 10, lesson_coins: 5, quiz_points: 5, quiz_coins: 1, task_coins_per_10: 1 };

async function getRules(db) {
  const row = await db.one("SELECT value FROM settings WHERE key = 'game_rules'");
  let saved = {};
  try { saved = row ? JSON.parse(row.value) : {}; } catch (e) { saved = {}; }
  const out = { ...DEFAULT_RULES };
  for (const k of RULE_KEYS) if (Number.isInteger(saved[k]) && saved[k] >= 0) out[k] = saved[k];
  return out;
}

async function balance(db, sid) {
  const r = await db.one('SELECT COALESCE(SUM(points),0) AS points, COALESCE(SUM(coins),0) AS coins FROM point_tx WHERE student_id = ?', sid);
  return { points: r.points, coins: r.coins };
}

/** Начисление с защитой от повтора: если запись с таким ref уже есть, ничего не происходит. */
async function grant(db, { sid, gid = null, points = 0, coins = 0, reason = '', ref = null }) {
  if (!points && !coins) return false;
  const r = await db.run('INSERT OR IGNORE INTO point_tx (id, student_id, group_id, points, coins, reason, ref, created_at) VALUES (?,?,?,?,?,?,?,?)',
    uid(), sid, gid, points, coins, reason, ref, Date.now());
  return r.changes > 0;
}

/** Приводит начисления по ключу prefix к целевым значениям (для оценок, которые можно менять): добавляет разницу. */
async function settle(db, { sid, gid, prefix, points, coins, reason }) {
  const cur = await db.one('SELECT COALESCE(SUM(points),0) AS p, COALESCE(SUM(coins),0) AS c FROM point_tx WHERE student_id = ? AND ref LIKE ?', sid, prefix + '%');
  const dp = points - cur.p, dc = coins - cur.c;
  if (!dp && !dc) return;
  await grant(db, { sid, gid, points: dp, coins: dc, reason, ref: `${prefix}:${Date.now()}:${crypto.randomInt(1e6)}` });
}

const shortName = (full, self) => {
  if (self) return full;
  const p = String(full).trim().split(/\s+/);
  return p.length > 1 ? `${p[0]} ${p[p.length - 1][0]}.` : p[0];
};

function mountGame(app, { db, adminAuth, S }) {
  /* ---------- ученик ---------- */
  app.get('/api/lms/student/stats', S, async (req, res) => {
    const [bal, history] = await Promise.all([
      balance(db, req.user.id),
      db.all('SELECT points, coins, reason, created_at FROM point_tx WHERE student_id = ? ORDER BY created_at DESC, rowid DESC LIMIT 30', req.user.id),
    ]);
    res.json({ ...bal, history });
  });

  // Рейтинг по баллам: моя группа / мой филиал / все. Чужие имена сокращены («Малика А.»).
  app.get('/api/lms/student/leaderboard', S, async (req, res) => {
    const sid = req.user.id;
    const scope = v.oneOf(req.query.scope || 'group', ['group', 'branch', 'all'], 'Раздел рейтинга');
    const mine = await db.all(`SELECT g.id, g.name, g.course, g.branch FROM study_groups g JOIN enrollments e ON e.group_id = g.id
      WHERE e.student_id = ? AND e.left_at IS NULL AND g.status = 'active' ORDER BY g.name`, sid);
    const groups = mine.map(g => ({ id: g.id, name: g.name, course: g.course, branch: g.branch }));
    let gid = typeof req.query.group === 'string' ? req.query.group : '';
    if (!mine.some(g => g.id === gid)) gid = mine.length ? mine[0].id : '';
    const g = mine.find(x => x.id === gid);
    const active = "s.status = 'active'";
    let where = '', args = [];
    if (scope === 'all') where = `WHERE ${active} AND s.id IN (SELECT e.student_id FROM enrollments e JOIN study_groups g ON g.id = e.group_id WHERE e.left_at IS NULL AND g.status = 'active')`;
    else if (scope === 'group') {
      if (!g) return res.json({ scope, group: '', groups, rows: [], me: null });
      where = `WHERE ${active} AND s.id IN (SELECT student_id FROM enrollments WHERE group_id = ? AND left_at IS NULL)`; args = [g.id];
    } else {
      if (!g) return res.json({ scope, group: '', groups, rows: [], me: null });
      where = `WHERE ${active} AND s.id IN (SELECT e.student_id FROM enrollments e JOIN study_groups g ON g.id = e.group_id WHERE e.left_at IS NULL AND g.status = 'active' AND g.branch = ?)`; args = [g.branch];
    }
    const all = await db.all(`SELECT s.id, s.full_name, COALESCE(SUM(t.points),0) AS points FROM students s LEFT JOIN point_tx t ON t.student_id = s.id
      ${where} GROUP BY s.id ORDER BY points DESC, s.full_name`, ...args);
    let rank = 0, prev = null;
    const ranked = all.map((r, i) => { if (r.points !== prev) { rank = i + 1; prev = r.points; } return { id: r.id, rank, points: r.points, name: shortName(r.full_name, r.id === sid), me: r.id === sid }; });
    const me = ranked.find(r => r.me) || null;
    const rows = ranked.slice(0, 50).map(({ id, ...r }) => r);
    res.json({ scope, group: gid, groups, branch: g ? g.branch : '', total: ranked.length, rows, me: me ? { rank: me.rank, points: me.points } : null });
  });

  /* ---------- магазин ---------- */
  const productOut = p => ({ id: p.id, title: p.title, description: p.description, icon: p.icon, price: p.price, left: p.stock });
  app.get('/api/lms/student/shop', S, async (req, res) => {
    const [bal, products, orders] = await Promise.all([
      balance(db, req.user.id),
      db.all('SELECT * FROM products WHERE active = 1 AND (stock IS NULL OR stock > 0) ORDER BY price, title'),
      db.all('SELECT id, status, total, items, created_at FROM orders WHERE student_id = ? ORDER BY created_at DESC LIMIT 20', req.user.id),
    ]);
    res.json({ coins: bal.coins, products: products.map(productOut), orders: orders.map(o => ({ ...o, items: JSON.parse(o.items) })) });
  });

  app.post('/api/lms/student/shop/order', S, async (req, res) => {
    const items = (req.body || {}).items;
    if (!Array.isArray(items) || !items.length || items.length > 20) bad('Корзина пуста');
    const qty = new Map();
    for (const it of items) {
      const id = v.id(it && it.product_id, 'Товар');
      const n = v.int(it.qty, 'Количество', { min: 1, max: 20 });
      qty.set(id, (qty.get(id) || 0) + n);
    }
    const lines = []; let total = 0;
    for (const [id, n] of qty) {
      const p = await db.one('SELECT * FROM products WHERE id = ? AND active = 1', id);
      if (!p) bad('Один из товаров больше недоступен. Обновите страницу', 409);
      if (p.stock !== null && p.stock < n) bad(`«${p.title}»: осталось только ${p.stock} шт.`, 409);
      lines.push({ id: p.id, title: p.title, icon: p.icon, price: p.price, qty: n });
      total += p.price * n;
    }
    const sid = req.user.id, oid = uid(), now = Date.now();
    const exists = ['SELECT 1 FROM orders WHERE id = ?', oid];
    try {
      await db.batch([
        // заказ создаётся только если коинов хватает — проверка и запись в одной транзакции
        [`INSERT INTO orders (id, student_id, status, total, items, created_at, updated_at)
          SELECT ?, ?, 'new', ?, ?, ?, ? WHERE (SELECT COALESCE(SUM(coins),0) FROM point_tx WHERE student_id = ?) >= ?`,
        oid, sid, total, JSON.stringify(lines), now, now, sid, total],
        [`INSERT INTO point_tx (id, student_id, group_id, points, coins, reason, ref, created_at)
          SELECT ?, ?, NULL, 0, ?, ?, ?, ? WHERE EXISTS (${exists[0]})`, uid(), sid, -total, 'Покупка в магазине', 'order:' + oid, now, oid],
        // stock имеет CHECK >= 0: если товар разобрали параллельно, вся транзакция откатится
        ...lines.map(l => [`UPDATE products SET stock = stock - ? WHERE id = ? AND stock IS NOT NULL AND EXISTS (${exists[0]})`, l.qty, l.id, oid]),
      ]);
    } catch (e) { bad('Товар закончился. Обновите страницу и попробуйте снова', 409); }
    if (!(await db.one('SELECT id FROM orders WHERE id = ?', oid))) bad('Недостаточно коинов', 409);
    res.status(201).json({ id: oid, total, coins: (await balance(db, sid)).coins });
  });

  /* ---------- администратор ---------- */
  app.get('/api/game/overview', adminAuth, async (req, res) => {
    const [rules, products, orders, top] = await Promise.all([
      getRules(db),
      db.all('SELECT * FROM products ORDER BY active DESC, price, title'),
      db.all(`SELECT o.id, o.status, o.total, o.items, o.created_at, o.student_id, s.full_name FROM orders o JOIN students s ON s.id = o.student_id ORDER BY (o.status = 'new') DESC, o.created_at DESC LIMIT 200`),
      db.all(`SELECT s.id, s.full_name, COALESCE(SUM(t.points),0) AS points, COALESCE(SUM(t.coins),0) AS coins FROM students s JOIN point_tx t ON t.student_id = s.id GROUP BY s.id ORDER BY points DESC LIMIT 10`),
    ]);
    res.json({ rules, products, orders: orders.map(o => ({ ...o, items: JSON.parse(o.items) })), top });
  });

  function productBody(b) {
    const stockRaw = b.stock;
    return {
      title: v.text(b.title, 'Название', { required: true, max: 80 }),
      description: v.text(b.description, 'Описание', { max: 300 }),
      icon: v.text(b.icon, 'Значок', { max: 8 }) || '🎁',
      price: v.int(b.price, 'Цена в коинах', { min: 1, max: 1e6 }),
      stock: stockRaw === null || stockRaw === undefined || stockRaw === '' ? null : v.int(stockRaw, 'Остаток', { min: 0, max: 1e6 }),
      active: b.active === undefined ? 1 : (b.active === true || b.active === 1 || b.active === '1' ? 1 : 0),
    };
  }
  const getProduct = async id => (await db.one('SELECT * FROM products WHERE id = ?', v.id(id, 'Товар'))) || bad('Товар не найден', 404);
  app.post('/api/game/products', adminAuth, async (req, res) => {
    const p = productBody(req.body || {}), id = uid();
    await db.run('INSERT INTO products (id, title, description, icon, price, stock, active, created_at) VALUES (?,?,?,?,?,?,?,?)', id, p.title, p.description, p.icon, p.price, p.stock, p.active, Date.now());
    res.status(201).json({ id });
  });
  app.put('/api/game/products/:id', adminAuth, async (req, res) => {
    const cur = await getProduct(req.params.id), p = productBody(req.body || {});
    await db.run('UPDATE products SET title = ?, description = ?, icon = ?, price = ?, stock = ?, active = ? WHERE id = ?', p.title, p.description, p.icon, p.price, p.stock, p.active, cur.id);
    res.json({ ok: true });
  });
  app.delete('/api/game/products/:id', adminAuth, async (req, res) => {
    const cur = await getProduct(req.params.id);
    await db.run('DELETE FROM products WHERE id = ?', cur.id); // в заказах остаётся снимок названия и цены
    res.json({ ok: true });
  });

  app.patch('/api/game/orders/:id', adminAuth, async (req, res) => {
    const o = (await db.one('SELECT * FROM orders WHERE id = ?', v.id(req.params.id, 'Заказ'))) || bad('Заказ не найден', 404);
    const status = v.oneOf((req.body || {}).status, ['done', 'cancelled'], 'Статус');
    if (o.status !== 'new') bad('Заказ уже обработан', 409);
    const now = Date.now();
    if (status === 'done') {
      await db.run("UPDATE orders SET status = 'done', updated_at = ? WHERE id = ? AND status = 'new'", now, o.id);
    } else {
      const cancelled = ['SELECT 1 FROM orders WHERE id = ? AND status = \'cancelled\' AND updated_at = ?', o.id, now];
      await db.batch([
        ["UPDATE orders SET status = 'cancelled', updated_at = ? WHERE id = ? AND status = 'new'", now, o.id],
        [`INSERT OR IGNORE INTO point_tx (id, student_id, group_id, points, coins, reason, ref, created_at)
          SELECT ?, ?, NULL, 0, ?, ?, ?, ? WHERE EXISTS (${cancelled[0]})`, uid(), o.student_id, o.total, 'Возврат коинов: заказ отменён', 'refund:' + o.id, now, ...cancelled.slice(1)],
        ...JSON.parse(o.items).map(l => [`UPDATE products SET stock = stock + ? WHERE id = ? AND stock IS NOT NULL AND EXISTS (${cancelled[0]})`, l.qty, l.id, ...cancelled.slice(1)]),
      ]);
    }
    res.json({ ok: true });
  });

  app.post('/api/game/adjust', adminAuth, async (req, res) => {
    const b = req.body || {};
    const st = (await db.one('SELECT id FROM students WHERE id = ?', v.id(b.student_id, 'Ученик'))) || bad('Ученик не найден', 404);
    const points = b.points === undefined || b.points === '' ? 0 : v.int(b.points, 'Баллы', { min: -100000, max: 100000 });
    const coins = b.coins === undefined || b.coins === '' ? 0 : v.int(b.coins, 'Коины', { min: -100000, max: 100000 });
    if (!points && !coins) bad('Укажите, сколько баллов или коинов начислить (или списать)');
    const reason = v.text(b.reason, 'Причина', { max: 120 }) || (points + coins > 0 ? 'Бонус от академии' : 'Корректировка');
    if (coins < 0 && (await balance(db, st.id)).coins + coins < 0) bad('У ученика не хватает коинов для такого списания', 409);
    await grant(db, { sid: st.id, points, coins, reason });
    res.status(201).json({ ok: true, ...(await balance(db, st.id)) });
  });

  app.put('/api/game/rules', adminAuth, async (req, res) => {
    const b = req.body || {}, rules = {};
    for (const k of RULE_KEYS) rules[k] = v.int(b[k], 'Правило', { min: 0, max: 1000 });
    await db.run("INSERT INTO settings (key, value) VALUES ('game_rules', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", JSON.stringify(rules));
    res.json({ rules });
  });
}

module.exports = { mountGame, getRules, grant, settle, balance, DEFAULT_RULES };
