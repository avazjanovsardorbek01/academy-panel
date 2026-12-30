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
const { getSecret, ensureAdmin, openConfiguredDb, ConfigError } = require('../server/boot');
const { seed } = require('../server/seed');
const { today } = require('../server/validate');

const tmpDb = () => { const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'edupanel-test-')); const file = path.join(dir, 'test.db'); return { dir, file, cfg: { url: localUrl(file), file } }; };
const listen = app => new Promise(r => { const s = app.listen(0, () => r(s)); });

let server, base, db, tmp;
let cookie = '';

async function call(method, url, body, { auth = true, headers = {} } = {}) {
  const res = await fetch(base + url, {
    method,
    headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(auth && cookie ? { Cookie: cookie } : {}), ...headers },
    body: body ? JSON.stringify(body) : undefined,
  });
  const sc = res.headers.get('set-cookie');
  if (sc && /edupanel_token=[^;]+/.test(sc)) cookie = sc.split(';')[0];
  let data = null; try { data = await res.json(); } catch (e) { /* no body */ }
  return { status: res.status, data, headers: res.headers };
}
const boot = async () => (await call('GET', '/api/bootstrap')).data;

test.before(async () => {
  tmp = tmpDb();
  db = await openDb(tmp.cfg);
  await db.init();
  await db.run('INSERT INTO admins (id, login, password_hash, role, token_version, created_at) VALUES (?,?,?,?,0,?)',
    crypto.randomUUID(), 'admin', bcrypt.hashSync('secret1', 10), 'admin', Date.now());
  const app = createApp(db, { jwtSecret: await getSecret(db, {}), loginLimit: 1000, applyLimit: 1000 });
  server = await listen(app);
  base = 'http://127.0.0.1:' + server.address().port;
});
test.after(() => { server.close(); db.close(); fs.rmSync(tmp.dir, { recursive: true, force: true }); });

test('защита: без входа API закрыт', async () => {
  for (const [m, u] of [['GET', '/api/bootstrap'], ['POST', '/api/students'], ['PUT', '/api/attendance'], ['DELETE', '/api/payments/x']]) {
    const r = await call(m, u, m === 'GET' ? null : {}, { auth: false });
    assert.equal(r.status, 401, `${m} ${u}`);
  }
});

test('вход: неверный пароль и успешный вход', async () => {
  assert.equal((await call('POST', '/api/auth/login', { login: 'admin', password: 'nope' }, { auth: false })).status, 401);
  assert.equal((await call('POST', '/api/auth/login', { login: 'ghost', password: 'secret1' }, { auth: false })).status, 401);
  const r = await call('POST', '/api/auth/login', { login: 'ADMIN', password: 'secret1' }, { auth: false });
  assert.equal(r.status, 200);
  assert.match(cookie, /edupanel_token=/);
  assert.match(r.headers.get('set-cookie'), /HttpOnly/i);
  assert.match(r.headers.get('set-cookie'), /SameSite=Strict/i);
  assert.equal((await call('GET', '/api/auth/me')).data.login, 'admin');
});

test('CSRF: чужой Origin отклоняется', async () => {
  const r = await call('POST', '/api/students', { full_name: 'Тест Тестов', phone: '+998901112233' }, { headers: { Origin: 'http://evil.example' } });
  assert.equal(r.status, 403);
});

test('ученики: валидация, создание, дубликат, редактирование', async () => {
  assert.equal((await call('POST', '/api/students', { full_name: 'А', phone: '+998901112233' })).status, 400);
  assert.equal((await call('POST', '/api/students', { full_name: 'Иван Иванов', phone: '12' })).status, 400);
  assert.equal((await call('POST', '/api/students', { full_name: 'Иван Иванов', phone: '+998901112233', birth_date: '2999-01-01' })).status, 400);
  assert.equal((await call('POST', '/api/students', { full_name: 'Иван Иванов', phone: '+998901112233', birth_date: '2010-02-31' })).status, 400);
  const ok = await call('POST', '/api/students', { full_name: '  Иван   Иванов ', phone: '+998 90 111 22 33', parent_phone: '', note: 'x' });
  assert.equal(ok.status, 201);
  assert.equal((await call('POST', '/api/students', { full_name: 'иван иванов', phone: '998901112233' })).status, 409, 'дубликат без учёта регистра/форматирования');
  const id = ok.data.id;
  const s = (await boot()).students.find(x => x.id === id);
  assert.equal(s.full_name, 'Иван Иванов');
  assert.equal(s.status, 'active');
  assert.equal(s.created_at, today());
  assert.equal((await call('PUT', '/api/students/' + id, { full_name: 'Иван Петров', phone: '+998901112233', note: 'y', status: 'frozen' })).status, 200);
  assert.equal((await boot()).students.find(x => x.id === id).status, 'frozen');
  assert.equal((await call('PUT', '/api/students/nope', { full_name: 'Иван Петров', phone: '+998901112233' })).status, 404);
  assert.equal((await call('PUT', '/api/students/' + id, { full_name: 'Иван Петров', phone: '+998901112233', status: 'hacker' })).status, 400);
});

let g1, g2, st1, st2;
test('группы: валидация, создание, дубликат, редактирование', async () => {
  const base_ = { name: 'Frontend-1', course: 'JS', teacher: 'Азиз', days: [1, 3, 5], time_start: '14:00', time_end: '16:00', price: 600000, start_date: '2026-01-01' };
  assert.equal((await call('POST', '/api/groups', { ...base_, days: [] })).status, 400);
  assert.equal((await call('POST', '/api/groups', { ...base_, days: [9] })).status, 400);
  assert.equal((await call('POST', '/api/groups', { ...base_, time_end: '13:00' })).status, 400);
  assert.equal((await call('POST', '/api/groups', { ...base_, price: -5 })).status, 400);
  assert.equal((await call('POST', '/api/groups', { ...base_, time_start: '25:00' })).status, 400);
  const a = await call('POST', '/api/groups', base_); assert.equal(a.status, 201); g1 = a.data.id;
  assert.equal((await call('POST', '/api/groups', { ...base_, name: 'frontend-1' })).status, 409);
  const b = await call('POST', '/api/groups', { ...base_, name: 'Python', days: [2, 4, 4], price: 500000 }); g2 = b.data.id;
  const grp = (await boot()).groups.find(g => g.id === g2);
  assert.deepEqual(grp.days, [2, 4], 'дни нормализуются и без дублей');
  assert.equal((await call('PUT', '/api/groups/' + g1, { ...base_, teacher: 'Иван' })).status, 200);
  assert.equal((await boot()).groups.find(g => g.id === g1).teacher, 'Иван');
});

test('состав групп: добавление, дубликат, перевод, выход', async () => {
  const mk = async (n, p) => (await call('POST', '/api/students', { full_name: n, phone: p })).data.id;
  st1 = await mk('Малика Абдуллаева', '+998 90 200 00 01');
  st2 = await mk('Бекзод Рахмонов', '+998 90 200 00 02');
  assert.equal((await call('POST', '/api/enrollments', { student_id: st1, group_id: g1 })).status, 201);
  assert.equal((await call('POST', '/api/enrollments', { student_id: st1, group_id: g1 })).status, 409);
  assert.equal((await call('POST', '/api/enrollments', { student_id: 'bad', group_id: g1 })).status, 404);
  assert.equal((await call('POST', '/api/enrollments/transfer', { student_id: st1, from_group_id: g1, to_group_id: g1 })).status, 400);
  assert.equal((await call('POST', '/api/enrollments/transfer', { student_id: st1, from_group_id: g1, to_group_id: g2 })).status, 200);
  let en = (await boot()).enrollments;
  assert.ok(en.some(e => e.student_id === st1 && e.group_id === g2 && !e.left_at));
  assert.ok(en.some(e => e.student_id === st1 && e.group_id === g1 && e.left_at));
  assert.equal((await call('POST', '/api/enrollments/leave', { student_id: st1, group_id: g1 })).status, 404, 'уже вышел');
  await call('POST', '/api/enrollments', { student_id: st2, group_id: g1 });
});

test('перекличка: сохранение, обновление, снятие отметки, валидация', async () => {
  const date = today();
  const put = recs => call('PUT', '/api/attendance', { group_id: g1, date, records: recs });
  assert.equal((await put([{ student_id: st2, status: 'absent', reason: 'other', comment: '' }])).status, 400, 'причина «другое» без комментария');
  assert.equal((await put([{ student_id: st2, status: 'flying' }])).status, 400);
  assert.equal((await call('PUT', '/api/attendance', { group_id: g1, date: '2999-01-01', records: [] })).status, 400);
  assert.equal((await put([{ student_id: st2, status: 'absent', reason: 'sick', comment: 'Температура' }])).status, 200);
  let a = (await boot()).attendance.filter(x => x.student_id === st2 && x.group_id === g1 && x.date === date);
  assert.equal(a.length, 1); assert.equal(a[0].reason, 'sick'); assert.equal(a[0].comment, 'Температура');
  assert.equal((await put([{ student_id: st2, status: 'late', comment: '10 минут' }])).status, 200);
  a = (await boot()).attendance.filter(x => x.student_id === st2 && x.group_id === g1 && x.date === date);
  assert.equal(a.length, 1, 'нет дубликатов'); assert.equal(a[0].status, 'late'); assert.equal(a[0].reason, '');
  assert.equal((await put([{ student_id: st2, status: 'present', comment: 'игнор' }])).status, 200);
  a = (await boot()).attendance.find(x => x.student_id === st2 && x.date === date);
  assert.equal(a.comment, '', 'для «пришёл» комментарий очищается');
  assert.equal((await put([{ student_id: st2, status: '' }])).status, 200);
  assert.equal((await boot()).attendance.filter(x => x.student_id === st2 && x.date === date).length, 0, 'снятие отметки удаляет запись');
});

test('оплаты: валидация, создание, редактирование, удаление', async () => {
  const p = { student_id: st2, group_id: g1, amount: 300000, method: 'cash', paid_at: today(), period_month: today().slice(0, 7), comment: '' };
  assert.equal((await call('POST', '/api/payments', { ...p, amount: 0 })).status, 400);
  assert.equal((await call('POST', '/api/payments', { ...p, amount: 'abc' })).status, 400);
  assert.equal((await call('POST', '/api/payments', { ...p, method: 'bitcoin' })).status, 400);
  assert.equal((await call('POST', '/api/payments', { ...p, paid_at: '2999-01-01' })).status, 400);
  assert.equal((await call('POST', '/api/payments', { ...p, period_month: '2026-13' })).status, 400);
  assert.equal((await call('POST', '/api/payments', { ...p, group_id: g2 })).status, 400, 'ученик не состоял в этой группе');
  const r = await call('POST', '/api/payments', p); assert.equal(r.status, 201);
  const id = r.data.id;
  assert.equal((await call('PUT', '/api/payments/' + id, { ...p, amount: 350000, comment: 'ред.' })).status, 200);
  const row = (await boot()).payments.find(x => x.id === id);
  assert.equal(row.amount, 350000); assert.equal(row.comment, 'ред.');
  assert.equal((await call('DELETE', '/api/payments/' + id)).status, 200);
  assert.equal((await call('DELETE', '/api/payments/' + id)).status, 404);
});

test('архив ученика и закрытие группы завершают участие', async () => {
  assert.equal((await call('PATCH', '/api/students/' + st2 + '/status', { status: 'archived' })).status, 200);
  assert.ok(!(await boot()).enrollments.some(e => e.student_id === st2 && !e.left_at));
  assert.equal((await call('POST', '/api/enrollments', { student_id: st2, group_id: g1 })).status, 400, 'архивного нельзя добавить в группу');
  assert.equal((await call('PATCH', '/api/students/' + st2 + '/status', { status: 'active' })).status, 200);
  await call('POST', '/api/enrollments', { student_id: st2, group_id: g1 });
  assert.equal((await call('PATCH', '/api/groups/' + g1 + '/status', { status: 'closed' })).status, 200);
  assert.ok(!(await boot()).enrollments.some(e => e.group_id === g1 && !e.left_at));
  assert.equal((await call('POST', '/api/enrollments', { student_id: st2, group_id: g1 })).status, 400, 'в закрытую группу нельзя');
  assert.equal((await call('PATCH', '/api/groups/' + g1 + '/status', { status: 'active' })).status, 200);
});

test('пароль: смена, старые сессии сбрасываются', async () => {
  const oldCookie = cookie;
  assert.equal((await call('POST', '/api/auth/password', { old_password: 'wrong', new_password: 'newpass1' })).status, 400);
  assert.equal((await call('POST', '/api/auth/password', { old_password: 'secret1', new_password: '123' })).status, 400);
  assert.equal((await call('POST', '/api/auth/password', { old_password: 'secret1', new_password: 'newpass1' })).status, 200);
  assert.notEqual(cookie, oldCookie, 'выдан новый токен');
  assert.equal((await call('GET', '/api/auth/me')).status, 200, 'текущая сессия жива');
  const stale = await call('GET', '/api/auth/me', null, { auth: false, headers: { Cookie: oldCookie } });
  assert.equal(stale.status, 401, 'старая сессия недействительна');
  const out = await call('POST', '/api/auth/login', { login: 'admin', password: 'secret1' }, { auth: false });
  assert.equal(out.status, 401, 'старый пароль не работает');
  assert.equal((await call('POST', '/api/auth/login', { login: 'admin', password: 'newpass1' }, { auth: false })).status, 200);
});

test('несколько экземпляров сервера: общая сессия и общие данные (баг Vercel)', async () => {
  // Второй «экземпляр»: отдельное подключение к той же базе, секрет читается из БД, а не создаётся заново.
  const db2 = await openDb(tmp.cfg);
  await db2.init();
  const secret1 = await getSecret(db, {}), secret2 = await getSecret(db2, {});
  assert.equal(secret1, secret2, 'секрет сессий одинаков у всех экземпляров');
  const server2 = await listen(createApp(db2, { jwtSecret: secret2, loginLimit: 1000 }));
  const base2 = 'http://127.0.0.1:' + server2.address().port;
  try {
    const login = await call('POST', '/api/auth/login', { login: 'admin', password: 'newpass1' }, { auth: false });
    assert.equal(login.status, 200);
    const viaB = await fetch(base2 + '/api/bootstrap', { headers: { Cookie: cookie } });
    assert.equal(viaB.status, 200, 'сессия, выданная экземпляром A, действует на экземпляре B');
    const dataB = await viaB.json();
    assert.equal(dataB.students.length, (await boot()).students.length, 'экземпляр B видит те же данные');
    const mk = await fetch(base2 + '/api/students', { method: 'POST', headers: { 'Content-Type': 'application/json', Cookie: cookie }, body: JSON.stringify({ full_name: 'Через Второй', phone: '+998 90 777 00 01' }) });
    assert.equal(mk.status, 201);
    assert.ok((await boot()).students.some(x => x.full_name === 'Через Второй'), 'запись из B видна в A');
  } finally { server2.close(); db2.close(); }
});

test('диагностика: /api/health доступен без входа и показывает версию и тип хранилища', async () => {
  const r = await call('GET', '/api/health', null, { auth: false });
  assert.equal(r.status, 200);
  assert.equal(r.data.ok, true);
  assert.equal(r.data.storage, 'file');
  assert.match(r.data.version, /^\d+\.\d+\.\d+$/);
  assert.deepEqual(Object.keys(r.data).sort(), ['ok', 'storage', 'version'], 'в ответе нет ничего лишнего (секретов)');
});

test('запуск на Vercel без внешней базы отклоняется понятной ошибкой', async () => {
  await assert.rejects(() => openConfiguredDb({ VERCEL: '1' }), e => e instanceof ConfigError && /TURSO_DATABASE_URL/.test(e.message));
});

test('первый администратор: создаётся один раз; для облачной БД нужен ADMIN_PASSWORD', async () => {
  const t = tmpDb(); const d = await openDb(t.cfg); await d.init();
  try {
    const first = await ensureAdmin(d, { ADMIN_LOGIN: 'boss', ADMIN_PASSWORD: 'abcdef' });
    assert.equal(first.login, 'boss'); assert.equal(first.defaultPassword, false);
    assert.equal(await ensureAdmin(d, { ADMIN_PASSWORD: 'abcdef' }), null, 'повторный вызов ничего не создаёт');
    assert.equal((await d.one('SELECT COUNT(*) AS n FROM admins')).n, 1);
    await assert.rejects(() => ensureAdmin({ remote: true, one: async () => ({ n: 0 }) }, {}), /ADMIN_PASSWORD/);
  } finally { d.close(); fs.rmSync(t.dir, { recursive: true, force: true }); }
});

/* ---------------- заявки на обучение ---------------- */
let openG, openG2, closedG;
const applyBody = (o = {}) => ({ full_name: 'Азиза Каримова', phone: '+998 90 311 22 33', group_id: openG, message: 'Хочу учиться', ...o });
const publicPost = body => call('POST', '/api/public/applications', body, { auth: false });
const apps = async () => (await boot()).applications;

test('заявки: список курсов открыт без входа и содержит только открытые группы и только витринные поля', async () => {
  const mk = async (name, extra = {}) => (await call('POST', '/api/groups', { name, course: name + ' курс', teacher: 'Т', days: [1, 3], time_start: '10:00', time_end: '12:00', price: 100000, start_date: '2026-01-01', ...extra })).data.id;
  openG = await mk('Apply-Open'); openG2 = await mk('Apply-Open-2'); closedG = await mk('Apply-Closed');
  assert.equal((await call('PATCH', '/api/groups/' + closedG + '/status', { status: 'closed' })).status, 200);
  const r = await call('GET', '/api/public/courses', null, { auth: false });
  assert.equal(r.status, 200);
  const names = r.data.courses.map(c => c.name);
  assert.ok(names.includes('Apply-Open') && !names.includes('Apply-Closed'), 'закрытая группа не показывается');
  assert.deepEqual(Object.keys(r.data.courses[0]).sort(), ['course', 'days', 'id', 'name', 'price', 'start_date', 'teacher', 'time_end', 'time_start']);
  assert.deepEqual(Object.keys(r.data).sort(), ['academy', 'courses'], 'учеников и оплат в ответе нет');
  assert.equal(r.data.academy, 'Академия', 'название по умолчанию');
});

test('заявки: приём — проверка полей, ловушка для ботов, защита от дублей', async () => {
  assert.equal((await publicPost(applyBody({ full_name: 'ab' }))).status, 400);
  assert.equal((await publicPost(applyBody({ phone: '12' }))).status, 400);
  assert.equal((await publicPost(applyBody({ group_id: 'nope' }))).status, 400, 'несуществующий курс');
  assert.equal((await publicPost(applyBody({ group_id: closedG }))).status, 400, 'закрытый курс');
  assert.equal((await publicPost(applyBody({ message: 'x'.repeat(501) }))).status, 400);
  assert.equal((await publicPost(applyBody({ full_name: 123 }))).status, 400);
  assert.equal((await apps()).length, 0, 'ошибочные заявки не сохраняются');

  const ok = await publicPost(applyBody());
  assert.equal(ok.status, 201);
  let list = await apps();
  assert.equal(list.length, 1);
  assert.equal(list[0].status, 'new');
  assert.equal(list[0].group_id, openG);
  assert.equal(list[0].course_title, 'Apply-Open курс');
  assert.equal(list[0].full_name, 'Азиза Каримова');

  assert.equal((await publicPost(applyBody({ website: 'http://spam.example' }))).status, 201, 'бот получает «успех»…');
  assert.equal((await apps()).length, 1, '…но ничего не сохраняется');
  assert.equal((await publicPost(applyBody({ phone: '998903112233' }))).status, 201);
  assert.equal((await apps()).length, 1, 'тот же телефон и курс: дубль не создаётся');
  assert.equal((await publicPost(applyBody({ group_id: openG2 }))).status, 201);
  assert.equal((await apps()).length, 2, 'другой курс: новая заявка');
  assert.equal((await publicPost(applyBody({ phone: '+998 91 000 00 01', full_name: 'Без Курса', group_id: undefined, message: '' }))).status, 201);
  list = await apps();
  assert.equal(list.length, 3);
  assert.equal(list.find(a => a.full_name === 'Без Курса').course_title, '', 'заявка без выбранного курса допустима');
});

test('заявки: управление доступно только администратору; статус и заметка', async () => {
  const id = (await apps()).find(a => a.group_id === openG).id;
  for (const [m, u, b] of [['PATCH', '/api/applications/' + id, { status: 'contacted' }], ['POST', '/api/applications/' + id + '/enroll', { group_id: openG }], ['DELETE', '/api/applications/' + id]]) {
    assert.equal((await call(m, u, b || {}, { auth: false })).status, 401, `${m} ${u} без входа`);
  }
  assert.equal((await call('PATCH', '/api/applications/' + id, { status: 'bogus' })).status, 400);
  assert.equal((await call('PATCH', '/api/applications/' + id, { status: 'enrolled' })).status, 400, 'в «записан» — только через «Записать»');
  assert.equal((await call('PATCH', '/api/applications/' + id, { status: 'contacted', note: 'Позвонили' })).status, 200);
  const a = (await apps()).find(x => x.id === id);
  assert.equal(a.status, 'contacted'); assert.equal(a.note, 'Позвонили');
  assert.equal((await call('PATCH', '/api/applications/nope', { note: 'x' })).status, 404);
  assert.equal((await publicPost(applyBody())).status, 201);
  assert.equal((await apps()).length, 3, 'заявка «связались» тоже считается открытой: дубль не создаётся');
});

test('заявки: «Записать» создаёт ученика и зачисляет в группу одной операцией', async () => {
  const id = (await apps()).find(a => a.group_id === openG).id;
  const before = (await boot()).students.length;
  assert.equal((await call('POST', '/api/applications/' + id + '/enroll', { group_id: closedG })).status, 400, 'в закрытую группу нельзя');
  assert.equal((await call('POST', '/api/applications/' + id + '/enroll', { group_id: 'nope' })).status, 404);
  assert.equal((await boot()).students.length, before, 'после отказов ничего не создано');
  const r = await call('POST', '/api/applications/' + id + '/enroll', { group_id: openG });
  assert.equal(r.status, 201); assert.equal(r.data.created, true);
  const d = await boot();
  const s = d.students.find(x => x.id === r.data.student_id);
  assert.equal(s.full_name, 'Азиза Каримова'); assert.equal(s.status, 'active'); assert.match(s.note, /^Из заявки: /);
  assert.ok(d.enrollments.some(e => e.student_id === s.id && e.group_id === openG && !e.left_at), 'ученик зачислен');
  const a = d.applications.find(x => x.id === id);
  assert.equal(a.status, 'enrolled'); assert.equal(a.student_id, s.id); assert.equal(a.group_id, openG);
  assert.equal((await call('POST', '/api/applications/' + id + '/enroll', { group_id: openG })).status, 409, 'повторно нельзя');
  assert.equal((await call('PATCH', '/api/applications/' + id, { status: 'new' })).status, 400, 'оформленную заявку нельзя «разоформить»');
  assert.equal((await call('PATCH', '/api/applications/' + id, { note: 'Договор подписан' })).status, 200, 'заметку менять можно');
});

test('заявки: «Записать» использует уже существующего ученика, а не создаёт двойника', async () => {
  const stu = (await call('POST', '/api/students', { full_name: 'Давр Усманов', phone: '+998 90 500 00 05' })).data.id;
  await publicPost(applyBody({ full_name: 'давр усманов', phone: '998905000005', group_id: openG2, message: '' }));
  const id = (await apps()).find(a => a.full_name === 'давр усманов').id;
  const n = (await boot()).students.length;
  const r = await call('POST', '/api/applications/' + id + '/enroll', { group_id: openG2 });
  assert.equal(r.status, 201); assert.equal(r.data.created, false); assert.equal(r.data.student_id, stu);
  assert.equal((await boot()).students.length, n, 'новых учеников не появилось');

  await publicPost(applyBody({ full_name: 'Архивный Ученик', phone: '+998 90 500 00 06', group_id: openG, message: '' }));
  const stu2 = (await call('POST', '/api/students', { full_name: 'Архивный Ученик', phone: '+998 90 500 00 06' })).data.id;
  await call('PATCH', '/api/students/' + stu2 + '/status', { status: 'archived' });
  const id2 = (await apps()).find(a => a.full_name === 'Архивный Ученик').id;
  assert.equal((await call('POST', '/api/applications/' + id2 + '/enroll', { group_id: openG })).status, 409, 'архивный ученик: понятный отказ');
  assert.notEqual((await apps()).find(a => a.id === id2).status, 'enrolled', 'заявка осталась необработанной');
});

test('заявки: удаление не трогает ученика', async () => {
  const done = (await apps()).find(a => a.status === 'enrolled' && a.student_id);
  assert.equal((await call('DELETE', '/api/applications/' + done.id)).status, 200);
  assert.equal((await call('DELETE', '/api/applications/' + done.id)).status, 404);
  assert.ok((await boot()).students.some(s => s.id === done.student_id), 'ученик остался');
});

test('заявки: ограничение частоты по адресу и общий предохранитель по базе', async () => {
  const secret = await getSecret(db, {});
  const sub = async (cfg, fn) => { const s = await listen(createApp(db, { jwtSecret: secret, loginLimit: 1000, ...cfg })); try { await fn('http://127.0.0.1:' + s.address().port); } finally { s.close(); } };
  const post = (b, i) => fetch(b + '/api/public/applications', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(applyBody({ full_name: 'Лимит Тестов', phone: '+998 77 000 00 0' + i, group_id: undefined })) });
  await sub({ applyLimit: 3 }, async b => {
    for (let i = 0; i < 3; i++) assert.equal((await post(b, i)).status, 201);
    const r = await post(b, 3); assert.equal(r.status, 429);
    assert.match((await r.json()).error, /Слишком много/);
  });
  const total = (await apps()).length;
  await sub({ applyLimit: 1000, applyHourlyCap: total + 2 }, async b => {
    assert.equal((await post(b, 4)).status, 201);
    assert.equal((await post(b, 5)).status, 201);
    const r = await post(b, 6); assert.equal(r.status, 429);
    assert.match((await r.json()).error, /перегружен/);
  });
});

test('публичная страница /apply отдаётся без входа', async () => {
  for (const u of ['/apply', '/apply.html']) {
    const r = await fetch(base + u);
    assert.equal(r.status, 200, u);
    assert.match(r.headers.get('content-type'), /html/);
    assert.match(await r.text(), /id="applyForm"/);
  }
});

test('выход, прочее: logout, 404 API, битый JSON, заголовки безопасности', async () => {
  const bad = await fetch(base + '/api/students', { method: 'POST', headers: { 'Content-Type': 'application/json', Cookie: cookie }, body: '{oops' });
  assert.equal(bad.status, 400);
  assert.equal((await call('GET', '/api/nothing')).status, 404);
  const page = await fetch(base + '/');
  assert.equal(page.status, 200);
  assert.match(page.headers.get('content-security-policy'), /script-src 'self'/);
  assert.equal(page.headers.get('x-powered-by'), null);
  await call('POST', '/api/auth/logout');
  const r = await call('GET', '/api/bootstrap', null, { auth: false });
  assert.equal(r.status, 401);
});

test('демо-данные: seed заполняет базу и не затирает без --force', async () => {
  const t = tmpDb(); const d2 = await openDb(t.cfg); await d2.init();
  try {
    assert.equal(await seed(d2), true);
    assert.ok((await d2.one('SELECT COUNT(*) n FROM students')).n >= 10);
    assert.ok((await d2.one('SELECT COUNT(*) n FROM payments')).n > 10);
    assert.ok((await d2.one('SELECT COUNT(*) n FROM attendance')).n > 20);
    assert.equal(await seed(d2), false);
    assert.equal(await seed(d2, { force: true }), true);
  } finally { d2.close(); fs.rmSync(t.dir, { recursive: true, force: true }); }
});
