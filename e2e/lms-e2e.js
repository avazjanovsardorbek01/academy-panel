// Сквозной тест LMS в браузере: администратор выдаёт доступы → преподаватель ведёт курс → ученик учится.
//   npm i -D playwright && npx playwright install chromium && npm run test:e2e:lms
let chromium;
try { ({ chromium } = require('playwright')); }
catch (e) { console.error('Не установлен Playwright. Выполните: npm i -D playwright && npx playwright install chromium'); process.exit(2); }
const { spawn, execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const SP = fs.mkdtempSync(path.join(require('os').tmpdir(), 'edupanel-lms-')) + path.sep;
const SHOTS = SP + 'shots/'; fs.mkdirSync(SHOTS, { recursive: true });
const DB = SP + 'lms.db';
const PORT = 3458, BASE = `http://localhost:${PORT}`;
const env = { ...process.env, PORT: String(PORT), DB_FILE: DB, DATA_DIR: SP + 'data', ADMIN_PASSWORD: 'secret123', TZ: 'Asia/Tashkent' };

let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('FAIL:', m); } else console.log('ok  :', m); };

(async () => {
  execFileSync('node', [ROOT + '/server/seed.js'], { env, stdio: 'pipe' });
  const srv = spawn('node', [ROOT + '/server/index.js'], { env, stdio: ['ignore', 'pipe', 'pipe'] });
  let srvLog = ''; srv.stdout.on('data', d => srvLog += d); srv.stderr.on('data', d => srvLog += d);
  process.on('exit', () => { try { srv.kill('SIGKILL'); } catch (e) { /* уже остановлен */ } });
  for (let i = 0; i < 50 && !/запущен/.test(srvLog); i++) await new Promise(r => setTimeout(r, 100));
  ok(/запущен/.test(srvLog), 'сервер стартовал');

  const browser = await chromium.launch();
  const problems = [];
  const open = async (w = 1360, h = 900) => {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, timezoneId: 'Asia/Tashkent', locale: 'ru-RU' });
    await ctx.route(u => !u.hostname.includes('localhost'), r => r.abort());
    const p = await ctx.newPage();
    p.on('pageerror', e => problems.push('pageerror: ' + e.message));
    p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::/.test(m.text())) problems.push('console: ' + m.text()); });
    return { ctx, p };
  };
  const toast = (p, re, t = 5000) => p.locator('.toast').filter({ hasText: re }).first().waitFor({ state: 'attached', timeout: t }).then(() => true, () => false);
  const lmsLogin = async (p, login, pw) => {
    await p.goto(BASE + '/lms'); await p.fill('[name=login]', login); await p.fill('[name=password]', pw); await p.click('button[type=submit]');
    return p.waitForSelector('#view', { timeout: 5000 }).then(() => true, () => false);
  };
  const hash = (p, h) => p.evaluate(x => { location.hash = x; }, h).then(() => p.waitForTimeout(500));

  // ---------- администратор: раздел «Доступы LMS» ----------
  const adm = await open(); const a = adm.p;
  await a.goto(BASE + '/'); await a.fill('#lg', 'admin'); await a.fill('#pw', 'secret123'); await a.click('.login-card button[type=submit]');
  await a.waitForSelector('.sidebar');
  await a.click('.nav a[href="#/access"]'); await a.waitForTimeout(400);
  ok(await a.locator('#teachers-card tbody tr').count() === 2, 'в «Доступах» видны 2 демо-преподавателя');
  ok(/\/lms/.test(await a.textContent('.notice')), 'показан адрес кабинета /lms');
  await a.screenshot({ path: SHOTS + '01-access.png' });

  await a.click('[data-action=teacher-new]');
  await a.fill('form[data-form=teacher] [name=full_name]', 'Тест Учителев');
  await a.fill('form[data-form=teacher] [name=login]', 'tuchitel');
  const tpw = await a.inputValue('form[data-form=teacher] [name=password]');
  ok(tpw.length >= 6, 'пароль преподавателя сгенерирован');
  await a.click('form[data-form=teacher] button[type=submit]');
  ok(await toast(a, /Преподаватель добавлен/), 'преподаватель создан');
  await a.fill('form[data-form=teacher] [name=login]', '').catch(() => 0);

  await a.locator('#teachers-card tr', { hasText: 'Тест Учителев' }).locator('[data-action=teacher-groups]').click();
  await a.locator('form[data-form=tgroups] label.check', { hasText: 'English B1' }).locator('input').check();
  await a.click('form[data-form=tgroups] button[type=submit]');
  ok(await toast(a, /Группы преподавателя сохранены/), 'преподавателю назначена группа English B1');
  await a.waitForTimeout(500);
  ok(await a.locator('#teachers-card tr', { hasText: 'Тест Учителев' }).getByText('English B1').count() === 1, 'группа видна у преподавателя');

  // массовая выдача доступов группе English B1
  const gid = await a.locator('select[data-filter="access.group"] option', { hasText: 'English B1' }).getAttribute('value');
  await a.selectOption('select[data-filter="access.group"]', gid); await a.waitForTimeout(300);
  await a.click('[data-action=acc-bulk]');
  await a.waitForSelector('#bulk-text', { state: 'attached', timeout: 5000 });
  const rows = a.locator('.modal tbody tr'); const nRows = await rows.count();
  ok(nRows >= 3, `массово выданы доступы: ${nRows} учеников`);
  const sLogin = (await rows.first().locator('code').nth(0).textContent()).trim(), sPass = (await rows.first().locator('code').nth(1).textContent()).trim();
  const sName = (await rows.first().locator('td').first().textContent()).trim();
  await a.screenshot({ path: SHOTS + '02-bulk.png' });
  await a.click('.modal [data-action=modal-close]');
  ok(await a.locator('#acc-list tbody tr').filter({ hasText: sLogin }).count() === 1, 'логин ученика виден в списке');

  // ---------- преподаватель ----------
  const tch = await open(); const t = tch.p;
  ok(await lmsLogin(t, 'tuchitel', 'wrong-password') === false, 'с неверным паролем не пускает');
  ok(await lmsLogin(t, 'tuchitel', tpw), 'преподаватель вошёл');
  await t.waitForSelector('a.course', { timeout: 5000 }).catch(() => 0);
  ok(await t.locator('a.course').count() === 1 && /English B1/.test(await t.textContent('#view')), 'видна только назначенная группа');
  await t.click('a.course'); await t.waitForTimeout(500);
  await t.click('[data-action=lesson-new]');
  await t.fill('form[data-form=lesson] [name=title]', 'Present Simple');
  await t.fill('form[data-form=lesson] [name=body]', '## Правило\n**I work**, he works.\n- пункт');
  await t.fill('form[data-form=lesson] [name=video_url]', 'https://youtu.be/dQw4w9WgXcQ');
  await t.check('form[data-form=lesson] [name=published]');
  await t.click('form[data-form=lesson] button[type=submit]');
  ok(await toast(t, /Урок сохранён/), 'урок создан и опубликован');
  await t.click('.tabs a[href$="/tasks"]'); await t.waitForTimeout(400);
  await t.click('[data-action=task-new]');
  await t.fill('form[data-form=task] [name=title]', 'Пять предложений');
  await t.fill('form[data-form=task] [name=description]', 'Напишите 5 предложений в Present Simple.');
  await t.click('form[data-form=task] button[type=submit]');
  ok(await toast(t, /Задание сохранено/), 'задание создано');
  await t.click('.tabs a[href$="/quizzes"]'); await t.waitForTimeout(400);
  await t.click('a:has-text("Новый тест")'); await t.waitForTimeout(500);
  await t.fill('[data-qf=title]', 'Мини-тест');
  await t.fill('[data-qt="0"]', 'Выберите правильную форму: He ___ work.');
  await t.fill('[data-qo="0:0"]', 'work'); await t.fill('[data-qo="0:1"]', 'works'); await t.check('[data-qc="0"][value="1"]');
  await t.check('[data-qf=published]');
  await t.click('button[data-action=qe-save] >> nth=0');
  ok(await toast(t, /Тест сохранён/), 'тест создан и опубликован');
  await t.screenshot({ path: SHOTS + '03-teacher-quizzes.png' });

  // ---------- ученик: курс, урок-слайды, задание, тест с сердечками ----------
  const stu = await open(); const s = stu.p;
  const stats = pg => pg.evaluate(async () => (await fetch('/api/lms/student/stats')).json());
  ok(await lmsLogin(s, sLogin, sPass), 'ученик вошёл по выданному логину');
  ok(/Привет/.test(await s.textContent('.hero h1')) && await s.locator('.hero .chip').count() >= 2, 'главная: баннер с приветствием, баллами и коинами');
  await s.screenshot({ path: SHOTS + '04-student-home.png' });
  ok(await s.locator('a.cc').count() === 1 && /English|Английский/.test(await s.textContent('#view')), 'на главной виден курс');
  await s.click('a.cc'); await s.waitForTimeout(500);
  ok(await s.locator('.mods a.mod').count() === 3, 'модули курса: уроки, задания, тесты');
  ok(await s.locator('.ti.cur').count() === 1 && /Present Simple/.test(await s.textContent('.ti.cur')), 'в ленте выделен текущий урок');
  await s.screenshot({ path: SHOTS + '05-student-course.png' });
  await s.click('a.go'); await s.waitForSelector('#player');
  ok(await s.locator('.video iframe').count() === 1, 'урок: первый слайд с видео');
  await s.click('[data-action=sl-next]'); await s.waitForTimeout(200);
  ok(await s.locator('.slide .prose strong').count() >= 1 && /Правило/.test(await s.textContent('.slide')), 'урок: второй слайд, оформленный текст');
  await s.screenshot({ path: SHOTS + '06-student-lesson.png' });
  await s.click('[data-action=lesson-finish]'); await s.waitForSelector('.reward');
  ok(/\+10/.test(await s.textContent('.reward .got')) && /\+5/.test(await s.textContent('.reward .got')), 'за урок: +10 баллов и +5 коинов');
  let st = await stats(s);
  ok(st.points === 10 && st.coins === 5, `баланс после урока: 10 баллов, 5 коинов (${st.points}/${st.coins})`);
  await s.goBack().catch(() => 0); await hash(s, '#/c/' + gid); await s.click('a.mod:has-text("Задания")'); await s.waitForTimeout(300);
  await s.click('a.ti:has-text("Пять предложений")'); await s.waitForSelector('form[data-form=submit]');
  await s.fill('form[data-form=submit] [name=text]', 'I work. He works. She works. We work. They work.');
  await s.click('form[data-form=submit] button[type=submit]');
  ok(await toast(s, /Работа отправлена на проверку/), 'работа сдана');
  await hash(s, '#/c/' + gid); await s.click('a.mod:has-text("Тесты")'); await s.waitForTimeout(300);
  await s.click('a.ti:has-text("Мини-тест")'); await s.waitForSelector('#qp .qopt');
  ok(await s.locator('.hearts svg').count() === 3, 'тест: три сердечка');
  await s.locator('.qopt', { hasText: 'works' }).click(); await s.click('[data-action=q-check]');
  await s.waitForSelector('.verdict.ok', { timeout: 4000 });
  await s.screenshot({ path: SHOTS + '07-student-quiz.png' });
  await s.click('[data-action=q-next]'); await s.waitForSelector('.reward');
  ok(/\+5/.test(await s.textContent('.reward .got')), 'тест пройден: +5 баллов');
  st = await stats(s);
  ok(st.points === 15 && st.coins === 6, `баланс после теста: 15 баллов, 6 коинов (${st.points}/${st.coins})`);
  await hash(s, '#/c/' + gid); await s.click('a.mod:has-text("Тесты")'); await s.click('a.ti:has-text("Мини-тест")'); await s.waitForSelector('#qp .qopt');
  await s.locator('.qopt', { hasText: 'works' }).click(); await s.click('[data-action=q-check]'); await s.waitForSelector('.verdict.ok'); await s.click('[data-action=q-next]'); await s.waitForSelector('.reward');
  st = await stats(s);
  ok(st.points === 15, 'повторное прохождение теста баллы не накручивает (' + st.points + ')');

  // ---------- преподаватель проверяет ----------
  await t.click('.tabs a[href$="/tasks"]'); await t.waitForTimeout(500);
  ok(await t.locator('.badge.warn', { hasText: 'Проверить: 1' }).count() >= 1, 'у преподавателя горит «Проверить: 1»');
  await t.click('a.btn:has-text("Работы")'); await t.waitForTimeout(500);
  const card = t.locator('.sub', { hasText: sName });
  await card.locator('[name=score]').fill('85'); await card.locator('[name=feedback]').fill('Хорошо, следи за артиклями');
  await card.locator('button[data-status=graded]').click();
  ok(await toast(t, /Оценка сохранена/), 'оценка поставлена');
  st = await stats(s);
  ok(st.points === 100 && st.coins === 14, `за оценку 85: +85 баллов и +8 коинов (${st.points}/${st.coins})`);
  await card.locator('[name=score]').fill('90'); await card.locator('button[data-status=graded]').click(); await t.waitForTimeout(600);
  st = await stats(s);
  ok(st.points === 105, 'при перепроверке начисляется только разница (' + st.points + ')');

  await hash(s, '#/grades');
  ok(/90\/100/.test(await s.textContent('#view')) && /следи за артиклями/.test(await s.textContent('#view')), 'ученик видит оценку и комментарий');
  await s.screenshot({ path: SHOTS + '08-grades.png' });
  await hash(s, '#/rating');
  ok(await s.locator('.podium .pod').count() >= 1 && await s.locator('.pod.me, .lrow.me').count() === 1, 'рейтинг: пьедестал и моя строка');
  await s.click('[data-s=all]'); await s.waitForTimeout(500);
  ok(await s.locator('.seg button.on', { hasText: 'Все' }).count() === 1, 'рейтинг: вкладка «Все»');
  await s.screenshot({ path: SHOTS + '09-rating.png' });
  await hash(s, '#/shop'); await s.waitForSelector('.pgrid');
  ok(await s.locator('.pgrid [data-action=cart-add]:not([disabled])').count() >= 1 && /Нужно ещё/.test(await s.textContent('.pgrid')), 'магазин: доступные товары и «Нужно ещё N коинов»');
  const over = await s.evaluate(async () => { const r = await fetch('/api/lms/student/shop'); const d = await r.json(); const p = d.products.find(x => x.price > d.coins); const o = await fetch('/api/lms/student/shop/order', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ items: [{ product_id: p.id, qty: 1 }] }) }); return o.status; });
  ok(over === 409, 'покупка без нужной суммы коинов отклонена (' + over + ')');

  // ---------- код-задание, рейтинг и магазин у демо-ученика ----------
  const dem = await open(); const d1 = dem.p;
  ok(await lmsLogin(d1, 'javohir', 'student123'), 'демо-ученик вошёл');
  const info = await d1.evaluate(async () => { const h = await (await fetch('/api/lms/student/home')).json(); const g = h.groups[0].id; const c = await (await fetch('/api/lms/student/groups/' + g)).json(); return { g, a: c.assignments.find(x => x.kind === 'code').id }; });
  await hash(d1, `#/c/${info.g}/task/${info.a}`); await d1.waitForSelector('#editor');
  ok(/Раскрась заголовок|заголовок/i.test(await d1.textContent('#editor')), 'редактор открывается на вкладке с заданием');
  await d1.click('[data-action=tab-file][data-f="index.html"]'); await d1.waitForSelector('#ta', { state: 'visible' });
  ok(await d1.locator('[data-action=tab-file]').count() >= 2 && /index\.html/.test(await d1.textContent('#editor')), 'редактор: вкладки файлов');
  await d1.fill('#ta', '<!DOCTYPE html><html><body><h1 id="x" style="color:blue">Привет, NextCode!</h1><button id="b" onclick="document.getElementById(\'x\').textContent=\'Привет!\'">Нажми</button></body></html>');
  await d1.click('[data-action=run] >> nth=0'); await d1.waitForTimeout(1200);
  const fr = d1.frameLocator('#pv');
  ok(/NextCode/.test(await fr.locator('#x').textContent({ timeout: 4000 }).catch(() => '')), 'живой просмотр: страница показана в песочнице');
  await fr.locator('#b').click({ timeout: 3000 }).catch(() => 0);
  ok(/Привет!/.test(await fr.locator('#x').textContent().catch(() => '')) && !/NextCode/.test(await fr.locator('#x').textContent().catch(() => 'NextCode')), 'JavaScript из кода ученика выполняется в песочнице');
  const sbx = await d1.evaluate(async () => { try { return String(await fetch('/api/sandbox').then(r => r.headers.get('content-security-policy'))).includes("connect-src 'none'"); } catch (e) { return false; } });
  ok(sbx, 'у песочницы запрещены сетевые запросы (connect-src none)');
  await d1.screenshot({ path: SHOTS + '10-code-editor.png' });
  await d1.click('[data-action=submit-code]');
  ok(await toast(d1, /Работа отправлена на проверку/), 'код сдан на проверку');
  const own = await d1.evaluate(async () => { const r = await fetch('/api/lms/teacher/groups'); return r.status; });
  ok(own === 403 || own === 401, 'ученику недоступны методы преподавателя (' + own + ')');
  const before = await stats(d1);
  await hash(d1, '#/shop'); await d1.waitForSelector('.pgrid');
  await d1.locator('.pgrid [data-action=cart-add]:not([disabled])').first().click();
  await d1.click('[data-action=cart]'); await d1.waitForSelector('[data-action=order]');
  await d1.screenshot({ path: SHOTS + '11-cart.png' });
  await d1.click('[data-action=order]'); await d1.waitForSelector('.modal .reward');
  const after1 = await stats(d1);
  ok(after1.coins < before.coins && after1.points === before.points, `покупка списала коины, баллы не тронуты (${before.coins} → ${after1.coins})`);

  // преподаватель Азиз видит код и запускает его
  const az = await open(); const a2 = az.p;
  ok(await lmsLogin(a2, 'aziz', 'teacher123'), 'демо-преподаватель вошёл');
  await hash(a2, `#/g/${info.g}/task/${info.a}`);
  await a2.click('[data-action=code-run]'); await a2.waitForSelector('#tpv');
  ok(/NextCode|Привет/.test(await a2.frameLocator('#tpv').locator('#x').textContent({ timeout: 5000 }).catch(() => '')), 'преподаватель запускает код ученика');
  await a2.screenshot({ path: SHOTS + '12-teacher-code.png' });

  // ---------- администратор: магазин ----------
  await a.click('.nav a[href="#/shop"]'); await a.waitForSelector('#shop-root .tabs');
  ok(await a.locator('#shop-root tbody tr').filter({ hasText: 'Новый' }).count() >= 1, 'админка: заказ ученика виден со статусом «Новый»');
  await a.screenshot({ path: SHOTS + '13-admin-shop.png' });
  await a.locator('#shop-root tbody tr').filter({ hasText: 'Новый' }).first().locator('[data-action=order-done]').click();
  ok(await toast(a, /выданным/), 'заказ отмечен выданным');
  await a.click('[data-action=shop-tab][data-tab=products]');
  await a.click('[data-action=product-new]');
  await a.fill('form[data-form=product] [name=title]', 'Блокнот NextCode'); await a.fill('form[data-form=product] [name=price]', '12'); await a.fill('form[data-form=product] [name=stock]', '4');
  await a.click('form[data-form=product] button[type=submit]');
  ok(await toast(a, /Товар сохранён/) && await a.locator('#shop-root tr', { hasText: 'Блокнот NextCode' }).count() === 1, 'админка: товар добавлен');
  await a.click('[data-action=shop-tab][data-tab=points]');
  await a.selectOption('form[data-form=adjust] [name=student_id]', { label: sName }); await a.fill('form[data-form=adjust] [name=points]', '50'); await a.fill('form[data-form=adjust] [name=coins]', '7');
  await a.fill('form[data-form=adjust] [name=reason]', 'Победа в хакатоне'); await a.click('form[data-form=adjust] button[type=submit]');
  ok(await toast(a, /Готово/), 'админка: начислены баллы и коины');
  st = await stats(s);
  ok(st.points === 155 && st.coins === 22, `ученик получил начисление: 155 баллов, 22 коина (${st.points}/${st.coins})`);
  await a.screenshot({ path: SHOTS + '14-admin-points.png' });

  // ---------- безопасность ролей ----------
  const r1 = await s.evaluate(async () => (await fetch('/api/lms/teacher/groups')).status);
  ok(r1 === 403 || r1 === 401, 'ученику недоступны методы преподавателя (' + r1 + ')');
  const r2 = await t.evaluate(async () => (await fetch('/api/students')).status);
  ok(r2 === 401 || r2 === 403 || r2 === 404, 'преподаватель не видит админские данные (' + r2 + ')');

  // ---------- отключение доступа администратором ----------
  await a.click('.nav a[href="#/access"]'); await a.waitForSelector('#teachers-card');
  await a.locator('#teachers-card tr', { hasText: 'Тест Учителев' }).locator('[data-action=teacher-edit]').click();
  await a.selectOption('form[data-form=teacher] [name=status]', 'disabled'); await a.click('form[data-form=teacher] button[type=submit]');
  ok(await toast(a, /Преподаватель обновлён/), 'преподаватель отключён');
  const after = await t.evaluate(async () => (await fetch('/api/lms/teacher/groups')).status);
  ok(after === 401 || after === 403, 'сессия отключённого преподавателя закрыта (' + after + ')');

  // ---------- языки ----------
  const ln = await open(390, 800); const l = ln.p;
  await l.goto(BASE + '/lms'); await l.waitForTimeout(300);
  ok(/Вход/.test(await l.textContent('.login-card h2')), 'по умолчанию русский');
  await l.click('.login-card [data-lang=ky]'); await l.waitForTimeout(400);
  ok(/Кирүү/.test(await l.textContent('.login-card h2')), 'кыргызский: «Кирүү»');
  await l.click('.login-card [data-lang=uz]'); await l.waitForTimeout(400);
  ok(/Kirish/.test(await l.textContent('.login-card h2')), 'узбекский: «Kirish»');
  await l.reload(); await l.waitForTimeout(400);
  ok(/Kirish/.test(await l.textContent('.login-card h2')), 'выбранный язык сохраняется после перезагрузки');
  await l.fill('[name=login]', 'javohir'); await l.fill('[name=password]', 'student123'); await l.click('button[type=submit]'); await l.waitForTimeout(900);
  ok(/Salom/.test(await l.textContent('h1')) && /Kurslar/.test(await l.textContent('#nav')), 'кабинет ученика на узбекском');
  const ov = await l.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  ok(ov <= 1, 'нет горизонтальной прокрутки на 390px (разница ' + ov + ')');
  await l.screenshot({ path: SHOTS + '15-uz-mobile.png' });
  const cyr = await l.evaluate(() => [...document.querySelectorAll('.hero *, .sh-nav *, .rows .item')].filter(e => !e.children.length && /[А-Яа-яЁё]/.test(e.textContent) && !/^[А-ЯЁ][а-яё]+(,| \w\.)?!?$/.test(e.textContent.trim()) && !/^[A-Za-z]+, [А-ЯЁ][а-яё]+!$/.test(e.textContent.trim()) && !e.closest('.tx b')).map(e => e.textContent.trim()).slice(0, 5));
  ok(cyr.length === 0, 'на узбекском в шапке и баннере нет русских фраз ' + JSON.stringify(cyr));
  await l.click('[data-action=menu]'); await l.click('.modal [data-lang=ru]'); await l.waitForTimeout(700);
  ok(/Привет/.test(await l.textContent('h1')), 'обратно на русский без перезагрузки');

  console.log('Скриншоты: ' + SHOTS);
  console.log('\nПроблемы консоли/сети:', problems.length ? problems : 'нет');
  console.log('Лог сервера (ошибки):', /Error|error/.test(srvLog.replace(/ВНИМАНИЕ[^\n]*/g, '')) ? srvLog : 'нет');
  await browser.close(); srv.kill('SIGTERM');
  console.log(fails ? `\n${fails} FAILED` : '\nALL PASSED');
  process.exit(fails || problems.length ? 1 : 0);
})().catch(e => { console.error('E2E CRASH', e); process.exit(2); });
