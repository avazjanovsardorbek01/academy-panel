'use strict';
/**
 * LMS: кабинеты преподавателя и ученика + управление доступами для администратора.
 * Подключается из app.js. Отдельная cookie (nextcode_token) и отдельный токен (aud=lms), поэтому
 * сессия администратора, преподавателя и ученика не пересекаются.
 */
const crypto = require('crypto');
const rateLimit = require('express-rate-limit');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { bad, v, today, digits } = require('./validate');
const { mountGame, getRules, grant, settle } = require('./game');

const COOKIE = 'nextcode_token';
const uid = () => crypto.randomUUID();
const STALE = { error: 'Сессия недействительна. Войдите снова' };
const groupRow = g => ({ ...g, days: JSON.parse(g.days) });
const parseJson = (s, def) => { try { return JSON.parse(s); } catch (e) { return def; } };

/* ---------- валидация ---------- */
const flag = (x, def) => (x === undefined ? def : (x === true || x === 1 || x === '1') ? 1 : 0);
const LOGIN_RE = /^[a-zA-Z0-9._-]{3,32}$/;
function login(x) {
  const s = v.text(x, 'Логин', { required: true, max: 32 });
  if (!LOGIN_RE.test(s)) bad('Логин: 3–32 символа, только латинские буквы, цифры, точка, дефис и подчёркивание');
  return s;
}
function password(x, label = 'Пароль') {
  if (typeof x !== 'string' || x.length < 6) bad(`${label}: минимум 6 символов`);
  if (x.length > 72) bad(`${label}: максимум 72 символа`);
  return x;
}
function url(x, label, required = false) {
  let s = v.text(x, label, { max: 500, required });
  if (!s) return '';
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(s)) s = 'https://' + s;
  let u; try { u = new URL(s); } catch (e) { bad(`${label}: неверная ссылка`); }
  if (!/^https?:$/.test(u.protocol)) bad(`${label}: ссылка должна начинаться с http:// или https://`);
  return s;
}
function lessonBody(b) {
  const links = b.links === undefined ? [] : b.links;
  if (!Array.isArray(links) || links.length > 10) bad('Ссылки: не более 10');
  return {
    title: v.text(b.title, 'Название урока', { required: true, max: 150 }),
    module: v.text(b.module, 'Модуль', { max: 60 }),
    body: v.text(b.body, 'Текст урока', { max: 20000 }),
    video_url: url(b.video_url, 'Ссылка на видео'),
    links: links.map(l => ({ title: v.text(l && l.title, 'Название ссылки', { max: 100 }), url: url(l && l.url, 'Ссылка', true) })),
    published: flag(b.published, 0),
  };
}
const FILE_NAMES = ['index.html', 'style.css', 'script.js'];
/** Файлы кода: { 'index.html': '...', 'script.js': '...' }, только разрешённые имена, до 40 000 символов в файле. */
function codeFiles(x, label) {
  if (x === undefined || x === null || x === '') return {};
  if (typeof x !== 'object' || Array.isArray(x)) bad(`${label}: неверный формат`);
  const out = {};
  for (const k of Object.keys(x)) {
    if (!FILE_NAMES.includes(k)) bad(`${label}: файл ${k} не поддерживается`);
    if (typeof x[k] !== 'string') bad(`${label}: неверный формат файла ${k}`);
    if (x[k].length > 40000) bad(`${label}: файл ${k} слишком большой (максимум 40 000 символов)`);
    out[k] = x[k];
  }
  return out;
}
function assignmentBody(b) {
  const kind = b.kind === undefined ? 'text' : v.oneOf(b.kind, ['text', 'code'], 'Тип задания');
  return {
    title: v.text(b.title, 'Название задания', { required: true, max: 150 }),
    description: v.text(b.description, 'Описание', { max: 5000 }),
    due_date: v.date(b.due_date, 'Срок сдачи'),
    max_score: b.max_score === undefined || b.max_score === '' ? 100 : v.int(b.max_score, 'Максимальный балл', { min: 1, max: 1000 }),
    lesson_id: b.lesson_id ? v.id(b.lesson_id, 'Урок') : null,
    published: flag(b.published, 1),
    kind,
    starter: kind === 'code' ? codeFiles(b.starter, 'Заготовка кода') : {},
  };
}
function quizBody(b) {
  const qs = b.questions;
  if (!Array.isArray(qs) || qs.length < 1) bad('Добавьте хотя бы один вопрос');
  if (qs.length > 50) bad('Не более 50 вопросов в тесте');
  return {
    title: v.text(b.title, 'Название теста', { required: true, max: 150 }),
    description: v.text(b.description, 'Описание', { max: 1000 }),
    published: flag(b.published, 0),
    questions: qs.map((q, i) => {
      const n = i + 1;
      if (!q || !Array.isArray(q.options)) bad(`Вопрос ${n}: добавьте варианты ответа`);
      if (q.options.length < 2 || q.options.length > 6) bad(`Вопрос ${n}: от 2 до 6 вариантов ответа`);
      const options = q.options.map((o, k) => v.text(o, `Вопрос ${n}, вариант ${k + 1}`, { required: true, max: 200 }));
      if (new Set(options.map(o => o.toLowerCase())).size !== options.length) bad(`Вопрос ${n}: варианты ответа не должны повторяться`);
      const correct = v.int(q.correct, `Вопрос ${n}: правильный ответ`, { min: 0, max: options.length - 1 });
      return { text: v.text(q.text, `Текст вопроса ${n}`, { required: true, max: 500 }), options, correct };
    }),
  };
}

/* ---------- логины для учеников ---------- */
const TR = { а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'j', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'h', ц: 'c', ч: 'ch', ш: 'sh', щ: 'sh', ъ: '', ы: 'i', ь: '', э: 'e', ю: 'yu', я: 'ya', ў: 'u', қ: 'q', ғ: 'g', ҳ: 'h' };
const slug = s => [...String(s).toLowerCase()].map(ch => (ch in TR ? TR[ch] : ch)).join('').replace(/[^a-z0-9]/g, '');
const PW_CHARS = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const genPassword = (n = 8) => Array.from({ length: n }, () => PW_CHARS[crypto.randomInt(PW_CHARS.length)]).join('');

function mountLms(app, { db, cfg, adminAuth }) {
  const sign = (role, id, tv) => jwt.sign({ r: role, sub: id, tv }, cfg.jwtSecret, { expiresIn: '12h', audience: 'lms' });
  const setCookie = (res, token) => res.cookie(COOKIE, token, { httpOnly: true, sameSite: 'strict', secure: !!cfg.cookieSecure, maxAge: 12 * 3600 * 1000, path: '/' });
  const DUMMY = bcrypt.hashSync('dummy-password-for-timing', 10);
  const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, limit: cfg.loginLimit || 10, standardHeaders: true, legacyHeaders: false,
    message: { error: 'Слишком много попыток входа. Попробуйте через 15 минут' },
  });

  const lmsAuth = (...roles) => async (req, res, next) => {
    const t = req.cookies && req.cookies[COOKIE];
    if (!t) return res.status(401).json({ error: 'Требуется вход' });
    let p;
    try { p = jwt.verify(t, cfg.jwtSecret, { audience: 'lms' }); } catch (e) { return res.status(401).json(STALE); }
    if (roles.length && !roles.includes(p.r)) return res.status(403).json({ error: 'Нет доступа' });
    if (p.r === 'teacher') {
      const u = await db.one('SELECT id, full_name, token_version, status FROM teachers WHERE id = ?', p.sub);
      if (!u || u.status !== 'active' || u.token_version !== p.tv) return res.status(401).json(STALE);
      req.user = { role: 'teacher', id: u.id, name: u.full_name };
    } else if (p.r === 'student') {
      const u = await db.one('SELECT a.token_version AS tv, s.id, s.full_name, s.status FROM student_accounts a JOIN students s ON s.id = a.student_id WHERE a.student_id = ?', p.sub);
      if (!u || u.status !== 'active' || u.tv !== p.tv) return res.status(401).json(STALE);
      req.user = { role: 'student', id: u.id, name: u.full_name };
    } else return res.status(401).json(STALE);
    next();
  };
  const T = lmsAuth('teacher'), S = lmsAuth('student'), ANY = lmsAuth();
  const noStore = (req, res, next) => { res.set('Cache-Control', 'no-store'); next(); };
  app.use('/api/lms', noStore);

  /* ================= вход, выход, пароль ================= */
  app.post('/api/lms/login', loginLimiter, async (req, res) => {
    const b = req.body || {};
    const lg = typeof b.login === 'string' ? b.login.trim() : '';
    const pw = typeof b.password === 'string' ? b.password : '';
    let role = null, u = null;
    if (lg) {
      u = await db.one('SELECT * FROM teachers WHERE login = ?', lg);
      if (u) role = 'teacher';
      else {
        u = await db.one('SELECT a.*, s.status AS s_status, s.full_name FROM student_accounts a JOIN students s ON s.id = a.student_id WHERE a.login = ?', lg);
        if (u) role = 'student';
      }
    }
    const ok = (await bcrypt.compare(pw, u ? u.password_hash : DUMMY)) && !!u;
    if (!ok) bad('Неверный логин или пароль', 401);
    if ((role === 'teacher' && u.status !== 'active') || (role === 'student' && u.s_status !== 'active')) bad('Доступ закрыт. Обратитесь к администратору', 403);
    const id = role === 'teacher' ? u.id : u.student_id;
    setCookie(res, sign(role, id, u.token_version));
    res.json({ role, id, name: u.full_name });
  });
  app.post('/api/lms/logout', (req, res) => { res.clearCookie(COOKIE, { path: '/' }); res.json({ ok: true }); });
  app.get('/api/lms/me', ANY, (req, res) => res.json(req.user));
  app.post('/api/lms/password', ANY, async (req, res) => {
    const b = req.body || {};
    const isT = req.user.role === 'teacher';
    const cur = isT ? await db.one('SELECT * FROM teachers WHERE id = ?', req.user.id) : await db.one('SELECT * FROM student_accounts WHERE student_id = ?', req.user.id);
    if (typeof b.old_password !== 'string' || !(await bcrypt.compare(b.old_password, cur.password_hash))) bad('Текущий пароль неверный');
    const np = password(b.new_password, 'Новый пароль');
    const hash = await bcrypt.hash(np, 10);
    if (isT) await db.run('UPDATE teachers SET password_hash = ?, token_version = token_version + 1 WHERE id = ?', hash, cur.id);
    else await db.run('UPDATE student_accounts SET password_hash = ?, token_version = token_version + 1 WHERE student_id = ?', hash, cur.student_id);
    setCookie(res, sign(req.user.role, req.user.id, cur.token_version + 1));
    res.json({ ok: true });
  });

  /* ================= помощники ================= */
  const roster = gid => db.all(
    `SELECT s.id, s.full_name, s.phone FROM enrollments e JOIN students s ON s.id = e.student_id
     WHERE e.group_id = ? AND e.left_at IS NULL AND s.status = 'active' ORDER BY s.full_name`, gid);
  const teacherGroup = async (req, gid) => (await db.one(
    'SELECT g.* FROM study_groups g JOIN group_teachers t ON t.group_id = g.id WHERE g.id = ? AND t.teacher_id = ?', v.id(gid, 'Группа'), req.user.id)) || bad('Группа не найдена', 404);
  const own = table => async (req, id) => (await db.one(
    `SELECT x.* FROM ${table} x JOIN group_teachers t ON t.group_id = x.group_id WHERE x.id = ? AND t.teacher_id = ?`, v.id(id, 'Запись'), req.user.id)) || bad('Не найдено', 404);
  const ownLesson = own('lessons'), ownAssignment = own('assignments'), ownQuiz = own('quizzes');
  const ownSubmission = async (req, id) => (await db.one(
    `SELECT s.*, a.max_score, a.group_id FROM submissions s JOIN assignments a ON a.id = s.assignment_id
     JOIN group_teachers t ON t.group_id = a.group_id WHERE s.id = ? AND t.teacher_id = ?`, v.id(id, 'Работа'), req.user.id)) || bad('Работа не найдена', 404);

  const studentGroups = sid => db.all(
    `SELECT g.* FROM study_groups g JOIN enrollments e ON e.group_id = g.id
     WHERE e.student_id = ? AND e.left_at IS NULL AND g.status = 'active' ORDER BY g.name`, sid);
  const studentGroup = async (req, gid) => (await db.one(
    `SELECT g.* FROM study_groups g JOIN enrollments e ON e.group_id = g.id
     WHERE g.id = ? AND e.student_id = ? AND e.left_at IS NULL AND g.status = 'active'`, v.id(gid, 'Курс'), req.user.id)) || bad('Курс не найден', 404);
  // Ресурс группы, доступный ученику: опубликован и ученик сейчас зачислен в активную группу
  const visible = table => async (req, id) => (await db.one(
    `SELECT x.* FROM ${table} x JOIN enrollments e ON e.group_id = x.group_id JOIN study_groups g ON g.id = x.group_id
     WHERE x.id = ? AND x.published = 1 AND e.student_id = ? AND e.left_at IS NULL AND g.status = 'active'`, v.id(id, 'Запись'), req.user.id)) || bad('Не найдено', 404);
  const visLesson = visible('lessons'), visAssignment = visible('assignments'), visQuiz = visible('quizzes');
  const teacherNames = async g => {
    const r = await db.all('SELECT t.full_name FROM teachers t JOIN group_teachers gt ON gt.teacher_id = t.id WHERE gt.group_id = ? ORDER BY t.full_name', g.id);
    return r.length ? r.map(x => x.full_name) : (g.teacher ? [g.teacher] : []);
  };
  const lessonOut = l => ({ ...l, links: parseJson(l.links, []) });

  /* ================= преподаватель ================= */
  app.get('/api/lms/teacher/groups', T, async (req, res) => {
    const gs = await db.all('SELECT g.* FROM study_groups g JOIN group_teachers t ON t.group_id = g.id WHERE t.teacher_id = ? ORDER BY g.status, g.name', req.user.id);
    const groups = await Promise.all(gs.map(async g => {
      const [st, ls, pend] = await Promise.all([
        db.one("SELECT COUNT(*) AS n FROM enrollments e JOIN students s ON s.id = e.student_id WHERE e.group_id = ? AND e.left_at IS NULL AND s.status = 'active'", g.id),
        db.one('SELECT COUNT(*) AS n FROM lessons WHERE group_id = ?', g.id),
        db.one("SELECT COUNT(*) AS n FROM submissions s JOIN assignments a ON a.id = s.assignment_id WHERE a.group_id = ? AND s.status = 'submitted'", g.id),
      ]);
      return { ...groupRow(g), students: st.n, lessons: ls.n, to_check: pend.n };
    }));
    res.json({ groups, today: today() });
  });

  app.get('/api/lms/teacher/groups/:gid', T, async (req, res) => {
    const g = await teacherGroup(req, req.params.gid);
    const [students, lessons, assignments, quizzes] = await Promise.all([
      roster(g.id),
      db.all('SELECT * FROM lessons WHERE group_id = ? ORDER BY position, created_at', g.id),
      db.all(`SELECT a.*,
        (SELECT COUNT(*) FROM submissions s WHERE s.assignment_id = a.id) AS submitted,
        (SELECT COUNT(*) FROM submissions s WHERE s.assignment_id = a.id AND s.status = 'graded') AS graded,
        (SELECT COUNT(*) FROM submissions s WHERE s.assignment_id = a.id AND s.status = 'submitted') AS to_check
        FROM assignments a WHERE a.group_id = ? ORDER BY a.created_at DESC`, g.id),
      db.all(`SELECT q.*, (SELECT COUNT(*) FROM quiz_questions x WHERE x.quiz_id = q.id) AS questions,
        (SELECT COUNT(DISTINCT t.student_id) FROM quiz_attempts t WHERE t.quiz_id = q.id) AS takers
        FROM quizzes q WHERE q.group_id = ? ORDER BY q.created_at DESC`, g.id),
    ]);
    res.json({ group: groupRow(g), students, lessons: lessons.map(lessonOut), assignments: assignments.map(x => ({ ...x, starter: parseJson(x.starter, {}) })), quizzes, today: today() });
  });

  // Журнал: оценки и прогресс всех учеников группы
  app.get('/api/lms/teacher/groups/:gid/journal', T, async (req, res) => {
    const g = await teacherGroup(req, req.params.gid);
    const [students, assignments, quizzes, subs, best, done, total, att] = await Promise.all([
      roster(g.id),
      db.all('SELECT id, title, max_score, due_date FROM assignments WHERE group_id = ? AND published = 1 ORDER BY created_at', g.id),
      db.all('SELECT id, title FROM quizzes WHERE group_id = ? AND published = 1 ORDER BY created_at', g.id),
      db.all('SELECT s.assignment_id, s.student_id, s.status, s.score FROM submissions s JOIN assignments a ON a.id = s.assignment_id WHERE a.group_id = ?', g.id),
      db.all('SELECT t.quiz_id, t.student_id, MAX(t.score) AS score, MAX(t.total) AS total FROM quiz_attempts t JOIN quizzes q ON q.id = t.quiz_id WHERE q.group_id = ? GROUP BY t.quiz_id, t.student_id', g.id),
      db.all('SELECT p.student_id, COUNT(*) AS n FROM lesson_progress p JOIN lessons l ON l.id = p.lesson_id WHERE l.group_id = ? AND l.published = 1 GROUP BY p.student_id', g.id),
      db.one('SELECT COUNT(*) AS n FROM lessons WHERE group_id = ? AND published = 1', g.id),
      db.all('SELECT student_id, status, COUNT(*) AS n FROM attendance WHERE group_id = ? GROUP BY student_id, status', g.id),
    ]);
    res.json({ students, assignments, quizzes, submissions: subs, quiz_best: best, lessons_done: done, lessons_total: total.n, attendance: att });
  });

  /* --- уроки --- */
  app.post('/api/lms/teacher/groups/:gid/lessons', T, async (req, res) => {
    const g = await teacherGroup(req, req.params.gid);
    const l = lessonBody(req.body || {});
    const pos = (await db.one('SELECT COALESCE(MAX(position), 0) AS m FROM lessons WHERE group_id = ?', g.id)).m + 1;
    const id = uid(), now = Date.now();
    await db.run('INSERT INTO lessons (id, group_id, title, module, body, video_url, links, position, published, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)',
      id, g.id, l.title, l.module, l.body, l.video_url, JSON.stringify(l.links), pos, l.published, now, now);
    res.status(201).json({ id });
  });
  app.put('/api/lms/teacher/lessons/:id', T, async (req, res) => {
    const cur = await ownLesson(req, req.params.id);
    const l = lessonBody(req.body || {});
    if ((req.body || {}).module === undefined) l.module = cur.module; // «Скрыть/Опубликовать» шлёт тело без модуля — не стираем его
    await db.run('UPDATE lessons SET title = ?, module = ?, body = ?, video_url = ?, links = ?, published = ?, updated_at = ? WHERE id = ?',
      l.title, l.module, l.body, l.video_url, JSON.stringify(l.links), l.published, Date.now(), cur.id);
    res.json({ ok: true });
  });
  app.post('/api/lms/teacher/lessons/:id/move', T, async (req, res) => {
    const cur = await ownLesson(req, req.params.id);
    const dir = v.oneOf((req.body || {}).dir, [-1, 1], 'Направление');
    const all = await db.all('SELECT id FROM lessons WHERE group_id = ? ORDER BY position, created_at', cur.group_id);
    const i = all.findIndex(x => x.id === cur.id), j = i + dir;
    if (j >= 0 && j < all.length) {
      [all[i], all[j]] = [all[j], all[i]];
      await db.batch(all.map((x, k) => ['UPDATE lessons SET position = ? WHERE id = ?', k + 1, x.id]));
    }
    res.json({ ok: true });
  });
  app.delete('/api/lms/teacher/lessons/:id', T, async (req, res) => {
    const cur = await ownLesson(req, req.params.id);
    await db.run('DELETE FROM lessons WHERE id = ?', cur.id);
    res.json({ ok: true });
  });

  /* --- задания --- */
  async function checkLesson(g, lessonId) {
    if (!lessonId) return null;
    const l = await db.one('SELECT id FROM lessons WHERE id = ? AND group_id = ?', lessonId, g.id);
    return l ? l.id : bad('Урок не найден в этой группе');
  }
  app.post('/api/lms/teacher/groups/:gid/assignments', T, async (req, res) => {
    const g = await teacherGroup(req, req.params.gid);
    const a = assignmentBody(req.body || {});
    if (g.strict_deadline && !a.due_date) bad('В этой группе у каждого задания должен быть срок сдачи (дедлайн)');
    a.lesson_id = await checkLesson(g, a.lesson_id);
    const id = uid();
    await db.run('INSERT INTO assignments (id, group_id, lesson_id, title, description, due_date, max_score, published, created_at, kind, starter) VALUES (?,?,?,?,?,?,?,?,?,?,?)',
      id, g.id, a.lesson_id, a.title, a.description, a.due_date, a.max_score, a.published, Date.now(), a.kind, a.kind === 'code' ? JSON.stringify(a.starter) : '');
    res.status(201).json({ id });
  });
  app.put('/api/lms/teacher/assignments/:id', T, async (req, res) => {
    const cur = await ownAssignment(req, req.params.id);
    const a = assignmentBody(req.body || {});
    const grp = await db.one('SELECT strict_deadline FROM study_groups WHERE id = ?', cur.group_id);
    if (grp && grp.strict_deadline && !a.due_date) bad('В этой группе у каждого задания должен быть срок сдачи (дедлайн)');
    a.lesson_id = await checkLesson({ id: cur.group_id }, a.lesson_id);
    const over = await db.one("SELECT COUNT(*) AS n FROM submissions WHERE assignment_id = ? AND score > ?", cur.id, a.max_score);
    if (over.n) bad('Нельзя поставить максимум ниже уже выставленных оценок');
    await db.run('UPDATE assignments SET lesson_id = ?, title = ?, description = ?, due_date = ?, max_score = ?, published = ?, kind = ?, starter = ? WHERE id = ?',
      a.lesson_id, a.title, a.description, a.due_date, a.max_score, a.published, a.kind, a.kind === 'code' ? JSON.stringify(a.starter) : '', cur.id);
    res.json({ ok: true });
  });
  app.delete('/api/lms/teacher/assignments/:id', T, async (req, res) => {
    const cur = await ownAssignment(req, req.params.id);
    await db.run('DELETE FROM assignments WHERE id = ?', cur.id);
    res.json({ ok: true });
  });
  app.get('/api/lms/teacher/assignments/:id/submissions', T, async (req, res) => {
    const a = await ownAssignment(req, req.params.id);
    const rows = await db.all(
      `SELECT st.id AS student_id, st.full_name, s.id, s.text, s.link, s.files, s.status, s.score, s.feedback, s.submitted_at, s.graded_at
       FROM enrollments e JOIN students st ON st.id = e.student_id
       LEFT JOIN submissions s ON s.student_id = st.id AND s.assignment_id = ?
       WHERE e.group_id = ? AND e.left_at IS NULL AND st.status = 'active' ORDER BY st.full_name`, a.id, a.group_id);
    res.json({ assignment: { ...a, starter: parseJson(a.starter, {}) }, rows: rows.map(r => ({ ...r, files: parseJson(r.files, {}) })), today: today() });
  });
  app.patch('/api/lms/teacher/submissions/:id', T, async (req, res) => {
    const s = await ownSubmission(req, req.params.id);
    const b = req.body || {};
    const status = v.oneOf(b.status, ['graded', 'returned'], 'Статус');
    const feedback = v.text(b.feedback, 'Комментарий', { max: 2000 });
    if (status === 'graded') {
      const score = v.int(b.score, 'Оценка', { min: 0, max: s.max_score });
      await db.run("UPDATE submissions SET status = 'graded', score = ?, feedback = ?, graded_at = ? WHERE id = ?", score, feedback, Date.now(), s.id);
      const rules = await getRules(db);
      await settle(db, { sid: s.student_id, gid: s.group_id, prefix: 'asg:' + s.id, points: score, coins: Math.floor(score / 10) * rules.task_coins_per_10, reason: 'Оценка за задание' });
    } else {
      if (!feedback) bad('Напишите, что нужно исправить');
      await db.run("UPDATE submissions SET status = 'returned', score = NULL, feedback = ?, graded_at = ? WHERE id = ?", feedback, Date.now(), s.id);
      await settle(db, { sid: s.student_id, gid: s.group_id, prefix: 'asg:' + s.id, points: 0, coins: 0, reason: 'Задание возвращено на доработку' });
    }
    res.json({ ok: true });
  });

  /* --- тесты --- */
  const insertQuestions = (qid, qs) => qs.map((q, i) => ['INSERT INTO quiz_questions (id, quiz_id, position, text, options, correct) VALUES (?,?,?,?,?,?)', uid(), qid, i + 1, q.text, JSON.stringify(q.options), q.correct]);
  app.post('/api/lms/teacher/groups/:gid/quizzes', T, async (req, res) => {
    const g = await teacherGroup(req, req.params.gid);
    const q = quizBody(req.body || {});
    const id = uid();
    await db.batch([['INSERT INTO quizzes (id, group_id, title, description, published, created_at) VALUES (?,?,?,?,?,?)', id, g.id, q.title, q.description, q.published, Date.now()], ...insertQuestions(id, q.questions)]);
    res.status(201).json({ id });
  });
  app.get('/api/lms/teacher/quizzes/:id', T, async (req, res) => {
    const q = await ownQuiz(req, req.params.id);
    const qs = await db.all('SELECT id, text, options, correct FROM quiz_questions WHERE quiz_id = ? ORDER BY position', q.id);
    res.json({ quiz: q, questions: qs.map(x => ({ ...x, options: parseJson(x.options, []) })) });
  });
  app.put('/api/lms/teacher/quizzes/:id', T, async (req, res) => {
    const cur = await ownQuiz(req, req.params.id);
    const q = quizBody(req.body || {});
    await db.batch([
      ['UPDATE quizzes SET title = ?, description = ?, published = ? WHERE id = ?', q.title, q.description, q.published, cur.id],
      ['DELETE FROM quiz_questions WHERE quiz_id = ?', cur.id],
      ...insertQuestions(cur.id, q.questions),
    ]);
    res.json({ ok: true });
  });
  app.delete('/api/lms/teacher/quizzes/:id', T, async (req, res) => {
    const cur = await ownQuiz(req, req.params.id);
    await db.run('DELETE FROM quizzes WHERE id = ?', cur.id);
    res.json({ ok: true });
  });
  app.get('/api/lms/teacher/quizzes/:id/results', T, async (req, res) => {
    const q = await ownQuiz(req, req.params.id);
    const rows = await db.all(
      `SELECT st.id AS student_id, st.full_name,
        (SELECT COUNT(*) FROM quiz_attempts t WHERE t.quiz_id = ? AND t.student_id = st.id) AS attempts,
        (SELECT MAX(t.score) FROM quiz_attempts t WHERE t.quiz_id = ? AND t.student_id = st.id) AS best,
        (SELECT MAX(t.total) FROM quiz_attempts t WHERE t.quiz_id = ? AND t.student_id = st.id) AS total,
        (SELECT MAX(t.created_at) FROM quiz_attempts t WHERE t.quiz_id = ? AND t.student_id = st.id) AS last_at
       FROM enrollments e JOIN students st ON st.id = e.student_id
       WHERE e.group_id = ? AND e.left_at IS NULL AND st.status = 'active' ORDER BY st.full_name`, q.id, q.id, q.id, q.id, q.group_id);
    res.json({ quiz: q, rows });
  });

  /* ================= ученик ================= */
  app.get('/api/lms/student/home', S, async (req, res) => {
    const sid = req.user.id;
    const gs = await studentGroups(sid);
    const groups = await Promise.all(gs.map(async g => {
      const [teachers, total, done, pending] = await Promise.all([
        teacherNames(g),
        db.one('SELECT COUNT(*) AS n FROM lessons WHERE group_id = ? AND published = 1', g.id),
        db.one('SELECT COUNT(*) AS n FROM lesson_progress p JOIN lessons l ON l.id = p.lesson_id WHERE l.group_id = ? AND l.published = 1 AND p.student_id = ?', g.id, sid),
        db.all(`SELECT a.id, a.title, a.due_date, s.status FROM assignments a LEFT JOIN submissions s ON s.assignment_id = a.id AND s.student_id = ?
                WHERE a.group_id = ? AND a.published = 1 AND (s.id IS NULL OR s.status = 'returned') ORDER BY (a.due_date = ''), a.due_date`, sid, g.id),
      ]);
      return { ...groupRow(g), teachers, lessons_total: total.n, lessons_done: done.n, pending };
    }));
    res.json({ groups, today: today() });
  });

  app.get('/api/lms/student/groups/:gid', S, async (req, res) => {
    const g = await studentGroup(req, req.params.gid), sid = req.user.id;
    const [teachers, lessons, assignments, quizzes, att] = await Promise.all([
      teacherNames(g),
      db.all(`SELECT l.*, (p.student_id IS NOT NULL) AS done FROM lessons l LEFT JOIN lesson_progress p ON p.lesson_id = l.id AND p.student_id = ?
              WHERE l.group_id = ? AND l.published = 1 ORDER BY l.position, l.created_at`, sid, g.id),
      db.all(`SELECT a.id, a.lesson_id, a.title, a.description, a.due_date, a.max_score, a.kind, a.starter,
                s.status AS sub_status, s.text AS sub_text, s.link AS sub_link, s.files AS sub_files, s.score, s.feedback, s.submitted_at, s.graded_at
              FROM assignments a LEFT JOIN submissions s ON s.assignment_id = a.id AND s.student_id = ?
              WHERE a.group_id = ? AND a.published = 1 ORDER BY a.created_at DESC`, sid, g.id),
      db.all(`SELECT q.id, q.title, q.description,
                (SELECT COUNT(*) FROM quiz_questions x WHERE x.quiz_id = q.id) AS questions,
                (SELECT COUNT(*) FROM quiz_attempts t WHERE t.quiz_id = q.id AND t.student_id = ?) AS attempts,
                (SELECT MAX(t.score) FROM quiz_attempts t WHERE t.quiz_id = q.id AND t.student_id = ?) AS best,
                (SELECT MAX(t.total) FROM quiz_attempts t WHERE t.quiz_id = q.id AND t.student_id = ?) AS total
              FROM quizzes q WHERE q.group_id = ? AND q.published = 1 ORDER BY q.created_at DESC`, sid, sid, sid, g.id),
      db.all('SELECT status, COUNT(*) AS n FROM attendance WHERE group_id = ? AND student_id = ? GROUP BY status', g.id, sid),
    ]);
    const attendance = { present: 0, late: 0, absent: 0 };
    att.forEach(r => { attendance[r.status] = r.n; });
    res.json({
      group: { ...groupRow(g), teachers }, today: today(), attendance, rules: await getRules(db),
      lessons: lessons.map(l => ({ ...lessonOut(l), done: !!l.done })), assignments: assignments.map(a => ({ ...a, strict: !!g.strict_deadline, closed: !!(g.strict_deadline && a.due_date && today() > a.due_date), starter: parseJson(a.starter, {}), sub_files: parseJson(a.sub_files, {}) })), quizzes: quizzes.filter(q => q.questions > 0),
    });
  });

  app.post('/api/lms/student/lessons/:id/done', S, async (req, res) => {
    const l = await visLesson(req, req.params.id);
    if ((req.body || {}).done === false) await db.run('DELETE FROM lesson_progress WHERE student_id = ? AND lesson_id = ?', req.user.id, l.id);
    else await db.run('INSERT OR IGNORE INTO lesson_progress (student_id, lesson_id, done_at) VALUES (?,?,?)', req.user.id, l.id, Date.now());
    let reward = { points: 0, coins: 0 };
    if ((req.body || {}).done !== false) {
      const rules = await getRules(db);
      // ref «lesson:id» — повторное нажатие или «отменить и снова пройти» баллы не дублирует
      if (await grant(db, { sid: req.user.id, gid: l.group_id, points: rules.lesson_points, coins: rules.lesson_coins, reason: 'Пройден урок', ref: 'lesson:' + l.id })) reward = { points: rules.lesson_points, coins: rules.lesson_coins };
    }
    res.json({ ok: true, reward });
  });

  app.post('/api/lms/student/assignments/:id/submit', S, async (req, res) => {
    const a = await visAssignment(req, req.params.id), b = req.body || {};
    const grp = await db.one('SELECT strict_deadline FROM study_groups WHERE id = ?', a.group_id);
    // строгий дедлайн (Senior-группы): сдавать можно до конца дня срока, потом приём закрыт — срок может продлить преподаватель
    if (grp && grp.strict_deadline && a.due_date && today() > a.due_date) bad('Срок сдачи прошёл, приём работ закрыт. Если нужно сдать позже — напишите преподавателю', 409);
    let text = '', link = '', files = '';
    if (a.kind === 'code') {
      const f = codeFiles(b.files, 'Код');
      if (!(f['index.html'] || '').trim()) bad('Файл index.html пустой: напиши код перед отправкой');
      files = JSON.stringify(f);
    } else {
      text = v.text(b.text, 'Ответ', { max: 5000 }); link = url(b.link, 'Ссылка на работу');
      if (!text && !link) bad('Напишите ответ или приложите ссылку на работу');
    }
    const cur = await db.one('SELECT * FROM submissions WHERE assignment_id = ? AND student_id = ?', a.id, req.user.id);
    if (cur && cur.status === 'graded') bad('Работа уже проверена, изменить её нельзя', 409);
    const now = Date.now();
    if (cur) await db.run("UPDATE submissions SET text = ?, link = ?, files = ?, status = 'submitted', submitted_at = ? WHERE id = ?", text, link, files, now, cur.id);
    else await db.run("INSERT INTO submissions (id, assignment_id, student_id, text, link, files, status, score, feedback, submitted_at, graded_at) VALUES (?,?,?,?,?,?,'submitted',NULL,'',?,NULL)", uid(), a.id, req.user.id, text, link, files, now);
    res.status(cur ? 200 : 201).json({ ok: true });
  });

  app.get('/api/lms/student/quizzes/:id', S, async (req, res) => {
    const q = await visQuiz(req, req.params.id);
    const qs = await db.all('SELECT id, text, options FROM quiz_questions WHERE quiz_id = ? ORDER BY position', q.id);
    if (!qs.length) bad('В тесте пока нет вопросов', 404);
    res.json({ quiz: { id: q.id, title: q.title, description: q.description }, questions: qs.map(x => ({ ...x, options: parseJson(x.options, []) })) });
  });
  // Проверка одного ответа по ходу теста (режим «сердечки»). Итоговая оценка и баллы считаются только в /attempt.
  app.post('/api/lms/student/quizzes/:id/check', S, async (req, res) => {
    const q = await visQuiz(req, req.params.id), b = req.body || {};
    const qs = await db.one('SELECT id, options, correct FROM quiz_questions WHERE id = ? AND quiz_id = ?', v.id(b.question_id, 'Вопрос'), q.id) || bad('Вопрос не найден', 404);
    const n = parseJson(qs.options, []).length;
    const choice = v.int(b.choice, 'Ответ', { min: 0, max: n - 1 });
    res.json({ correct: choice === qs.correct, right: qs.correct });
  });
  app.post('/api/lms/student/quizzes/:id/attempt', S, async (req, res) => {
    const q = await visQuiz(req, req.params.id);
    const qs = await db.all('SELECT id, options, correct FROM quiz_questions WHERE quiz_id = ? ORDER BY position', q.id);
    const answers = (req.body || {}).answers;
    if (!qs.length) bad('В тесте пока нет вопросов', 404);
    if (!Array.isArray(answers) || answers.length !== qs.length) bad('Неверный формат ответов');
    const chosen = answers.map((a, i) => (Number.isInteger(a) && a >= 0 && a < parseJson(qs[i].options, []).length ? a : null));
    const review = qs.map((x, i) => ({ chosen: chosen[i], correct: x.correct, ok: chosen[i] === x.correct }));
    const score = review.filter(r => r.ok).length;
    const prev = await db.one('SELECT MAX(score) AS best FROM quiz_attempts WHERE quiz_id = ? AND student_id = ?', q.id, req.user.id);
    const aid = uid();
    await db.run('INSERT INTO quiz_attempts (id, quiz_id, student_id, answers, score, total, created_at) VALUES (?,?,?,?,?,?,?)', aid, q.id, req.user.id, JSON.stringify(chosen), score, qs.length, Date.now());
    // баллы только за улучшение лучшего результата: повторные прохождения не накручивают счёт
    const gain = Math.max(0, score - (prev && prev.best != null ? prev.best : 0));
    const rules = await getRules(db), reward = { points: gain * rules.quiz_points, coins: gain * rules.quiz_coins };
    if (gain) await grant(db, { sid: req.user.id, gid: q.group_id, ...reward, reason: 'Тест: ' + q.title.slice(0, 60), ref: 'quiz:' + q.id + ':' + aid });
    res.status(201).json({ score, total: qs.length, review, reward });
  });

  // Все оценки ученика по всем курсам
  app.get('/api/lms/student/grades', S, async (req, res) => {
    const sid = req.user.id;
    const gs = await studentGroups(sid);
    const courses = await Promise.all(gs.map(async g => {
      const [assignments, quizzes, att] = await Promise.all([
        db.all(`SELECT a.id, a.title, a.max_score, a.due_date, s.status, s.score, s.feedback FROM assignments a
                LEFT JOIN submissions s ON s.assignment_id = a.id AND s.student_id = ? WHERE a.group_id = ? AND a.published = 1 ORDER BY a.created_at`, sid, g.id),
        db.all(`SELECT q.id, q.title, MAX(t.score) AS best, MAX(t.total) AS total, COUNT(t.id) AS attempts FROM quizzes q
                LEFT JOIN quiz_attempts t ON t.quiz_id = q.id AND t.student_id = ? WHERE q.group_id = ? AND q.published = 1 GROUP BY q.id ORDER BY q.created_at`, sid, g.id),
        db.all('SELECT status, COUNT(*) AS n FROM attendance WHERE group_id = ? AND student_id = ? GROUP BY status', g.id, sid),
      ]);
      const attendance = { present: 0, late: 0, absent: 0 };
      att.forEach(r => { attendance[r.status] = r.n; });
      return { id: g.id, name: g.name, course: g.course, assignments, quizzes, attendance };
    }));
    res.json({ courses, today: today() });
  });

  /* ================= администратор: доступы ================= */
  const loginTaken = async (lg, { teacherId, studentId } = {}) => {
    const t = await db.one('SELECT id FROM teachers WHERE login = ?', lg);
    if (t && t.id !== teacherId) return true;
    const s = await db.one('SELECT student_id FROM student_accounts WHERE login = ?', lg);
    return !!(s && s.student_id !== studentId);
  };
  const getTeacher = async id => (await db.one('SELECT * FROM teachers WHERE id = ?', v.id(id, 'Преподаватель'))) || bad('Преподаватель не найден', 404);

  app.post('/api/teachers', adminAuth, async (req, res) => {
    const b = req.body || {};
    const full_name = v.name(b.full_name, 'ФИО', { min: 3 }), lg = login(b.login), pw = password(b.password);
    if (await loginTaken(lg)) bad('Такой логин уже занят', 409);
    const id = uid();
    await db.run("INSERT INTO teachers (id, full_name, login, password_hash, token_version, status, created_at) VALUES (?,?,?,?,0,'active',?)", id, full_name, lg, await bcrypt.hash(pw, 10), Date.now());
    res.status(201).json({ id });
  });
  app.put('/api/teachers/:id', adminAuth, async (req, res) => {
    const cur = await getTeacher(req.params.id), b = req.body || {};
    const full_name = v.name(b.full_name, 'ФИО', { min: 3 });
    const status = b.status === undefined ? cur.status : v.oneOf(b.status, ['active', 'disabled'], 'Статус');
    const lg = b.login === undefined ? cur.login : login(b.login);
    if (lg.toLowerCase() !== cur.login.toLowerCase() && await loginTaken(lg, { teacherId: cur.id })) bad('Такой логин уже занят', 409);
    // при отключении или смене логина действующие сессии сбрасываются
    const bump = status !== cur.status || lg !== cur.login ? 1 : 0;
    await db.run('UPDATE teachers SET full_name = ?, login = ?, status = ?, token_version = token_version + ? WHERE id = ?', full_name, lg, status, bump, cur.id);
    res.json({ ok: true });
  });
  app.post('/api/teachers/:id/password', adminAuth, async (req, res) => {
    const cur = await getTeacher(req.params.id);
    await db.run('UPDATE teachers SET password_hash = ?, token_version = token_version + 1 WHERE id = ?', await bcrypt.hash(password((req.body || {}).password), 10), cur.id);
    res.json({ ok: true });
  });
  app.delete('/api/teachers/:id', adminAuth, async (req, res) => {
    const cur = await getTeacher(req.params.id);
    await db.run('DELETE FROM teachers WHERE id = ?', cur.id);
    res.json({ ok: true });
  });
  app.put('/api/groups/:id/teachers', adminAuth, async (req, res) => {
    const g = await db.one('SELECT id FROM study_groups WHERE id = ?', v.id(req.params.id, 'Группа')) || bad('Группа не найдена', 404);
    const ids = (req.body || {}).teacher_ids;
    if (!Array.isArray(ids) || ids.length > 20) bad('Неверный список преподавателей');
    const uniq = [...new Set(ids.map(x => v.id(x, 'Преподаватель')))];
    for (const t of uniq) if (!(await db.one('SELECT id FROM teachers WHERE id = ?', t))) bad('Преподаватель не найден', 404);
    await db.batch([['DELETE FROM group_teachers WHERE group_id = ?', g.id], ...uniq.map(t => ['INSERT INTO group_teachers (group_id, teacher_id) VALUES (?,?)', g.id, t])]);
    res.json({ ok: true });
  });

  const getStudentRow = async id => (await db.one('SELECT * FROM students WHERE id = ?', v.id(id, 'Ученик'))) || bad('Ученик не найден', 404);
  app.post('/api/students/:id/account', adminAuth, async (req, res) => {
    const s = await getStudentRow(req.params.id), b = req.body || {};
    const cur = await db.one('SELECT * FROM student_accounts WHERE student_id = ?', s.id);
    const lg = login(b.login);
    if (await loginTaken(lg, { studentId: s.id })) bad('Такой логин уже занят', 409);
    if (!cur) {
      await db.run('INSERT INTO student_accounts (student_id, login, password_hash, token_version, created_at) VALUES (?,?,?,0,?)', s.id, lg, await bcrypt.hash(password(b.password), 10), Date.now());
    } else if (b.password) {
      await db.run('UPDATE student_accounts SET login = ?, password_hash = ?, token_version = token_version + 1 WHERE student_id = ?', lg, await bcrypt.hash(password(b.password), 10), s.id);
    } else {
      await db.run('UPDATE student_accounts SET login = ?, token_version = token_version + ? WHERE student_id = ?', lg, lg !== cur.login ? 1 : 0, s.id);
    }
    res.status(cur ? 200 : 201).json({ login: lg });
  });
  app.delete('/api/students/:id/account', adminAuth, async (req, res) => {
    const s = await getStudentRow(req.params.id);
    const r = await db.run('DELETE FROM student_accounts WHERE student_id = ?', s.id);
    if (!r.changes) bad('Доступа у ученика нет', 404);
    res.json({ ok: true });
  });
  // Массово: доступы для всех учеников группы, у кого их ещё нет. Пароли показываются один раз.
  app.post('/api/groups/:id/accounts', adminAuth, async (req, res) => {
    const g = await db.one('SELECT id FROM study_groups WHERE id = ?', v.id(req.params.id, 'Группа')) || bad('Группа не найдена', 404);
    const members = (await roster(g.id));
    const have = new Set((await db.all('SELECT student_id FROM student_accounts')).map(a => a.student_id));
    const used = new Set([...(await db.all('SELECT login FROM teachers')), ...(await db.all('SELECT login FROM student_accounts'))].map(x => x.login.toLowerCase()));
    const created = [], stmts = [];
    for (const m of members) {
      if (have.has(m.id)) continue;
      const parts = m.full_name.trim().split(/\s+/);
      let base = (slug(parts[0]) + slug(parts[parts.length - 1] || '').slice(0, 1)) || 'student';
      if (base.length < 3) base += 'xyz';
      let lg = base.slice(0, 26);
      while (used.has(lg.toLowerCase())) lg = base.slice(0, 26) + crypto.randomInt(10, 1000);
      used.add(lg.toLowerCase());
      const pw = genPassword();
      stmts.push(['INSERT INTO student_accounts (student_id, login, password_hash, token_version, created_at) VALUES (?,?,?,0,?)', m.id, lg, bcrypt.hashSync(pw, 8), Date.now()]);
      created.push({ student_id: m.id, full_name: m.full_name, login: lg, password: pw });
    }
    if (stmts.length) await db.batch(stmts);
    res.status(201).json({ created });
  });

  mountGame(app, { db, adminAuth, S });
}

/** Данные для /api/bootstrap администратора */
async function adminData(db) {
  const [teachers, group_teachers, accounts] = await Promise.all([
    db.all('SELECT id, full_name, login, status FROM teachers ORDER BY full_name'),
    db.all('SELECT group_id, teacher_id FROM group_teachers'),
    db.all('SELECT student_id, login FROM student_accounts'),
  ]);
  return { teachers, group_teachers, accounts };
}

module.exports = { mountLms, adminData };
