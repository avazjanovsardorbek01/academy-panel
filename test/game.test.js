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

let server, base, db, dir;
const jar = {};
const uid = () => crypto.randomUUID();
async function call(who, method, url, body) {
  const res = await fetch(base + url, { method, headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(who && jar[who] ? { Cookie: jar[who] } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const sc = res.headers.get('set-cookie');
  if (sc && who) { const m = sc.match(/(edupanel_token|nextcode_token)=[^;]+/); if (m && res.status < 300) jar[who] = m[0]; }
  let data = null; try { data = await res.json(); } catch (e) { /* пусто */ }
  return { status: res.status, data, headers: res.headers };
}
const I = {};

test.before(async () => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'edupanel-game-'));
  db = await openDb({ url: localUrl(path.join(dir, 't.db')), file: path.join(dir, 't.db') });
  await db.init();
  await db.run('INSERT INTO admins (id, login, password_hash, role, token_version, created_at) VALUES (?,?,?,?,0,?)', uid(), 'admin', bcrypt.hashSync('secret1', 10), 'admin', Date.now());
  server = await new Promise(r => { const s = createApp(db, { jwtSecret: 'test-secret-' + 'x'.repeat(40), loginLimit: 1000 }).listen(0, () => r(s)); });
  base = 'http://127.0.0.1:' + server.address().port;
  assert.equal((await call('admin', 'POST', '/api/auth/login', { login: 'admin', password: 'secret1' })).status, 200);
  const mkG = async (name, branch) => (await call('admin', 'POST', '/api/groups', { name, course: 'C', teacher: '', branch, days: [1], time_start: '10:00', time_end: '12:00', price: 1, start_date: '2026-01-01' })).data.id;
  I.g1 = await mkG('G-A', 'Sergeli'); I.g2 = await mkG('G-B', 'Sergeli'); I.g3 = await mkG('G-C', 'Chilanzar');
  const pw = bcrypt.hashSync('pass123', 8);
  const mkS = async (name, login, gid) => {
    const id = uid();
    await db.run("INSERT INTO students (id, full_name, phone, status, created_at) VALUES (?,?,?,'active','2026-01-01')", id, name, '+998901234567');
    await db.run('INSERT INTO enrollments (id, student_id, group_id, joined_at) VALUES (?,?,?,?)', uid(), id, gid, '2026-01-01');
    await db.run('INSERT INTO student_accounts (student_id, login, password_hash, token_version, created_at) VALUES (?,?,?,0,?)', id, login, pw, Date.now());
    return id;
  };
  I.s1 = await mkS('Анвар Каримов', 'anvar', I.g1); I.s2 = await mkS('Бобур Алиев', 'bobur', I.g1);
  I.s3 = await mkS('Вера Петрова', 'vera', I.g2); I.s4 = await mkS('Гуля Юсупова', 'gulya', I.g3);
  I.t = uid();
  await db.run("INSERT INTO teachers (id, full_name, login, password_hash, token_version, status, created_at) VALUES (?,?,?,?,0,'active',?)", I.t, 'Учитель', 'teach', pw, Date.now());
  await db.run('INSERT INTO group_teachers (group_id, teacher_id) VALUES (?,?)', I.g1, I.t);
  for (const [w, l] of [['s1', 'anvar'], ['s2', 'bobur'], ['s3', 'vera'], ['t', 'teach']]) assert.equal((await call(w, 'POST', '/api/lms/login', { login: l, password: 'pass123' })).status, 200);
});
test.after(async () => { await new Promise(r => server.close(r)); db.close(); fs.rmSync(dir, { recursive: true, force: true }); });

const stats = async who => (await call(who, 'GET', '/api/lms/student/stats')).data;

test('урок: награда один раз, повторная отметка баллы не удваивает', async () => {
  const l = (await call('t', 'POST', `/api/lms/teacher/groups/${I.g1}/lessons`, { title: 'Урок 1', body: 'a', module: 'Основы', published: true })).data.id; I.lesson = l;
  const r1 = await call('s1', 'POST', `/api/lms/student/lessons/${l}/done`, {});
  assert.deepEqual(r1.data.reward, { points: 10, coins: 5 });
  await call('s1', 'POST', `/api/lms/student/lessons/${l}/done`, { done: false });
  const r2 = await call('s1', 'POST', `/api/lms/student/lessons/${l}/done`, {});
  assert.deepEqual(r2.data.reward, { points: 0, coins: 0 });
  assert.deepEqual({ p: (await stats('s1')).points, c: (await stats('s1')).coins }, { p: 10, c: 5 });
});

test('тест: проверка ответа, награда только за улучшение лучшего результата', async () => {
  const q = await call('t', 'POST', `/api/lms/teacher/groups/${I.g1}/quizzes`, { title: 'Т', published: true, questions: [{ text: 'a', options: ['x', 'y'], correct: 0 }, { text: 'b', options: ['x', 'y'], correct: 1 }] });
  I.quiz = q.data.id;
  const qs = (await call('s1', 'GET', `/api/lms/student/quizzes/${I.quiz}`)).data.questions;
  assert.equal(qs[0].correct, undefined);
  const c1 = await call('s1', 'POST', `/api/lms/student/quizzes/${I.quiz}/check`, { question_id: qs[0].id, choice: 1 });
  assert.deepEqual([c1.data.correct, c1.data.right], [false, 0]);
  assert.equal((await call('s1', 'POST', `/api/lms/student/quizzes/${I.quiz}/check`, { question_id: qs[0].id, choice: 9 })).status, 400);
  const a1 = await call('s1', 'POST', `/api/lms/student/quizzes/${I.quiz}/attempt`, { answers: [0, 0] });
  assert.equal(a1.data.score, 1); assert.deepEqual(a1.data.reward, { points: 5, coins: 1 });
  const a2 = await call('s1', 'POST', `/api/lms/student/quizzes/${I.quiz}/attempt`, { answers: [0, 0] });
  assert.deepEqual(a2.data.reward, { points: 0, coins: 0 });
  const a3 = await call('s1', 'POST', `/api/lms/student/quizzes/${I.quiz}/attempt`, { answers: [0, 1] });
  assert.deepEqual(a3.data.reward, { points: 5, coins: 1 });
  assert.equal((await stats('s1')).points, 20);
});

test('код-задание: заготовка, сдача файлов, проверка и начисление разницы', async () => {
  const bodyBad = await call('t', 'POST', `/api/lms/teacher/groups/${I.g1}/assignments`, { title: 'К', kind: 'code', max_score: 100, starter: { 'evil.php': 'x' } });
  assert.equal(bodyBad.status, 400);
  const a = await call('t', 'POST', `/api/lms/teacher/groups/${I.g1}/assignments`, { title: 'Код', kind: 'code', max_score: 100, published: true, starter: { 'index.html': '<h1>Hi</h1>' } });
  I.asg = a.data.id;
  const course = (await call('s1', 'GET', `/api/lms/student/groups/${I.g1}`)).data;
  const mine = course.assignments.find(x => x.id === I.asg);
  assert.equal(mine.kind, 'code'); assert.equal(mine.starter['index.html'], '<h1>Hi</h1>');
  assert.equal((await call('s1', 'POST', `/api/lms/student/assignments/${I.asg}/submit`, { files: { 'script.js': 'x' } })).status, 400);
  assert.equal((await call('s1', 'POST', `/api/lms/student/assignments/${I.asg}/submit`, { files: { 'index.html': 'a'.repeat(40001) } })).status, 400);
  assert.equal((await call('s1', 'POST', `/api/lms/student/assignments/${I.asg}/submit`, { files: { 'index.html': '<p>ok</p>', 'script.js': 'let a=1' } })).status, 201);
  const subs = (await call('t', 'GET', `/api/lms/teacher/assignments/${I.asg}/submissions`)).data.rows.find(r => r.student_id === I.s1);
  assert.equal(subs.files['index.html'], '<p>ok</p>');
  const before = await stats('s1');
  assert.equal((await call('t', 'PATCH', `/api/lms/teacher/submissions/${subs.id}`, { status: 'graded', score: 85, feedback: '' })).status, 200);
  let st = await stats('s1'); assert.deepEqual([st.points - before.points, st.coins - before.coins], [85, 8]);
  await call('t', 'PATCH', `/api/lms/teacher/submissions/${subs.id}`, { status: 'graded', score: 90, feedback: '' });
  st = await stats('s1'); assert.deepEqual([st.points - before.points, st.coins - before.coins], [90, 9]);
  await call('t', 'PATCH', `/api/lms/teacher/submissions/${subs.id}`, { status: 'returned', feedback: 'Доработай' });
  st = await stats('s1'); assert.deepEqual([st.points - before.points, st.coins - before.coins], [0, 0]);
  await call('t', 'PATCH', `/api/lms/teacher/submissions/${subs.id}`, { status: 'graded', score: 70, feedback: '' });
  assert.equal((await stats('s1')).points - before.points, 70);
});

test('рейтинг: группа, филиал, все; чужие имена сокращены', async () => {
  await call('admin', 'POST', '/api/game/adjust', { student_id: I.s2, points: 500, reason: 'бонус' });
  await call('admin', 'POST', '/api/game/adjust', { student_id: I.s3, points: 40 });
  await call('admin', 'POST', '/api/game/adjust', { student_id: I.s4, points: 30 });
  const grp = (await call('s1', 'GET', `/api/lms/student/leaderboard?scope=group&group=${I.g1}`)).data;
  assert.deepEqual(grp.rows.map(r => r.name), ['Бобур А.', 'Анвар Каримов']);
  assert.equal(grp.me.rank, 2);
  const br = (await call('s1', 'GET', '/api/lms/student/leaderboard?scope=branch')).data;
  assert.equal(br.total, 3); assert.ok(!br.rows.some(r => r.name.startsWith('Гуля')));
  const all = (await call('s1', 'GET', '/api/lms/student/leaderboard?scope=all')).data;
  assert.equal(all.total, 4);
  assert.equal((await call('s1', 'GET', '/api/lms/student/leaderboard?scope=zzz')).status, 400);
  assert.equal((await call('s1', 'GET', `/api/lms/student/leaderboard?group=${I.g3}`)).data.group, I.g1); // чужая группа подменяется своей
});

test('магазин: нехватка коинов, остаток, атомарная покупка, отмена с возвратом', async () => {
  const mk = async b => (await call('admin', 'POST', '/api/game/products', b)).data.id;
  const cheap = await mk({ title: 'Стикер', price: 10, stock: 1, icon: '⭐' });
  const dear = await mk({ title: 'Худи', price: 100000 });
  await call('admin', 'POST', '/api/game/adjust', { student_id: I.s1, coins: 100 });
  const shop = (await call('s1', 'GET', '/api/lms/student/shop')).data;
  assert.ok(shop.products.find(p => p.id === cheap) && shop.products.find(p => p.id === dear));
  assert.equal((await call('s1', 'POST', '/api/lms/student/shop/order', { items: [{ product_id: dear, qty: 1 }] })).status, 409);
  assert.equal((await call('s1', 'POST', '/api/lms/student/shop/order', { items: [{ product_id: cheap, qty: 2 }] })).status, 409); // осталось 1
  assert.equal((await call('s1', 'POST', '/api/lms/student/shop/order', { items: [] })).status, 400);
  const before = await stats('s1');
  const ok = await call('s1', 'POST', '/api/lms/student/shop/order', { items: [{ product_id: cheap, qty: 1 }] });
  assert.equal(ok.status, 201);
  const after = await stats('s1');
  assert.deepEqual([after.coins, after.points], [before.coins - 10, before.points]);
  // товар закончился и исчез из витрины
  assert.ok(!(await call('s1', 'GET', '/api/lms/student/shop')).data.products.find(p => p.id === cheap));
  assert.equal((await call('s2', 'POST', '/api/lms/student/shop/order', { items: [{ product_id: cheap, qty: 1 }] })).status, 409);
  // отмена возвращает коины и остаток, повторная отмена запрещена
  assert.equal((await call('admin', 'PATCH', `/api/game/orders/${ok.data.id}`, { status: 'cancelled' })).status, 200);
  assert.equal((await stats('s1')).coins, before.coins);
  assert.equal((await call('admin', 'PATCH', `/api/game/orders/${ok.data.id}`, { status: 'cancelled' })).status, 409);
  assert.equal((await stats('s1')).coins, before.coins);
  assert.equal(((await call('admin', 'GET', '/api/game/overview')).data.products.find(p => p.id === cheap)).stock, 1);
  // параллельные покупки последнего товара: сработает ровно одна
  const race = await Promise.all([call('s1', 'POST', '/api/lms/student/shop/order', { items: [{ product_id: cheap, qty: 1 }] }), call('s3', 'POST', '/api/lms/student/shop/order', { items: [{ product_id: cheap, qty: 1 }] })]);
  assert.ok(race.filter(r => r.status === 201).length <= 1);
  assert.equal(((await call('admin', 'GET', '/api/game/overview')).data.products.find(p => p.id === cheap)).stock >= 0, true);
});

test('админ: правила, ручные начисления, роли', async () => {
  assert.equal((await call('s1', 'GET', '/api/game/overview')).status, 401);
  assert.equal((await call('t', 'POST', '/api/game/adjust', { student_id: I.s1, points: 5 })).status, 401);
  assert.equal((await call('admin', 'POST', '/api/game/adjust', { student_id: I.s1, points: 0, coins: 0 })).status, 400);
  assert.equal((await call('admin', 'POST', '/api/game/adjust', { student_id: I.s2, coins: -50000 })).status, 409);
  assert.equal((await call('admin', 'PUT', '/api/game/rules', { lesson_points: 20, lesson_coins: 2, quiz_points: 5, quiz_coins: 1, task_coins_per_10: 1 })).status, 200);
  const l2 = (await call('t', 'POST', `/api/lms/teacher/groups/${I.g1}/lessons`, { title: 'Урок 2', published: true })).data.id;
  assert.deepEqual((await call('s2', 'POST', `/api/lms/student/lessons/${l2}/done`, {})).data.reward, { points: 20, coins: 2 });
  assert.equal((await call('admin', 'PUT', '/api/game/rules', { lesson_points: -1 })).status, 400);
});

test('песочница: отдельные заголовки, запрет сети и вставки в кабинет', async () => {
  const r = await call(null, 'GET', '/api/sandbox');
  assert.equal(r.status, 200);
  const csp = r.headers.get('content-security-policy');
  assert.match(csp, /connect-src 'none'/);
  assert.match(csp, /sandbox/);
  const lms = await call(null, 'GET', '/lms');
  assert.doesNotMatch(lms.headers.get('content-security-policy'), /unsafe-inline'[^;]*;?\s*(?=script)/);
  assert.match(lms.headers.get('content-security-policy'), /script-src 'self'/);
});

test('строгие дедлайны (Senior): срок обязателен, после срока сдача закрыта, продление открывает', async () => {
  const day = n => new Date(Date.now() + n * 86400000 + 5 * 3600000).toISOString().slice(0, 10);
  const gid = (await call('admin', 'POST', '/api/groups', { name: 'Senior-1', course: 'JS', teacher: '', strict_deadline: true, days: [2], time_start: '10:00', time_end: '12:00', price: 1, start_date: '2026-01-01' })).data.id;
  const sid = uid();
  await db.run("INSERT INTO students (id, full_name, phone, status, created_at) VALUES (?,?,?,'active','2026-01-01')", sid, 'Дамир Сеньоров', '+998901111111');
  await db.run('INSERT INTO enrollments (id, student_id, group_id, joined_at) VALUES (?,?,?,?)', uid(), sid, gid, '2026-01-01');
  await db.run('INSERT INTO student_accounts (student_id, login, password_hash, token_version, created_at) VALUES (?,?,?,0,?)', sid, 'damir', bcrypt.hashSync('pass123', 8), Date.now());
  await db.run('INSERT INTO group_teachers (group_id, teacher_id) VALUES (?,?)', gid, I.t);
  await call('s5', 'POST', '/api/lms/login', { login: 'damir', password: 'pass123' });
  assert.equal((await call('admin', 'GET', '/api/bootstrap')).data.groups.find(g => g.id === gid).strict_deadline, 1);
  // без срока в строгой группе нельзя; в обычной можно
  assert.equal((await call('t', 'POST', `/api/lms/teacher/groups/${gid}/assignments`, { title: 'Без срока', max_score: 10 })).status, 400);
  assert.equal((await call('t', 'POST', `/api/lms/teacher/groups/${I.g1}/assignments`, { title: 'Свободно', max_score: 10 })).status, 201);
  const open = await call('t', 'POST', `/api/lms/teacher/groups/${gid}/assignments`, { title: 'ДЗ 1', max_score: 10, due_date: day(0) });
  assert.equal(open.status, 201);
  const late = (await call('t', 'POST', `/api/lms/teacher/groups/${gid}/assignments`, { title: 'ДЗ 2', max_score: 10, due_date: day(-3) })).data.id;
  const course = (await call('s5', 'GET', `/api/lms/student/groups/${gid}`)).data;
  assert.equal(course.assignments.find(a => a.id === open.data.id).closed, false);
  assert.equal(course.assignments.find(a => a.id === late).closed, true);
  // в день срока ещё можно, после срока — 409
  assert.equal((await call('s5', 'POST', `/api/lms/student/assignments/${open.data.id}/submit`, { text: 'готово' })).status, 201);
  const r = await call('s5', 'POST', `/api/lms/student/assignments/${late}/submit`, { text: 'поздно' });
  assert.equal(r.status, 409); assert.match(r.data.error, /Срок сдачи прошёл/);
  // преподаватель может продлить срок — сдача снова открыта
  assert.equal((await call('t', 'PUT', `/api/lms/teacher/assignments/${late}`, { title: 'ДЗ 2', max_score: 10, due_date: day(2) })).status, 200);
  assert.equal((await call('s5', 'POST', `/api/lms/student/assignments/${late}/submit`, { text: 'успел' })).status, 201);
  // убрать срок в строгой группе нельзя
  assert.equal((await call('t', 'PUT', `/api/lms/teacher/assignments/${late}`, { title: 'ДЗ 2', max_score: 10, due_date: '' })).status, 400);
});
