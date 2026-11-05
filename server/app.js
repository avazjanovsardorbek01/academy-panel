'use strict';
const path = require('path');
const crypto = require('crypto');
const express = require('express');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const rateLimit = require('express-rate-limit');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { HttpError, bad, v, today, digits, STUDENT_STATUS, GROUP_STATUS, ATT_STATUS, REASONS, METHODS } = require('./validate');

const COOKIE = 'edupanel_token';
const uid = () => crypto.randomUUID();
const VERSION = require('../package.json').version;

/**
 * @param {import('./db').Db} db  асинхронная обёртка над libSQL (см. server/db.js)
 * @param {{jwtSecret:string, cookieSecure?:boolean, trustProxy?:boolean, loginLimit?:number}} cfg
 */
function createApp(db, cfg) {
  const app = express();
  app.disable('x-powered-by');
  if (cfg.trustProxy) app.set('trust proxy', 1);

  app.use(helmet({
    contentSecurityPolicy: {
      useDefaults: false,
      directives: {
        'default-src': ["'self'"],
        'script-src': ["'self'"],
        'style-src': ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        'font-src': ["'self'", 'https://fonts.gstatic.com'],
        'img-src': ["'self'", 'data:'],
        'connect-src': ["'self'"],
        'object-src': ["'none'"],
        'base-uri': ["'self'"],
        'form-action': ["'self'"],
        'frame-ancestors': ["'none'"],
      },
    },
    crossOriginEmbedderPolicy: false,
  }));
  app.use(express.json({ limit: '300kb' }));
  app.use(cookieParser());

  // Защита от CSRF: cookie SameSite=Strict + проверка Origin на изменяющих запросах
  app.use('/api', (req, res, next) => {
    if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
    const origin = req.get('origin');
    if (origin) {
      let ok = false;
      try { ok = new URL(origin).host === req.get('host'); } catch (e) { ok = false; }
      if (!ok) return res.status(403).json({ error: 'Запрос отклонён' });
    }
    next();
  });

  // Диагностика без секретов: версия и тип хранилища. Открыв /api/health, сразу видно, подключена ли облачная база.
  app.get('/api/health', (req, res) => {
    res.set('Cache-Control', 'no-store');
    res.json({ ok: true, version: VERSION, storage: db.remote ? 'cloud' : 'file' });
  });

  /* ---------------- авторизация ---------------- */
  const signToken = a => jwt.sign({ sub: a.id, tv: a.token_version }, cfg.jwtSecret, { expiresIn: '12h' });
  const setCookie = (res, token) => res.cookie(COOKIE, token, {
    httpOnly: true, sameSite: 'strict', secure: !!cfg.cookieSecure, maxAge: 12 * 3600 * 1000, path: '/',
  });
  const STALE = { error: 'Сессия недействительна. Войдите снова' };
  async function auth(req, res, next) {
    const t = req.cookies && req.cookies[COOKIE];
    if (!t) return res.status(401).json({ error: 'Требуется вход' });
    let p;
    try { p = jwt.verify(t, cfg.jwtSecret); } catch (e) { return res.status(401).json(STALE); }
    const a = await db.one('SELECT id, login, token_version FROM admins WHERE id = ?', p.sub); // сбой БД -> 500, а не «сессия недействительна»
    if (!a || a.token_version !== p.tv) return res.status(401).json(STALE);
    req.admin = a;
    next();
  }
  const DUMMY_HASH = bcrypt.hashSync('dummy-password-for-timing', 10);
  const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, limit: cfg.loginLimit || 10, standardHeaders: true, legacyHeaders: false,
    message: { error: 'Слишком много попыток входа. Попробуйте через 15 минут' },
  });

  app.post('/api/auth/login', loginLimiter, async (req, res) => {
    const b = req.body || {};
    const login = typeof b.login === 'string' ? b.login.trim() : '';
    const pw = typeof b.password === 'string' ? b.password : '';
    const a = login ? await db.one('SELECT * FROM admins WHERE login = ?', login) : null;
    const ok = (await bcrypt.compare(pw, a ? a.password_hash : DUMMY_HASH)) && !!a;
    if (!ok) bad('Неверный логин или пароль', 401);
    setCookie(res, signToken(a));
    res.json({ login: a.login });
  });
  app.post('/api/auth/logout', (req, res) => { res.clearCookie(COOKIE, { path: '/' }); res.json({ ok: true }); });
  app.get('/api/auth/me', auth, (req, res) => res.json({ login: req.admin.login }));
  app.post('/api/auth/password', auth, async (req, res) => {
    const b = req.body || {};
    const cur = await db.one('SELECT * FROM admins WHERE id = ?', req.admin.id);
    if (typeof b.old_password !== 'string' || !(await bcrypt.compare(b.old_password, cur.password_hash))) bad('Текущий пароль неверный');
    if (typeof b.new_password !== 'string' || b.new_password.length < 6) bad('Новый пароль: минимум 6 символов');
    if (b.new_password.length > 72) bad('Новый пароль: максимум 72 символа');
    await db.run('UPDATE admins SET password_hash = ?, token_version = token_version + 1 WHERE id = ?', await bcrypt.hash(b.new_password, 10), cur.id);
    setCookie(res, signToken({ id: cur.id, token_version: cur.token_version + 1 })); // текущая сессия остаётся, остальные сбрасываются
    res.json({ ok: true });
  });

  /* ---------------- помощники домена ---------------- */
  const getStudent = async id => (await db.one('SELECT * FROM students WHERE id = ?', v.id(id, 'Ученик'))) || bad('Ученик не найден', 404);
  const getGroup = async id => (await db.one('SELECT * FROM study_groups WHERE id = ?', v.id(id, 'Группа'))) || bad('Группа не найдена', 404);
  const activeEnrollment = (sid, gid) => db.one('SELECT * FROM enrollments WHERE student_id = ? AND group_id = ? AND left_at IS NULL', sid, gid);
  // Запросы для db.batch (выполняются атомарно): [sql, ...параметры]
  const endStudentEnrollments = sid => ['UPDATE enrollments SET left_at = ? WHERE student_id = ? AND left_at IS NULL', today(), sid];
  const endGroupEnrollments = gid => ['UPDATE enrollments SET left_at = ? WHERE group_id = ? AND left_at IS NULL', today(), gid];
  const leaveStmt = (sid, gid) => ['UPDATE enrollments SET left_at = ? WHERE student_id = ? AND group_id = ? AND left_at IS NULL', today(), sid, gid];
  const enrollStmt = (sid, gid) => ['INSERT INTO enrollments (id, student_id, group_id, joined_at, left_at) VALUES (?,?,?,?,NULL)', uid(), sid, gid, today()];
  const groupRow = g => ({ ...g, days: JSON.parse(g.days) });

  /* ---------------- bootstrap ---------------- */
  app.get('/api/bootstrap', auth, async (req, res) => {
    const [students, groups, enrollments, attendance, payments] = await Promise.all([
      db.all('SELECT * FROM students ORDER BY full_name'),
      db.all('SELECT * FROM study_groups ORDER BY name'),
      db.all('SELECT * FROM enrollments'),
      db.all('SELECT * FROM attendance'),
      db.all('SELECT * FROM payments'),
    ]);
    res.json({ students, groups: groups.map(groupRow), enrollments, attendance, payments, admin: { login: req.admin.login } });
  });

  /* ---------------- ученики ---------------- */
  function studentBody(b, { allowStatus }) {
    const s = {
      full_name: v.name(b.full_name, 'ФИО', { min: 3 }),
      phone: v.phone(b.phone, 'Телефон', true),
      parent_phone: v.phone(b.parent_phone, 'Телефон родителя', false),
      birth_date: v.date(b.birth_date, 'Дата рождения', { max: today() }),
      note: v.text(b.note, 'Заметка', { max: 500 }),
    };
    if (allowStatus && b.status !== undefined) s.status = v.oneOf(b.status, STUDENT_STATUS, 'Статус');
    return s;
  }
  const isDuplicateStudent = async (s, exceptId) => (await db.all('SELECT id, full_name, phone FROM students')).some(r =>
    r.id !== exceptId && r.full_name.toLowerCase() === s.full_name.toLowerCase() && digits(r.phone) === digits(s.phone));

  app.post('/api/students', auth, async (req, res) => {
    const b = req.body || {};
    const s = studentBody(b, { allowStatus: false });
    if (await isDuplicateStudent(s)) bad('Такой ученик уже есть в базе', 409);
    const id = uid();
    const stmts = [['INSERT INTO students (id, full_name, phone, parent_phone, birth_date, status, note, created_at) VALUES (?,?,?,?,?,?,?,?)',
      id, s.full_name, s.phone, s.parent_phone, s.birth_date, 'active', s.note, today()]];
    if (b.group_id) {
      const g = await getGroup(b.group_id);
      if (g.status !== 'active') bad('Группа закрыта');
      stmts.push(enrollStmt(id, g.id));
    }
    await db.batch(stmts);
    res.status(201).json({ id });
  });

  app.put('/api/students/:id', auth, async (req, res) => {
    const cur = await getStudent(req.params.id);
    const s = studentBody(req.body || {}, { allowStatus: true });
    if (await isDuplicateStudent(s, cur.id)) bad('Такой ученик уже есть в базе', 409);
    const status = s.status || cur.status;
    const stmts = [['UPDATE students SET full_name=?, phone=?, parent_phone=?, birth_date=?, note=?, status=? WHERE id=?',
      s.full_name, s.phone, s.parent_phone, s.birth_date, s.note, status, cur.id]];
    if (status !== cur.status && (status === 'left' || status === 'archived')) stmts.push(endStudentEnrollments(cur.id));
    await db.batch(stmts);
    res.json({ ok: true });
  });

  app.patch('/api/students/:id/status', auth, async (req, res) => {
    const cur = await getStudent(req.params.id);
    const status = v.oneOf((req.body || {}).status, STUDENT_STATUS, 'Статус');
    const stmts = [['UPDATE students SET status = ? WHERE id = ?', status, cur.id]];
    if (status === 'left' || status === 'archived') stmts.push(endStudentEnrollments(cur.id));
    await db.batch(stmts);
    res.json({ ok: true });
  });

  /* ---------------- группы ---------------- */
  function groupBody(b, { allowStatus }) {
    if (!Array.isArray(b.days) || !b.days.length) bad('Выберите хотя бы один день занятий');
    const days = [...new Set(b.days.map(d => v.int(d, 'День недели', { min: 0, max: 6 })))].sort((a, c) => a - c);
    const g = {
      name: v.text(b.name, 'Название', { min: 2, max: 80, required: true }),
      course: v.text(b.course, 'Курс', { max: 120 }),
      teacher: v.text(b.teacher, 'Преподаватель', { max: 120 }),
      days,
      time_start: v.time(b.time_start, 'Начало'),
      time_end: v.time(b.time_end, 'Конец'),
      price: v.int(b.price, 'Стоимость', { min: 0, max: 1e9 }),
      start_date: v.date(b.start_date, 'Дата старта', { required: true }),
    };
    if (g.time_end <= g.time_start) bad('Время окончания должно быть позже начала');
    if (allowStatus && b.status !== undefined) g.status = v.oneOf(b.status, GROUP_STATUS, 'Статус');
    return g;
  }
  const isDuplicateGroup = async (name, exceptId) => (await db.all('SELECT id, name FROM study_groups')).some(r => r.id !== exceptId && r.name.toLowerCase() === name.toLowerCase());

  app.post('/api/groups', auth, async (req, res) => {
    const g = groupBody(req.body || {}, { allowStatus: false });
    if (await isDuplicateGroup(g.name)) bad('Группа с таким названием уже есть', 409);
    const id = uid();
    await db.run('INSERT INTO study_groups (id, name, course, teacher, days, time_start, time_end, price, start_date, status) VALUES (?,?,?,?,?,?,?,?,?,?)',
      id, g.name, g.course, g.teacher, JSON.stringify(g.days), g.time_start, g.time_end, g.price, g.start_date, 'active');
    res.status(201).json({ id });
  });

  app.put('/api/groups/:id', auth, async (req, res) => {
    const cur = await getGroup(req.params.id);
    const g = groupBody(req.body || {}, { allowStatus: true });
    if (await isDuplicateGroup(g.name, cur.id)) bad('Группа с таким названием уже есть', 409);
    const status = g.status || cur.status;
    const stmts = [['UPDATE study_groups SET name=?, course=?, teacher=?, days=?, time_start=?, time_end=?, price=?, start_date=?, status=? WHERE id=?',
      g.name, g.course, g.teacher, JSON.stringify(g.days), g.time_start, g.time_end, g.price, g.start_date, status, cur.id]];
    if (status === 'closed' && cur.status !== 'closed') stmts.push(endGroupEnrollments(cur.id));
    await db.batch(stmts);
    res.json({ ok: true });
  });

  app.patch('/api/groups/:id/status', auth, async (req, res) => {
    const cur = await getGroup(req.params.id);
    const status = v.oneOf((req.body || {}).status, GROUP_STATUS, 'Статус');
    const stmts = [['UPDATE study_groups SET status = ? WHERE id = ?', status, cur.id]];
    if (status === 'closed') stmts.push(endGroupEnrollments(cur.id));
    await db.batch(stmts);
    res.json({ ok: true });
  });

  /* ---------------- состав групп ---------------- */
  app.post('/api/enrollments', auth, async (req, res) => {
    const b = req.body || {};
    const s = await getStudent(b.student_id), g = await getGroup(b.group_id);
    if (s.status !== 'active') bad('Добавлять в группу можно только активных учеников');
    if (g.status !== 'active') bad('Группа закрыта');
    if (await activeEnrollment(s.id, g.id)) bad('Ученик уже состоит в этой группе', 409);
    await db.batch([enrollStmt(s.id, g.id)]);
    res.status(201).json({ ok: true });
  });

  app.post('/api/enrollments/leave', auth, async (req, res) => {
    const b = req.body || {};
    const s = await getStudent(b.student_id), g = await getGroup(b.group_id);
    if (!(await activeEnrollment(s.id, g.id))) bad('Ученик не состоит в этой группе', 404);
    await db.batch([leaveStmt(s.id, g.id)]);
    res.json({ ok: true });
  });

  app.post('/api/enrollments/transfer', auth, async (req, res) => {
    const b = req.body || {};
    const s = await getStudent(b.student_id), from = await getGroup(b.from_group_id), to = await getGroup(b.to_group_id);
    if (from.id === to.id) bad('Выберите другую группу');
    if (to.status !== 'active') bad('Группа назначения закрыта');
    if (!(await activeEnrollment(s.id, from.id))) bad('Ученик не состоит в исходной группе', 404);
    if (await activeEnrollment(s.id, to.id)) bad('Ученик уже состоит в группе назначения', 409);
    await db.batch([leaveStmt(s.id, from.id), enrollStmt(s.id, to.id)]);
    res.json({ ok: true });
  });

  /* ---------------- посещаемость ---------------- */
  app.put('/api/attendance', auth, async (req, res) => {
    const b = req.body || {};
    const g = await getGroup(b.group_id);
    const date = v.date(b.date, 'Дата', { required: true, max: today(1) });
    if (!Array.isArray(b.records) || b.records.length > 500) bad('Неверный список отметок');
    const byId = new Map((await db.all('SELECT id, full_name FROM students')).map(s => [s.id, s]));
    const stmts = [];
    for (const r of b.records) {
      if (!r || typeof r !== 'object') bad('Неверная отметка');
      const s = byId.get(v.id(r.student_id, 'Ученик')) || bad('Ученик не найден', 404);
      if (r.status === '' || r.status === null || r.status === undefined) {
        stmts.push(['DELETE FROM attendance WHERE student_id = ? AND group_id = ? AND date = ?', s.id, g.id, date]);
        continue;
      }
      const status = v.oneOf(r.status, ATT_STATUS, 'Статус посещения');
      const reason = status === 'absent' ? v.oneOf(r.reason || 'no_reason', REASONS, 'Причина') : '';
      const comment = status === 'present' ? '' : v.text(r.comment, 'Комментарий', { max: 300 });
      if (reason === 'other' && !comment) bad(`Укажите комментарий для «${s.full_name}» (причина «Другое»)`);
      stmts.push([`INSERT INTO attendance (id, student_id, group_id, date, status, reason, comment) VALUES (?,?,?,?,?,?,?)
        ON CONFLICT(student_id, group_id, date) DO UPDATE SET status = excluded.status, reason = excluded.reason, comment = excluded.comment`,
      uid(), s.id, g.id, date, status, reason, comment]);
    }
    await db.batch(stmts); // все отметки сохраняются одной транзакцией
    res.json({ ok: true });
  });

  /* ---------------- оплаты ---------------- */
  async function paymentBody(b, { requireActiveStudent }) {
    const s = await getStudent(b.student_id), g = await getGroup(b.group_id);
    if (requireActiveStudent && s.status !== 'active') bad('Оплату можно принять только от активного ученика');
    if (!(await db.one('SELECT 1 AS x FROM enrollments WHERE student_id = ? AND group_id = ?', s.id, g.id))) bad('Ученик не состоит в этой группе');
    return {
      student_id: s.id, group_id: g.id,
      amount: v.int(b.amount, 'Сумма', { min: 1, max: 1e10 }),
      method: v.oneOf(b.method, METHODS, 'Способ оплаты'),
      paid_at: v.date(b.paid_at, 'Дата оплаты', { required: true, max: today(1) }),
      period_month: v.month(b.period_month, 'Период оплаты'),
      comment: v.text(b.comment, 'Комментарий', { max: 200 }),
    };
  }
  app.post('/api/payments', auth, async (req, res) => {
    const p = await paymentBody(req.body || {}, { requireActiveStudent: true });
    const id = uid();
    await db.run('INSERT INTO payments (id, student_id, group_id, amount, method, paid_at, period_month, comment, created_at) VALUES (?,?,?,?,?,?,?,?,?)',
      id, p.student_id, p.group_id, p.amount, p.method, p.paid_at, p.period_month, p.comment, Date.now());
    res.status(201).json({ id });
  });
  app.put('/api/payments/:id', auth, async (req, res) => {
    const cur = (await db.one('SELECT id FROM payments WHERE id = ?', v.id(req.params.id))) || bad('Оплата не найдена', 404);
    const p = await paymentBody(req.body || {}, { requireActiveStudent: false });
    await db.run('UPDATE payments SET student_id=?, group_id=?, amount=?, method=?, paid_at=?, period_month=?, comment=? WHERE id=?',
      p.student_id, p.group_id, p.amount, p.method, p.paid_at, p.period_month, p.comment, cur.id);
    res.json({ ok: true });
  });
  app.delete('/api/payments/:id', auth, async (req, res) => {
    const r = await db.run('DELETE FROM payments WHERE id = ?', v.id(req.params.id));
    if (!r.changes) bad('Оплата не найдена', 404);
    res.json({ ok: true });
  });

  /* ---------------- статика и ошибки ---------------- */
  app.use('/api', (req, res) => res.status(404).json({ error: 'Маршрут не найден' }));
  app.use(express.static(path.join(__dirname, '..', 'public'), { index: 'index.html', maxAge: 0 }));

  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
    if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Неверный JSON' });
    if (err.type === 'entity.too.large') return res.status(413).json({ error: 'Слишком большой запрос' });
    if (err.code && String(err.code).startsWith('SQLITE_CONSTRAINT')) return res.status(409).json({ error: 'Конфликт данных: запись нарушает ограничения' });
    console.error(err);
    res.status(500).json({ error: 'Внутренняя ошибка сервера' });
  });

  return app;
}

module.exports = { createApp };
