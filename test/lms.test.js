'use strict';
process.env.TZ = process.env.TZ || 'Asia/Tashkent';
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const os = require('os');
const fs = require('fs');
const path = require('path');
const { openDb, localUrl } = require('../server/db');
const { createApp } = require('../server/app');
const { getSecret } = require('../server/boot');

let server, base, db, dir;
const jar = { admin: '', t1: '', t2: '', s1: '', s2: '', s3: '' };
async function call(who, method, url, body) {
  const res = await fetch(base + url, {
    method,
    headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(who && jar[who] ? { Cookie: jar[who] } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const sc = res.headers.get('set-cookie');
  if (sc && who) { const m = sc.match(/(edupanel_token|nextcode_token)=[^;]+/); if (m && res.status < 300) jar[who] = m[0]; }
  let data = null; try { data = await res.json(); } catch (e) { /* пусто */ }
  return { status: res.status, data };
}
const lmsLogin = (who, login, password) => call(who, 'POST', '/api/lms/login', { login, password });
const ids = {};

test.before(async () => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'edupanel-lms-'));
  db = await openDb({ url: localUrl(path.join(dir, 't.db')), file: path.join(dir, 't.db') });
  await db.init();
  await db.run('INSERT INTO admins (id, login, password_hash, role, token_version, created_at) VALUES (?,?,?,?,0,?)', crypto.randomUUID(), 'admin', bcrypt.hashSync('secret1', 10), 'admin', Date.now());
  server = await new Promise(r => { const s = createApp(db, { jwtSecret: await_secret(), loginLimit: 1000 }).listen(0, () => r(s)); });
  base = 'http://127.0.0.1:' + server.address().port;
  function await_secret() { return 'test-secret-' + 'x'.repeat(40); }
  assert.equal((await call('admin', 'POST', '/api/auth/login', { login: 'admin', password: 'secret1' })).status, 200);
  // группа, ученики, преподаватели
  const g = await call('admin', 'POST', '/api/groups', { name: 'Robo-1', course: 'Робототехника', teacher: 'Х', days: [1, 3], time_start: '10:00', time_end: '12:00', price: 500000, start_date: '2026-01-01' });
  ids.g = g.data.id;
  const g2 = await call('admin', 'POST', '/api/groups', { name: 'Other', course: 'Другое', teacher: 'Х', days: [2], time_start: '10:00', time_end: '12:00', price: 1, start_date: '2026-01-01' });
  ids.g2 = g2.data.id;
  for (const [k, name, phone] of [['a', 'Алишер Валиев', '+998 90 111 22 33'], ['b', 'Бобур Каримов', '+998 90 111 22 44'], ['c', 'Сардор Тестов', '+998 90 111 22 55']]) {
    const s = await call('admin', 'POST', '/api/students', { full_name: name, phone });
    assert.equal(s.status, 201, JSON.stringify(s.data));
    ids[k] = s.data.id;
  }
  assert.equal((await call('admin', 'POST', '/api/enrollments', { student_id: ids.a, group_id: ids.g })).status, 201);
  assert.equal((await call('admin', 'POST', '/api/enrollments', { student_id: ids.b, group_id: ids.g })).status, 201);
  assert.equal((await call('admin', 'POST', '/api/enrollments', { student_id: ids.c, group_id: ids.g2 })).status, 201);
});
test.after(() => { server.close(); db.close(); fs.rmSync(dir, { recursive: true, force: true }); });

test('админ: преподаватели и доступы учеников (валидация, уникальность логинов)', async () => {
  assert.equal((await call(null, 'POST', '/api/teachers', {})).status, 401);
  assert.equal((await call('admin', 'POST', '/api/teachers', { full_name: 'Тест', login: 'ab', password: 'secret1' })).status, 400, 'короткий логин');
  assert.equal((await call('admin', 'POST', '/api/teachers', { full_name: 'Азиз Каримов', login: 'bad login', password: 'secret1' })).status, 400, 'пробел в логине');
  assert.equal((await call('admin', 'POST', '/api/teachers', { full_name: 'Азиз Каримов', login: 'aziz', password: '123' })).status, 400, 'короткий пароль');
  const t1 = await call('admin', 'POST', '/api/teachers', { full_name: 'Азиз Каримов', login: 'aziz', password: 'teach123' });
  assert.equal(t1.status, 201); ids.t1 = t1.data.id;
  assert.equal((await call('admin', 'POST', '/api/teachers', { full_name: 'Другой', login: 'AZIZ', password: 'teach123' })).status, 409, 'логин без учёта регистра');
  const t2 = await call('admin', 'POST', '/api/teachers', { full_name: 'Дилноза Юсупова', login: 'dilnoza', password: 'teach123' });
  ids.t2 = t2.data.id;
  assert.equal((await call('admin', 'PUT', `/api/groups/${ids.g}/teachers`, { teacher_ids: [ids.t1] })).status, 200);
  assert.equal((await call('admin', 'PUT', `/api/groups/${ids.g2}/teachers`, { teacher_ids: [ids.t2] })).status, 200);
  assert.equal((await call('admin', 'PUT', `/api/groups/${ids.g}/teachers`, { teacher_ids: ['nope'] })).status, 404);

  assert.equal((await call('admin', 'POST', `/api/students/${ids.a}/account`, { login: 'aziz', password: 'student1' })).status, 409, 'логин занят преподавателем');
  assert.equal((await call('admin', 'POST', `/api/students/${ids.a}/account`, { login: 'alisher', password: 'student1' })).status, 201);
  assert.equal((await call('admin', 'POST', `/api/students/${ids.c}/account`, { login: 'sardor', password: 'student1' })).status, 201);
  const r = await call('admin', 'POST', `/api/groups/${ids.g}/accounts`, {});
  assert.equal(r.status, 201);
  assert.equal(r.data.created.length, 1, 'доступ создан только тому, у кого его нет (Бобур)');
  const c = r.data.created[0];
  assert.equal(c.full_name, 'Бобур Каримов'); assert.match(c.login, /^[a-z0-9]{3,}$/); assert.ok(c.password.length >= 8);
  ids.bobLogin = c.login; ids.bobPass = c.password;
  assert.equal((await call('admin', 'POST', `/api/groups/${ids.g}/accounts`, {})).data.created.length, 0, 'повторно никому');

  const b = (await call('admin', 'GET', '/api/bootstrap')).data;
  assert.equal(b.teachers.length, 2);
  assert.ok(!JSON.stringify(b).includes('password_hash'), 'хэши наружу не уходят');
  assert.equal(b.accounts.length, 3);
});

test('вход в LMS: роли, неверный пароль, админская сессия не подходит', async () => {
  assert.equal((await lmsLogin(null, 'aziz', 'wrong')).status, 401);
  assert.equal((await lmsLogin(null, 'ghost', 'teach123')).status, 401);
  assert.equal((await lmsLogin(null, 'admin', 'secret1')).status, 401, 'админ входит через основную панель');
  const t1 = await lmsLogin('t1', 'aziz', 'teach123'); assert.equal(t1.data.role, 'teacher');
  await lmsLogin('t2', 'dilnoza', 'teach123');
  const s1 = await lmsLogin('s1', 'alisher', 'student1'); assert.equal(s1.data.role, 'student');
  await lmsLogin('s2', ids.bobLogin, ids.bobPass);
  await lmsLogin('s3', 'sardor', 'student1');
  assert.equal((await call('t1', 'GET', '/api/lms/me')).data.name, 'Азиз Каримов');
  // перекрёстный доступ
  assert.equal((await call('s1', 'GET', '/api/lms/teacher/groups')).status, 403);
  assert.equal((await call('t1', 'GET', '/api/lms/student/home')).status, 403);
  assert.equal((await call(null, 'GET', '/api/lms/teacher/groups')).status, 401);
  assert.equal((await call('s1', 'GET', '/api/bootstrap')).status, 401, 'ученик не админ');
  assert.equal((await call('t1', 'POST', '/api/teachers', { full_name: 'Хакер', login: 'hacker', password: 'secret1' })).status, 401, 'преподаватель не админ');
  // админский токен в LMS не работает
  jar.fake = jar.admin.replace('edupanel_token', 'nextcode_token');
  assert.equal((await call('fake', 'GET', '/api/lms/me')).status, 401);
});

test('уроки: черновик не виден ученику, опубликованный виден, чужой преподаватель не имеет доступа', async () => {
  const bad1 = await call('t1', 'POST', `/api/lms/teacher/groups/${ids.g}/lessons`, { title: '' });
  assert.equal(bad1.status, 400);
  assert.equal((await call('t1', 'POST', `/api/lms/teacher/groups/${ids.g}/lessons`, { title: 'X', video_url: 'javascript:alert(1)' })).status, 400, 'опасная ссылка');
  const l1 = await call('t1', 'POST', `/api/lms/teacher/groups/${ids.g}/lessons`, { title: 'Знакомство с Arduino', body: 'Текст', video_url: 'https://youtu.be/abc', links: [{ title: 'Схема', url: 'example.com/a' }], published: false });
  assert.equal(l1.status, 201); ids.l1 = l1.data.id;
  const l2 = await call('t1', 'POST', `/api/lms/teacher/groups/${ids.g}/lessons`, { title: 'Светодиоды', published: true });
  ids.l2 = l2.data.id;
  // чужая группа и чужой урок
  assert.equal((await call('t2', 'GET', `/api/lms/teacher/groups/${ids.g}`)).status, 404);
  assert.equal((await call('t2', 'PUT', `/api/lms/teacher/lessons/${ids.l1}`, { title: 'Взлом' })).status, 404);
  assert.equal((await call('t2', 'DELETE', `/api/lms/teacher/lessons/${ids.l1}`)).status, 404);
  assert.equal((await call('t2', 'POST', `/api/lms/teacher/groups/${ids.g}/lessons`, { title: 'Взлом' })).status, 404);

  let view = (await call('s1', 'GET', `/api/lms/student/groups/${ids.g}`)).data;
  assert.deepEqual(view.lessons.map(l => l.title), ['Светодиоды'], 'виден только опубликованный');
  assert.equal((await call('s1', 'POST', `/api/lms/student/lessons/${ids.l1}/done`, { done: true })).status, 404, 'черновик недоступен');
  // ученик из другой группы
  assert.equal((await call('s3', 'GET', `/api/lms/student/groups/${ids.g}`)).status, 404);
  assert.equal((await call('s3', 'POST', `/api/lms/student/lessons/${ids.l2}/done`, { done: true })).status, 404);

  assert.equal((await call('t1', 'PUT', `/api/lms/teacher/lessons/${ids.l1}`, { title: 'Знакомство с Arduino', body: 'Текст', video_url: 'https://youtu.be/abc', links: [], published: true })).status, 200);
  view = (await call('s1', 'GET', `/api/lms/student/groups/${ids.g}`)).data;
  assert.equal(view.lessons.length, 2);
  assert.equal(view.lessons[0].title, 'Знакомство с Arduino', 'порядок по position');
  // порядок
  assert.equal((await call('t1', 'POST', `/api/lms/teacher/lessons/${ids.l1}/move`, { dir: 1 })).status, 200);
  view = (await call('s1', 'GET', `/api/lms/student/groups/${ids.g}`)).data;
  assert.equal(view.lessons[0].title, 'Светодиоды');
  // прогресс
  assert.equal((await call('s1', 'POST', `/api/lms/student/lessons/${ids.l2}/done`, { done: true })).status, 200);
  assert.equal((await call('s1', 'POST', `/api/lms/student/lessons/${ids.l2}/done`, { done: true })).status, 200, 'повтор не ломает');
  const home = (await call('s1', 'GET', '/api/lms/student/home')).data;
  assert.equal(home.groups[0].lessons_done, 1); assert.equal(home.groups[0].lessons_total, 2);
  assert.equal((await call('s2', 'GET', '/api/lms/student/home')).data.groups[0].lessons_done, 0, 'прогресс у каждого свой');
  await call('s1', 'POST', `/api/lms/student/lessons/${ids.l2}/done`, { done: false });
  assert.equal((await call('s1', 'GET', '/api/lms/student/home')).data.groups[0].lessons_done, 0);
});

test('задания: сдача, проверка, оценка, возврат на доработку', async () => {
  assert.equal((await call('t1', 'POST', `/api/lms/teacher/groups/${ids.g}/assignments`, { title: 'Мигалка', max_score: 0 })).status, 400);
  assert.equal((await call('t1', 'POST', `/api/lms/teacher/groups/${ids.g}/assignments`, { title: 'Мигалка', lesson_id: 'нет-такого' })).status, 400);
  const a = await call('t1', 'POST', `/api/lms/teacher/groups/${ids.g}/assignments`, { title: 'Мигалка', description: 'Собери схему', due_date: '2030-01-01', max_score: 10, published: true });
  assert.equal(a.status, 201); ids.a1 = a.data.id;
  const hidden = await call('t1', 'POST', `/api/lms/teacher/groups/${ids.g}/assignments`, { title: 'Черновик', published: false });
  ids.aHidden = hidden.data.id;

  let view = (await call('s1', 'GET', `/api/lms/student/groups/${ids.g}`)).data;
  assert.deepEqual(view.assignments.map(x => x.title), ['Мигалка'], 'черновик задания скрыт');
  assert.equal((await call('s1', 'POST', `/api/lms/student/assignments/${ids.aHidden}/submit`, { text: 'x' })).status, 404);
  assert.equal((await call('s1', 'POST', `/api/lms/student/assignments/${ids.a1}/submit`, {})).status, 400, 'пустая сдача');
  assert.equal((await call('s3', 'POST', `/api/lms/student/assignments/${ids.a1}/submit`, { text: 'чужой' })).status, 404, 'ученик другой группы');
  assert.equal((await call('s1', 'POST', `/api/lms/student/assignments/${ids.a1}/submit`, { text: 'Готово', link: 'github.com/x/y' })).status, 201);
  assert.equal((await call('s1', 'POST', `/api/lms/student/assignments/${ids.a1}/submit`, { text: 'Готово v2' })).status, 200, 'можно пересдать до проверки');

  const list = (await call('t1', 'GET', `/api/lms/teacher/assignments/${ids.a1}/submissions`)).data;
  assert.equal(list.rows.length, 2, 'видны все ученики группы, в том числе не сдавшие');
  const mine = list.rows.find(r => r.student_id === ids.a), notYet = list.rows.find(r => r.student_id === ids.b);
  assert.equal(mine.status, 'submitted'); assert.equal(mine.text, 'Готово v2'); assert.equal(notYet.status, null);
  assert.equal((await call('t2', 'GET', `/api/lms/teacher/assignments/${ids.a1}/submissions`)).status, 404);
  assert.equal((await call('t2', 'PATCH', `/api/lms/teacher/submissions/${mine.id}`, { status: 'graded', score: 5 })).status, 404, 'чужой преподаватель не оценивает');

  assert.equal((await call('t1', 'PATCH', `/api/lms/teacher/submissions/${mine.id}`, { status: 'graded', score: 11 })).status, 400, 'выше максимума');
  assert.equal((await call('t1', 'PATCH', `/api/lms/teacher/submissions/${mine.id}`, { status: 'graded', score: -1 })).status, 400);
  assert.equal((await call('t1', 'PATCH', `/api/lms/teacher/submissions/${mine.id}`, { status: 'returned', feedback: '' })).status, 400, 'возврат без комментария');
  assert.equal((await call('t1', 'PATCH', `/api/lms/teacher/submissions/${mine.id}`, { status: 'returned', feedback: 'Добавь резистор' })).status, 200);
  view = (await call('s1', 'GET', `/api/lms/student/groups/${ids.g}`)).data;
  assert.equal(view.assignments[0].sub_status, 'returned'); assert.equal(view.assignments[0].feedback, 'Добавь резистор');
  assert.equal((await call('s1', 'GET', '/api/lms/student/home')).data.groups[0].pending.length, 1, 'вернули — снова в «нужно сдать»');
  assert.equal((await call('s1', 'POST', `/api/lms/student/assignments/${ids.a1}/submit`, { text: 'Исправил' })).status, 200);
  assert.equal((await call('t1', 'PATCH', `/api/lms/teacher/submissions/${mine.id}`, { status: 'graded', score: 9, feedback: 'Отлично' })).status, 200);
  assert.equal((await call('s1', 'POST', `/api/lms/student/assignments/${ids.a1}/submit`, { text: 'Хочу поменять' })).status, 409, 'после оценки менять нельзя');
  assert.equal((await call('t1', 'PUT', `/api/lms/teacher/assignments/${ids.a1}`, { title: 'Мигалка', max_score: 5 })).status, 400, 'максимум ниже выставленной оценки');
  view = (await call('s1', 'GET', `/api/lms/student/groups/${ids.g}`)).data;
  assert.equal(view.assignments[0].score, 9);
  const grades = (await call('s1', 'GET', '/api/lms/student/grades')).data;
  assert.equal(grades.courses[0].assignments[0].score, 9);
  // другой ученик не видит чужую работу
  assert.equal((await call('s2', 'GET', `/api/lms/student/groups/${ids.g}`)).data.assignments[0].sub_status, null);
});

test('тесты: ответы скрыты до попытки, подсчёт баллов, результаты', async () => {
  const bad = (qs, extra = {}) => call('t1', 'POST', `/api/lms/teacher/groups/${ids.g}/quizzes`, { title: 'Тест', questions: qs, ...extra });
  assert.equal((await bad([])).status, 400, 'без вопросов');
  assert.equal((await bad([{ text: 'Q', options: ['a'], correct: 0 }])).status, 400, 'один вариант');
  assert.equal((await bad([{ text: 'Q', options: ['a', 'b'], correct: 2 }])).status, 400, 'правильный вне диапазона');
  assert.equal((await bad([{ text: 'Q', options: ['a', 'A'], correct: 0 }])).status, 400, 'повтор вариантов');
  const q = await bad([
    { text: 'Сколько ножек у Arduino Uno в ряду цифровых портов?', options: ['10', '14', '20'], correct: 1 },
    { text: 'Что такое LED?', options: ['Светодиод', 'Резистор'], correct: 0 },
  ], { description: 'Проверь себя', published: true });
  assert.equal(q.status, 201); ids.q1 = q.data.id;
  const draft = await bad([{ text: 'Q', options: ['a', 'b'], correct: 0 }], { title: 'Скрытый', published: false });
  ids.qDraft = draft.data.id;

  const view = (await call('s1', 'GET', `/api/lms/student/groups/${ids.g}`)).data;
  assert.deepEqual(view.quizzes.map(x => x.title), ['Тест'], 'черновик теста скрыт');
  assert.equal((await call('s1', 'GET', `/api/lms/student/quizzes/${ids.qDraft}`)).status, 404);
  const open = await call('s1', 'GET', `/api/lms/student/quizzes/${ids.q1}`);
  assert.equal(open.data.questions.length, 2);
  assert.ok(!JSON.stringify(open.data).includes('correct'), 'правильные ответы ученику не отдаются');
  assert.equal((await call('s3', 'GET', `/api/lms/student/quizzes/${ids.q1}`)).status, 404);
  assert.equal((await call('s1', 'POST', `/api/lms/student/quizzes/${ids.q1}/attempt`, { answers: [1] })).status, 400, 'не все ответы');
  const r1 = await call('s1', 'POST', `/api/lms/student/quizzes/${ids.q1}/attempt`, { answers: [1, 1] });
  assert.equal(r1.status, 201); assert.equal(r1.data.score, 1); assert.equal(r1.data.total, 2);
  assert.deepEqual(r1.data.review.map(x => x.ok), [true, false]);
  const r2 = await call('s1', 'POST', `/api/lms/student/quizzes/${ids.q1}/attempt`, { answers: [1, 0] });
  assert.equal(r2.data.score, 2);
  assert.equal((await call('s1', 'POST', `/api/lms/student/quizzes/${ids.q1}/attempt`, { answers: [99, 'x'] })).data.score, 0, 'мусор в ответах = неверно');
  const after = (await call('s1', 'GET', `/api/lms/student/groups/${ids.g}`)).data.quizzes[0];
  assert.equal(after.best, 2); assert.equal(after.attempts, 3);

  const res = (await call('t1', 'GET', `/api/lms/teacher/quizzes/${ids.q1}/results`)).data;
  assert.equal(res.rows.find(x => x.student_id === ids.a).best, 2);
  assert.equal(res.rows.find(x => x.student_id === ids.b).attempts, 0);
  assert.equal((await call('t2', 'GET', `/api/lms/teacher/quizzes/${ids.q1}`)).status, 404);
  const full = (await call('t1', 'GET', `/api/lms/teacher/quizzes/${ids.q1}`)).data;
  assert.equal(full.questions[0].correct, 1, 'преподаватель видит правильные ответы');
  // правка теста
  assert.equal((await call('t1', 'PUT', `/api/lms/teacher/quizzes/${ids.q1}`, { title: 'Тест 2', published: true, questions: [{ text: 'Один', options: ['да', 'нет'], correct: 0 }] })).status, 200);
  assert.equal((await call('t1', 'GET', `/api/lms/teacher/quizzes/${ids.q1}`)).data.questions.length, 1);
});

test('журнал группы: оценки, тесты, прогресс', async () => {
  await call('s1', 'POST', `/api/lms/student/lessons/${ids.l2}/done`, { done: true });
  const j = (await call('t1', 'GET', `/api/lms/teacher/groups/${ids.g}/journal`)).data;
  assert.equal(j.students.length, 2); assert.equal(j.lessons_total, 2);
  assert.equal(j.lessons_done.find(x => x.student_id === ids.a).n, 1);
  assert.equal(j.submissions.find(x => x.student_id === ids.a).score, 9);
  assert.ok(j.quiz_best.length >= 1);
  assert.equal((await call('t2', 'GET', `/api/lms/teacher/groups/${ids.g}/journal`)).status, 404);
  const mine = (await call('t1', 'GET', '/api/lms/teacher/groups')).data.groups;
  assert.equal(mine.length, 1); assert.equal(mine[0].students, 2);
});

test('доступ закрывается: отключённый преподаватель, архивный ученик, сброс пароля, смена пароля', async () => {
  // смена пароля самим учеником
  assert.equal((await call('s2', 'POST', '/api/lms/password', { old_password: 'wrong', new_password: 'newpass1' })).status, 400);
  assert.equal((await call('s2', 'POST', '/api/lms/password', { old_password: ids.bobPass, new_password: '123' })).status, 400);
  assert.equal((await call('s2', 'POST', '/api/lms/password', { old_password: ids.bobPass, new_password: 'newpass1' })).status, 200);
  assert.equal((await call('s2', 'GET', '/api/lms/me')).status, 200, 'текущая сессия остаётся');
  assert.equal((await lmsLogin(null, ids.bobLogin, ids.bobPass)).status, 401, 'старый пароль не работает');
  assert.equal((await lmsLogin(null, ids.bobLogin, 'newpass1')).status, 200);
  // администратор сбрасывает пароль преподавателя: старая сессия умирает
  assert.equal((await call('admin', 'POST', `/api/teachers/${ids.t2}/password`, { password: 'reset123' })).status, 200);
  assert.equal((await call('t2', 'GET', '/api/lms/me')).status, 401);
  assert.equal((await lmsLogin('t2', 'dilnoza', 'reset123')).status, 200);
  // отключение преподавателя
  assert.equal((await call('admin', 'PUT', `/api/teachers/${ids.t2}`, { full_name: 'Дилноза Юсупова', status: 'disabled' })).status, 200);
  assert.equal((await call('t2', 'GET', '/api/lms/me')).status, 401);
  assert.equal((await lmsLogin(null, 'dilnoza', 'reset123')).status, 403);
  // ученик в архиве теряет доступ
  assert.equal((await call('admin', 'PATCH', `/api/students/${ids.a}/status`, { status: 'archived' })).status, 200);
  assert.equal((await call('s1', 'GET', '/api/lms/me')).status, 401);
  assert.equal((await lmsLogin(null, 'alisher', 'student1')).status, 403);
  // ученик, вышедший из группы, не видит курс
  assert.equal((await call('admin', 'POST', '/api/enrollments/leave', { student_id: ids.b, group_id: ids.g })).status, 200);
  assert.equal((await call('s2', 'GET', `/api/lms/student/groups/${ids.g}`)).status, 404);
  // удаление доступа
  assert.equal((await call('admin', 'DELETE', `/api/students/${ids.c}/account`)).status, 200);
  assert.equal((await call('s3', 'GET', '/api/lms/me')).status, 401);
  assert.equal((await call('admin', 'DELETE', `/api/students/${ids.c}/account`)).status, 404);
});

test('удаление: урок убирает прогресс, задание — сдачи, преподаватель — привязку к группе', async () => {
  assert.equal((await call('t1', 'DELETE', `/api/lms/teacher/assignments/${ids.a1}`)).status, 200);
  assert.equal((await db.one('SELECT COUNT(*) AS n FROM submissions')).n, 0, 'сдачи удалены каскадом');
  assert.equal((await call('t1', 'DELETE', `/api/lms/teacher/lessons/${ids.l2}`)).status, 200);
  assert.equal((await db.one('SELECT COUNT(*) AS n FROM lesson_progress WHERE lesson_id = ?', ids.l2)).n, 0);
  assert.equal((await call('t1', 'DELETE', `/api/lms/teacher/quizzes/${ids.q1}`)).status, 200);
  assert.equal((await db.one('SELECT COUNT(*) AS n FROM quiz_questions WHERE quiz_id = ?', ids.q1)).n, 0);
  assert.equal((await call('admin', 'DELETE', `/api/teachers/${ids.t1}`)).status, 200);
  assert.equal((await db.one('SELECT COUNT(*) AS n FROM group_teachers WHERE teacher_id = ?', ids.t1)).n, 0);
  assert.equal((await call('t1', 'GET', '/api/lms/me')).status, 401);
});

test('страница /lms отдаётся, CSP разрешает только видео YouTube', async () => {
  const r = await fetch(base + '/lms');
  assert.equal(r.status, 200);
  assert.match(await r.text(), /id="app"/);
  assert.match(r.headers.get('content-security-policy'), /frame-src 'self' https:\/\/www\.youtube-nocookie\.com/);
});
