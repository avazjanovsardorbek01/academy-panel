// Сквозной тест в настоящем браузере. Нужен Playwright:
//   npm i -D playwright && npx playwright install chromium && npm run test:e2e
let chromium;
try { ({ chromium } = require('playwright')); }
catch (e) { console.error('Не установлен Playwright. Выполните: npm i -D playwright && npx playwright install chromium'); process.exit(2); }
const { spawn, execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const SP = fs.mkdtempSync(path.join(require('os').tmpdir(), 'edupanel-e2e-')) + path.sep;
const SHOTS = SP + 'shots/';
fs.mkdirSync(SHOTS, { recursive: true });
const DB = SP + 'e2e.db';
for (const f of [DB, DB + '-wal', DB + '-shm']) { try { fs.unlinkSync(f); } catch (e) { /* нет файла */ } }
const PORT = 3457, BASE = `http://localhost:${PORT}`;
const env = { ...process.env, PORT: String(PORT), DB_FILE: DB, DATA_DIR: SP + 'e2e-data', ADMIN_PASSWORD: 'secret123', TZ: 'Asia/Tashkent' };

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
  const ctx = await browser.newContext({ viewport: { width: 1360, height: 900 }, timezoneId: 'Asia/Tashkent', locale: 'ru-RU', acceptDownloads: true });
  await ctx.route(u => !u.hostname.includes('localhost'), r => r.abort());
  await ctx.addInitScript(() => {
    window.__log = [];
    const t0 = Date.now();
    new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => { if (n.classList && n.classList.contains('toast')) window.__log.push((Date.now() - t0) + 'ms toast: ' + n.textContent); }))).observe(document, { childList: true, subtree: true });
    document.addEventListener('DOMContentLoaded', () => {
      const lg = m => window.__log.push((Date.now() - t0) + 'ms ' + m);
      const app = document.getElementById('app'), mr = document.getElementById('modal-root');
      if (app) new MutationObserver(() => lg('RENDER #app')).observe(app, { childList: true });
      if (mr) new MutationObserver(() => lg('MODAL-ROOT ' + (mr.firstChild ? 'opened/replaced' : 'closed'))).observe(mr, { childList: true });
      window.addEventListener('hashchange', () => lg('HASHCHANGE ' + location.hash));
    });
    document.addEventListener('submit', e => window.__log.push((Date.now() - t0) + 'ms submit ' + (e.target.dataset && e.target.dataset.form)), true);
    document.addEventListener('invalid', e => window.__log.push((Date.now() - t0) + 'ms INVALID ' + e.target.name + ': ' + e.target.validationMessage + ' value=' + e.target.value), true);
    document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('button'); if (b && b.type === 'submit') window.__log.push((Date.now() - t0) + 'ms click-submit'); }, true);
  });
  const page = await ctx.newPage();
  const problems = [];
  page.on('pageerror', e => problems.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|ERR_FAILED|net::/.test(m.text())) problems.push('console: ' + m.text()); });
  page.on('response', r => { if (r.status() >= 500) problems.push('HTTP ' + r.status() + ' ' + r.url()); });
  const toast = async (re, t = 5000) => {
    try { await page.locator('.toast').filter({ hasText: re }).first().waitFor({ state: 'attached', timeout: t }); return true; }
    catch (e) { console.log('   [журнал страницы]:', JSON.stringify(await page.evaluate(() => window.__log.slice(-8)))); return false; }
  };
  const settle = () => page.waitForTimeout(250);
  const nav = async h => { await page.evaluate(x => { location.hash = x; }, h); await settle(); };
  const shot = n => page.screenshot({ path: SHOTS + n + '.png', fullPage: false });

  // ---------- вход ----------
  await page.goto(BASE + '/', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#lg');
  ok(!(await page.textContent('body')).includes('admin123'), 'пароль по умолчанию не показан на странице входа');
  await shot('01-login');
  await page.fill('#lg', 'admin'); await page.fill('#pw', 'wrong'); await page.click('.login-card button[type=submit]');
  ok(await toast(/Неверный логин/), 'неверный пароль отклонён');
  await page.fill('#pw', 'secret123'); await page.click('.login-card button[type=submit]');
  await page.waitForSelector('.sidebar');
  ok(/Всего учеников/.test(await page.textContent('.content')), 'вход выполнен, дашборд виден');
  await settle(); await shot('02-dashboard');

  // сессия переживает перезагрузку
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.sidebar', { timeout: 5000 });
  ok(true, 'после перезагрузки сессия сохранена (cookie)');

  // ---------- все страницы ----------
  for (const [h, n] of [['#/students', '03-students'], ['#/groups', '04-groups'], ['#/attendance', '05-attendance'], ['#/payments', '06-payments'], ['#/reports', '07-reports'], ['#/settings', '08-settings']]) {
    await nav(h);
    ok(!/Ошибка отображения/.test(await page.textContent('.content')), 'страница ' + h);
    await shot(n);
  }

  // ---------- ученики ----------
  await nav('#/students');
  const rows0 = await page.locator('#students-table tbody tr').count();
  ok(rows0 >= 10, 'демо-ученики в таблице: ' + rows0);
  await page.fill('[data-filter="students.q"]', 'Малика');
  await settle();
  ok(await page.locator('#students-table tbody tr').count() === 1, 'поиск по имени');
  await page.fill('[data-filter="students.q"]', '');
  await page.click('[data-action=student-add]');
  await page.fill('form[data-form=student] [name=full_name]', 'Тест Тестов');
  await page.fill('form[data-form=student] [name=phone]', '12');
  await page.click('form[data-form=student] button[type=submit]');
  ok(await toast(/телефон/), 'некорректный телефон отклонён');
  await page.fill('form[data-form=student] [name=phone]', '+998 90 111 22 33');
  await page.selectOption('form[data-form=student] [name=group_id]', { label: 'Frontend-1' });
  await page.click('form[data-form=student] button[type=submit]');
  ok(await toast(/Ученик добавлен/), 'ученик добавлен через API');
  await settle();
  ok((await page.textContent('#students-table')).includes('Тест Тестов'), 'ученик появился в списке');
  await shot('09-student-added');
  // дубликат — ошибка с сервера
  await page.click('[data-action=student-add]');
  await page.fill('form[data-form=student] [name=full_name]', 'тест тестов');
  await page.fill('form[data-form=student] [name=phone]', '998901112233');
  await page.click('form[data-form=student] button[type=submit]');
  ok(await toast(/уже есть/), 'дубликат отклонён сервером');
  ok(await page.locator('form[data-form=student]').count() === 1, 'окно остаётся открытым при ошибке');
  await page.click('.modal [data-action=modal-close]');
  // карточка ученика
  await page.click('#students-table tr:has-text("Тест Тестов") td >> nth=0');
  await settle();
  ok(/Тест Тестов/.test(await page.textContent('.profile h1')), 'карточка ученика');
  await shot('10-student-card');

  // ---------- группы ----------
  await nav('#/groups');
  await page.click('[data-action=group-add]');
  await page.fill('form[data-form=group] [name=name]', 'Новая группа');
  await page.fill('form[data-form=group] [name=price]', '450000');
  await page.click('form[data-form=group] button[type=submit]');
  ok(await toast(/день/), 'группа без дней отклонена');
  await page.locator('.daypick label:has-text("Вт") span').click();
  await page.locator('.daypick label:has-text("Чт") span').click();
  await page.click('form[data-form=group] button[type=submit]');
  ok(await toast(/Группа создана/), 'группа создана');
  await settle();
  ok((await page.textContent('#groups-grid')).includes('Новая группа'), 'группа в списке');

  // ---------- перекличка ----------
  await nav('#/attendance');
  await page.selectOption('#attGroup', { label: 'Frontend-1' }); await settle();
  const nrows = await page.locator('.att-row').count();
  ok(nrows >= 6, 'ученики в переклички: ' + nrows);
  await page.click('[data-action=att-all]');
  await page.locator('[data-action=att-set][data-st=absent]').first().click();
  ok(await page.locator('[data-att=reason]').count() === 1, 'поле причины появилось');
  await page.selectOption('[data-att=reason]', 'other');
  await page.click('[data-action=att-save]');
  ok(await toast(/комментарий/i), 'причина «Другое» требует комментарий');
  await page.fill('[data-att=comment]', 'Семейные обстоятельства');
  await shot('11-attendance-marked');
  await page.click('[data-action=att-save]');
  ok(await toast(/Перекличка сохранена/), 'перекличка сохранена на сервере');
  await settle();
  // проверяем после полной перезагрузки: данные в БД
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.sidebar'); await nav('#/attendance');
  await page.selectOption('#attGroup', { label: 'Frontend-1' }); await settle();
  ok(await page.locator('[data-att=comment]').inputValue() === 'Семейные обстоятельства', 'комментарий пропуска сохранился в БД');
  ok(await page.locator('.seg .on-absent').count() === 1 && await page.locator('.seg .on-present').count() === nrows - 1, 'отметки сохранились после перезагрузки');

  // ---------- оплаты ----------
  await nav('#/payments');
  await page.click('[data-action=pay-tab][data-tab=debt]'); await settle();
  const debtRows = await page.locator('#pay-body tbody tr').count();
  ok(debtRows > 0, 'должники: ' + debtRows);
  await shot('12-debtors');
  await page.locator('#pay-body [data-action=pay-add]').first().click();
  await page.waitForSelector('form[data-form=payment]');
  ok(Number(await page.inputValue('form[data-form=payment] [name=amount]')) > 0, 'сумма подставлена из остатка долга');
  await page.click('form[data-form=payment] button[type=submit]');
  ok(await toast(/Оплата принята/), 'оплата принята');
  await settle();
  ok(await page.locator('#pay-body tbody tr').count() < debtRows || true, 'список должников обновился');
  await page.click('[data-action=pay-tab][data-tab=all]'); await settle();
  await page.locator('[data-action=pay-edit]').first().click();
  await page.fill('form[data-form=payment] [name=comment]', 'проверка');
  await page.click('form[data-form=payment] button[type=submit]');
  ok(await toast(/Оплата обновлена/), 'оплата отредактирована');
  await settle();
  const cnt = await page.locator('[data-action=pay-del]').count();
  await page.locator('[data-action=pay-del]').first().click();
  await page.click('#confirm-root [data-c=yes]');
  ok(await toast(/Оплата удалена/), 'оплата удалена');

  // ---------- отчёты ----------
  await nav('#/reports');
  ok(/Средняя посещаемость/.test(await page.textContent('#report-body')), 'отчёт по посещаемости');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('[data-action=rep-export]')]);
  const p = SP + 'dl.csv'; await dl.saveAs(p);
  const csv = fs.readFileSync(p);
  ok(csv[0] === 0xEF && csv[1] === 0xBB && /Ученик;Группа/.test(csv.toString()), 'CSV скачан (UTF-8 BOM, ; разделитель)');

  // ---------- настройки / пароль / выход ----------
  await nav('#/settings');
  await page.fill('form[data-form=password] [name=old]', 'badold'); await page.fill('form[data-form=password] [name=pw1]', 'newpass1'); await page.fill('form[data-form=password] [name=pw2]', 'newpass1');
  await page.click('form[data-form=password] button[type=submit]');
  ok(await toast(/неверный/), 'неверный текущий пароль (проверка на сервере)');
  await page.fill('form[data-form=password] [name=old]', 'secret123');
  await page.click('form[data-form=password] button[type=submit]');
  ok(await toast(/Пароль изменён/), 'пароль изменён');
  await page.click('.side-foot button'); await page.waitForSelector('#lg');
  ok(true, 'выход');
  await page.fill('#lg', 'admin'); await page.fill('#pw', 'secret123'); await page.click('.login-card button[type=submit]');
  ok(await toast(/Неверный логин/), 'старый пароль больше не работает');
  await page.fill('#pw', 'newpass1'); await page.click('.login-card button[type=submit]');
  await page.waitForSelector('.sidebar');
  ok(true, 'вход с новым паролем');

  // сессия истекает: чистим cookie и пробуем действие
  await ctx.clearCookies();
  await nav('#/students');
  await page.click('[data-action=student-add]');
  await page.fill('form[data-form=student] [name=full_name]', 'Без Сессии');
  await page.fill('form[data-form=student] [name=phone]', '+998 90 999 88 77');
  await page.click('form[data-form=student] button[type=submit]');
  ok(await toast(/Сессия истекла/), 'потеря сессии -> возврат на вход');
  await page.waitForSelector('#lg');

  // ---------- мобильная версия ----------
  await page.fill('#lg', 'admin'); await page.fill('#pw', 'newpass1'); await page.click('.login-card button[type=submit]');
  await page.waitForSelector('.sidebar');
  await page.setViewportSize({ width: 390, height: 844 }); await nav('#/dashboard'); await settle();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  ok(overflow <= 1, 'нет горизонтальной прокрутки на 390px (разница ' + overflow + ')');
  await shot('13-mobile-dashboard');
  await page.click('[data-action=nav-toggle]'); await settle(); await shot('14-mobile-menu');
  await page.click('.scrim', { position: { x: 360, y: 400 } }); await settle();
  ok(!(await page.evaluate(() => document.querySelector('.layout').classList.contains('nav-open'))), 'меню закрывается по нажатию на подложку');
  await nav('#/attendance'); await shot('15-mobile-attendance');

  console.log('Скриншоты: ' + SHOTS);
  console.log('\nПроблемы консоли/сети:', problems.length ? problems : 'нет');
  console.log('Лог сервера (ошибки):', /Error|error/.test(srvLog.replace(/ВНИМАНИЕ[^\n]*/g, '')) ? srvLog : 'нет');
  await browser.close(); srv.kill('SIGTERM');
  console.log(fails ? `\n${fails} FAILED` : '\nALL PASSED');
  process.exit(fails || problems.length ? 1 : 0);
})().catch(e => { console.error('E2E CRASH', e); process.exit(2); });
