(() => {
'use strict';

/* =====================================================================
   Утилиты
   ===================================================================== */
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
const sum = (a, f = x => x) => a.reduce((s, x) => s + (Number(f(x)) || 0), 0);
const pad = n => String(n).padStart(2, '0');
const fmtISO = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const parseISO = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const todayStr = () => fmtISO(new Date());
const addDays = (iso, n) => { const d = parseISO(iso); d.setDate(d.getDate() + n); return fmtISO(d); };
const curMonth = () => todayStr().slice(0, 7);
const monthStart = iso => iso.slice(0, 7) + '-01';
const prevMonth = m => { let [y, mo] = m.split('-').map(Number); mo--; if (mo === 0) { mo = 12; y--; } return y + '-' + pad(mo); };
const monthRange = m => { const [y, mo] = m.split('-').map(Number); return [m + '-01', m + '-' + pad(new Date(y, mo, 0).getDate())]; };
const MONTHS = ['Январь','Февраль','Март','Апрель','Май','Июнь','Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь'];
const MONTHS_S = ['янв','фев','мар','апр','май','июн','июл','авг','сен','окт','ноя','дек'];
const monthLabel = m => { const [y, mo] = m.split('-').map(Number); return (MONTHS[mo - 1] || m) + ' ' + y; };
const fmtDate = iso => iso ? iso.split('-').reverse().join('.') : '—';
const money = n => new Intl.NumberFormat('ru-RU').format(Math.round(Number(n) || 0)).replace(/\u00a0/g, ' ') + ' сум';
const moneyShort = n => { n = Number(n) || 0; if (n >= 1e6) return (n / 1e6).toFixed(n % 1e6 ? 1 : 0).replace('.0', '') + ' млн'; if (n >= 1e3) return Math.round(n / 1e3) + ' тыс'; return String(n); };
const byName = (a, b) => a.full_name.localeCompare(b.full_name, 'ru');
const initials = n => n.trim().split(/\s+/).slice(0, 2).map(w => w[0] || '').join('').toUpperCase() || '?';
const COLORS = ['#6366f1','#8b5cf6','#0ea5e9','#10b981','#f59e0b','#ec4899','#14b8a6','#ef4444','#3b82f6'];
const colorOf = s => { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return COLORS[h % COLORS.length]; };
const avatar = (name, cls = '') => `<span class="avatar ${cls}" style="background:linear-gradient(135deg,${colorOf(name)},${colorOf(name + 'x')})">${esc(initials(name))}</span>`;
const validPhone = p => { const d = String(p).replace(/\D/g, ''); return d.length >= 9 && d.length <= 13 && /^[\d\s()+\-]+$/.test(p); };

/* иконки (feather-стиль) */
const IC = {
  gift:'<polyline points="20 12 20 22 4 22 4 12"/><rect x="2" y="7" width="20" height="5"/><line x1="12" y1="22" x2="12" y2="7"/><path d="M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7z"/><path d="M12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7z"/>',
  home:'<path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>',
  users:'<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  layers:'<polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/>',
  check:'<polyline points="9 11 12 14 22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>',
  tick:'<polyline points="20 6 9 17 4 12"/>',
  card:'<rect x="1" y="4" width="22" height="16" rx="2" ry="2"/><line x1="1" y1="10" x2="23" y2="10"/>',
  chart:'<line x1="12" y1="20" x2="12" y2="10"/><line x1="18" y1="20" x2="18" y2="4"/><line x1="6" y1="20" x2="6" y2="16"/>',
  settings:'<line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/>',
  plus:'<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>',
  search:'<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>',
  edit:'<path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>',
  trash:'<polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>',
  archive:'<polyline points="21 8 21 21 3 21 3 8"/><rect x="1" y="3" width="22" height="5"/><line x1="10" y1="12" x2="14" y2="12"/>',
  x:'<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
  menu:'<line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="18" x2="21" y2="18"/>',
  logout:'<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>',
  cal:'<rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>',
  download:'<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
  upload:'<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>',
  arrow:'<line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/>',
  alert:'<circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>',
  repeat:'<polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/>',
  trend:'<polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/><polyline points="17 6 23 6 23 12"/>',
  key:'<circle cx="7.5" cy="15.5" r="4.5"/><path d="M21 2l-9.6 9.6M15.5 7.5l3 3"/>',
  inbox:'<polyline points="22 12 16 12 14 15 10 15 8 12 2 12"/><path d="M5.45 5.11L2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>',
  link:'<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
  cap:'<path d="M22 10L12 5 2 10l10 5 10-5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/>',
  reset:'<polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/>',
  clock:'<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
  user:'<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  phone:'<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z"/>',
};
const ico = (n, s = 18) => `<svg class="ico" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[n] || ''}</svg>`;

/* =====================================================================
   Справочники
   ===================================================================== */
const KEY = 'edupanel_academy_v1';
const SESSION_KEY = 'edupanel_session_v1';
const DAYS = ['Вс','Пн','Вт','Ср','Чт','Пт','Сб'];
const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0];
const ST_STUDENT = { active: 'Активный', frozen: 'Заморожен', left: 'Выбыл', archived: 'В архиве' };
const ST_STUDENT_KIND = { active: 'ok', frozen: 'info', left: 'warn', archived: 'gray' };
const ST_GROUP = { active: 'Активна', closed: 'Закрыта' };
const ATT = { present: 'Пришёл', late: 'Опоздал', absent: 'Не пришёл' };
const REASONS = { sick: 'Болезнь', excused: 'Уважительная причина', no_reason: 'Без причины', other: 'Другое (см. комментарий)' };
const METHODS = { cash: 'Наличные', card: 'Карта', transfer: 'Перевод' };
const PAY_ST = { paid: ['Оплачено', 'ok'], partial: ['Частично', 'warn'], debt: ['Долг', 'bad'] };

/* =====================================================================
   Данные и API (все изменения идут через сервер)
   ===================================================================== */
let db = { students: [], groups: [], enrollments: [], attendance: [], payments: [], applications: [], teachers: [], group_teachers: [], accounts: [] };
let me = { login: '' };
let sessionOn = false;

async function api(method, url, body) {
  let res;
  try {
    res = await fetch(url, {
      method, credentials: 'same-origin',
      headers: body !== undefined ? { 'Content-Type': 'application/json' } : {},
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch (e) { throw new Error('Нет связи с сервером. Проверьте, что он запущен'); }
  let data = null;
  try { data = await res.json(); } catch (e) { /* пустой ответ */ }
  const fail = msg => { const e = new Error(msg); e.expected = true; return e; };   // ожидаемый отказ сервера, не поломка
  if (res.status === 401 && !url.startsWith('/api/auth/login')) {
    sessionOn = false; att.dirty = false; closeModal(); render();
    throw fail('Сессия истекла. Войдите снова');
  }
  if (!res.ok) throw fail((data && data.error) || ('Ошибка сервера (' + res.status + ')'));
  return data;
}
async function reload() {
  const d = await api('GET', '/api/bootstrap');
  db = { students: d.students, groups: d.groups, enrollments: d.enrollments, attendance: d.attendance, payments: d.payments, applications: d.applications || [], teachers: d.teachers || [], group_teachers: d.group_teachers || [], accounts: d.accounts || [] };
  me = d.admin;
}
async function commit() { await reload(); render(); }

/* =====================================================================
   Доступ к данным и расчёты
   ===================================================================== */
const S = id => db.students.find(s => s.id === id);
const G = id => db.groups.find(g => g.id === id);
const coversDate = (e, date) => e.joined_at <= date && (!e.left_at || e.left_at >= date);
const activeEnr = () => db.enrollments.filter(e => !e.left_at);
const findAtt = (sid, gid, date) => db.attendance.find(a => a.student_id === sid && a.group_id === gid && a.date === date);
const groupsOfStudent = sid => activeEnr().filter(e => e.student_id === sid).map(e => G(e.group_id)).filter(Boolean);
const membersOfGroup = gid => activeEnr().filter(e => e.group_id === gid).map(e => S(e.student_id)).filter(Boolean).sort(byName);
const schedText = g => DAY_ORDER.filter(d => g.days.includes(d)).map(d => DAYS[d]).join(' · ') + ' · ' + g.time_start + '–' + g.time_end;

/* начисления за месяц: по каждой активной записи ученик+группа */
function billing(month = curMonth()) {
  const [, me] = monthRange(month); const rows = [];
  for (const e of db.enrollments) {
    if (e.left_at || e.joined_at > me) continue;
    const s = S(e.student_id), g = G(e.group_id);
    if (!s || !g || s.status !== 'active' || g.status !== 'active' || g.start_date > me) continue;
    const price = Number(g.price) || 0;
    const paid = sum(db.payments.filter(p => p.student_id === s.id && p.group_id === g.id && p.period_month === month), p => p.amount);
    const debt = Math.max(0, price - paid);
    rows.push({ student: s, group: g, price, paid, debt, status: debt === 0 ? 'paid' : (paid > 0 ? 'partial' : 'debt') });
  }
  return rows;
}
function studentPayState(sid, bill) {
  const rows = bill.filter(b => b.student.id === sid);
  if (!rows.length) return null;
  const debt = sum(rows, r => r.debt), paid = sum(rows, r => r.paid);
  return debt === 0 ? 'paid' : (paid > 0 ? 'partial' : 'debt');
}
function attStats(recs) {
  const present = recs.filter(a => a.status === 'present').length, late = recs.filter(a => a.status === 'late').length, absent = recs.filter(a => a.status === 'absent').length;
  const total = present + late + absent;
  return { present, late, absent, total, pct: total ? Math.round((present + late) / total * 100) : null };
}
const pctHtml = p => p === null ? '<span class="muted">—</span>' : `<span class="pct ${p >= 85 ? 'ok' : p >= 70 ? 'warn' : 'bad'}">${p}%</span>`;
const badge = (t, k = 'gray') => `<span class="badge ${k}">${esc(t)}</span>`;
const payBadge = st => st ? badge(PAY_ST[st][0], PAY_ST[st][1]) : '<span class="muted">—</span>';
const reasonText = a => a.status === 'absent' ? [REASONS[a.reason] || '', a.comment].filter(Boolean).join(' — ') : (a.comment || '');
const opts = (items, sel, ph) => (ph !== undefined ? `<option value="">${esc(ph)}</option>` : '') + items.map(([v, l]) => `<option value="${esc(v)}"${String(v) === String(sel) ? ' selected' : ''}>${esc(l)}</option>`).join('');
const empty = (title, text = '', icon = 'search', cls = '') => `<div class="empty ${cls}"><div class="eico">${ico(icon, 28)}</div><b>${esc(title)}</b>${text ? `<div>${esc(text)}</div>` : ''}</div>`;

/* =====================================================================
   Уведомления, модалки, подтверждения
   ===================================================================== */
function toast(msg, kind = 'success') {
  const root = $('#toast-root'); if (!root) return;
  const el = document.createElement('div');
  el.className = 'toast ' + kind;
  el.innerHTML = ico(kind === 'error' ? 'alert' : 'tick', 20) + '<span>' + esc(msg) + '</span>';
  root.appendChild(el);
  while (root.children.length > 3) root.firstChild.remove();
  setTimeout(() => el.remove(), kind === 'error' ? 4500 : 3000);
}
function modal(title, body) {
  $('#modal-root').innerHTML = `<div class="backdrop" data-action="modal-backdrop"><div class="modal" role="dialog" aria-modal="true" aria-label="${esc(title)}">
    <div class="modal-h"><h3>${esc(title)}</h3><button class="icon-btn" type="button" data-action="modal-close" aria-label="Закрыть">${ico('x')}</button></div>
    <div class="modal-b">${body}</div></div></div>`;
  document.body.classList.add('lock');
  const first = $('#modal-root input:not([type=hidden]):not([type=checkbox]), #modal-root select');
  if (first) { try { first.focus(); } catch (e) { /* ignore */ } }
}
function closeModal() { $('#modal-root').innerHTML = ''; document.body.classList.remove('lock'); }
function confirmDialog(message, { title = 'Подтвердите действие', ok = 'Подтвердить', danger = true } = {}) {
  return new Promise(resolve => {
    const root = $('#confirm-root');
    root.innerHTML = `<div class="backdrop" data-c="bg"><div class="dialog ${danger ? '' : 'pri'}" role="alertdialog" aria-modal="true">
      <div class="dic">${ico('alert', 26)}</div><h3>${esc(title)}</h3><p>${esc(message)}</p>
      <div class="dialog-foot"><button class="btn ghost" type="button" data-c="no">Отмена</button><button class="btn ${danger ? 'danger' : 'primary'}" type="button" data-c="yes">${esc(ok)}</button></div></div></div>`;
    const done = v => { root.innerHTML = ''; document.removeEventListener('keydown', onKey, true); resolve(v); };
    const onKey = e => { if (e.key === 'Escape') { e.stopPropagation(); done(false); } };
    document.addEventListener('keydown', onKey, true);
    root.querySelector('[data-c=yes]').onclick = () => done(true);
    root.querySelector('[data-c=no]').onclick = () => done(false);
    root.querySelector('[data-c=bg]').onclick = ev => { if (ev.target === ev.currentTarget) done(false); };
    root.querySelector('[data-c=yes]').focus();
  });
}

/* =====================================================================
   Состояние интерфейса
   ===================================================================== */
const ui = {
  filters: {
    students: { q: '', group: '', status: '', debt: '' },
    groups: { status: 'active' },
    payments: { tab: 'all', q: '', group: '', method: '', from: '', to: '' },
    reports: { tab: 'att', from: monthStart(todayStr()), to: todayStr(), group: '' },
    applications: { tab: '', q: '', group: '' }, access: { q: '', group: '' },   // tab '' = автоматически: «Новые», если они есть, иначе «Все»
  },
};
const att = { group: '', date: todayStr(), draft: {}, dirty: false };

/* =====================================================================
   Каркас
   ===================================================================== */
const NAV = [
  ['dashboard', 'Главная', 'home'], ['applications', 'Заявки', 'inbox'], ['students', 'Ученики', 'users'], ['groups', 'Группы', 'layers'],
  ['attendance', 'Перекличка', 'check'], ['payments', 'Оплаты', 'card'], ['reports', 'Отчёты', 'chart'], ['access', 'Доступы LMS', 'key'], ['shop', 'Магазин', 'gift'], ['settings', 'Настройки', 'settings'],
];
function shell(page, content) {
  const title = (NAV.find(n => n[0] === page) || NAV[0])[1];
  const nNew = newApps().length;
  const d = new Date();
  return `<div class="layout">
    <aside class="sidebar">
      <div class="brand"><div class="logo">${ico('cap', 24)}</div><div><b>EduPanel</b><small>Панель администратора</small></div></div>
      <nav class="nav">${NAV.map(([k, l, i]) => `<a href="#/${k}" class="${k === page ? 'active' : ''}">${ico(i, 20)}<span>${l}</span>${k === 'applications' && nNew ? `<em class="nav-badge" title="Новых заявок: ${nNew}">${nNew}</em>` : ''}</a>`).join('')}</nav>
      <div class="side-foot"><span class="av">${esc(initials(me.login))}</span><div><b>${esc(me.login)}</b><small>Администратор</small></div>
      <button type="button" data-action="logout" title="Выйти" aria-label="Выйти">${ico('logout', 18)}</button></div>
    </aside>
    <div class="scrim" data-action="nav-close"></div>
    <div class="main">
      <header class="topbar"><button class="icon-btn burger" type="button" data-action="nav-toggle" aria-label="Меню">${ico('menu', 20)}</button>
        <h2>${esc(title)}</h2><div class="date">${ico('cal', 16)}${DAYS[d.getDay()]}, ${d.getDate()} ${MONTHS_S[d.getMonth()]} ${d.getFullYear()}</div></header>
      <main class="content">${content}</main>
    </div></div>`;
}
const pageHead = (title, sub = '', actions = '') => `<div class="page-head"><div class="grow"><h1>${esc(title)}</h1>${sub ? `<p>${esc(sub)}</p>` : ''}</div>${actions}</div>`;
const backBtn = (href, text) => `<button class="back" type="button" data-action="go" data-href="${href}">${ico('arrow', 16)} ${esc(text)}</button>`;

function loginView() {
  return `<div class="login">
    <div class="login-art"><div class="brand" style="padding:0"><div class="logo">${ico('cap', 24)}</div><div><b style="font-size:20px">EduPanel</b></div></div>
      <div><h1>Вся академия<br>в одной панели</h1><p>Ученики, группы, перекличка и оплаты — быстро, понятно и без лишних таблиц.</p>
      <ul><li><span>${ico('users', 16)}</span>Учёт учеников и групп</li><li><span>${ico('check', 16)}</span>Перекличка с причинами пропусков</li><li><span>${ico('card', 16)}</span>Оплаты, долги и отчёты</li></ul></div>
      <small style="color:#9fa2da;position:relative">© EduPanel · MVP</small></div>
    <div class="login-form"><form class="login-card" data-form="login" autocomplete="on">
      <h2>Добро пожаловать</h2><p>Войдите в панель администратора</p>
      <div class="field"><label for="lg">Логин</label><input class="input" id="lg" name="login" required autocomplete="username" autofocus></div>
      <div class="field"><label for="pw">Пароль</label><input class="input" id="pw" type="password" name="password" required autocomplete="current-password"></div>
      <button class="btn primary block" type="submit" style="margin-top:6px;padding:13px">Войти ${ico('arrow', 18)}</button>
    </form></div></div>`;
}

/* =====================================================================
   Страницы
   ===================================================================== */
/* ---------- Главная ---------- */
function pageDashboard() {
  const t = todayStr(), cm = curMonth(), dow = new Date().getDay();
  const students = db.students.filter(s => s.status !== 'archived');
  const activeGroups = db.groups.filter(g => g.status === 'active');
  const income = sum(db.payments.filter(p => p.paid_at.slice(0, 7) === cm), p => p.amount);
  const bill = billing(cm), debtRows = bill.filter(b => b.debt > 0), totalDebt = sum(debtRows, b => b.debt);
  const lessons = activeGroups.filter(g => g.days.includes(dow) && g.start_date <= t).sort((a, b) => a.time_start.localeCompare(b.time_start));
  const months = []; let m = cm; for (let i = 0; i < 6; i++) { months.unshift(m); m = prevMonth(m); }
  const data = months.map(mm => ({ mm, v: sum(db.payments.filter(p => p.paid_at.slice(0, 7) === mm), p => p.amount) }));
  const max = Math.max(1, ...data.map(x => x.v));
  const recentPay = [...db.payments].sort((a, b) => b.paid_at.localeCompare(a.paid_at) || (b.created_at || 0) - (a.created_at || 0)).slice(0, 6);
  const recentAbs = db.attendance.filter(a => a.status === 'absent').sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6);
  const debtTop = [...debtRows].sort((a, b) => b.debt - a.debt).slice(0, 6);

  const nNew = newApps().length;
  return `${pageHead('Добрый день 👋', 'Сводка по академии на сегодня')}
  ${nNew ? `<div class="notice"><div class="nic">${ico('inbox', 22)}</div><div class="grow"><b>Новых заявок: ${nNew}</b><small>Кто-то хочет учиться: свяжитесь и запишите в группу</small></div>
    <button class="btn primary" type="button" data-action="go" data-href="#/applications">Смотреть заявки ${ico('arrow', 16)}</button></div>` : ''}
  <div class="grid stats">
    <div class="card stat"><div class="bub a">${ico('users', 26)}</div><div><small>Всего учеников</small><b>${students.length}</b></div></div>
    <div class="card stat"><div class="bub c">${ico('layers', 26)}</div><div><small>Активных групп</small><b>${activeGroups.length}</b></div></div>
    <div class="card stat"><div class="bub b">${ico('trend', 26)}</div><div><small>Поступления за ${MONTHS[Number(cm.slice(5)) - 1].toLowerCase()}</small><b>${money(income)}</b></div></div>
    <div class="card stat"><div class="bub d">${ico('alert', 26)}</div><div><small>Сумма долгов</small><b>${money(totalDebt)}</b></div></div>
  </div>
  <div class="grid cols-2" style="margin-bottom:20px">
    <div class="card"><div class="card-h"><h3>Поступления за 6 месяцев</h3></div>
      <div class="bars">${data.map(x => `<div class="bar ${x.mm === cm ? 'cur' : ''}"><span class="v">${x.v ? moneyShort(x.v) : ''}</span><div class="col" style="height:${Math.max(2, Math.round(x.v / max * 78))}%"></div><span class="l">${MONTHS_S[Number(x.mm.slice(5)) - 1]}</span></div>`).join('')}</div></div>
    <div class="card"><div class="card-h"><h3>Сегодняшние занятия</h3></div>
      ${lessons.length ? `<div class="rows">${lessons.map(g => {
        const n = membersOfGroup(g.id).length, marked = db.attendance.filter(a => a.group_id === g.id && a.date === t).length;
        return `<div class="row"><div class="grow"><b>${esc(g.name)}</b><small>${ico('clock', 13)} ${esc(g.time_start)}–${esc(g.time_end)} · ${n} уч. · ${esc(g.teacher || '—')}</small></div>
          ${marked ? badge('Отмечено', 'ok') : badge('Ожидает', 'warn')}
          <button class="btn soft sm" type="button" data-action="att-go" data-gid="${esc(g.id)}">Перекличка</button></div>`;
      }).join('')}</div>` : empty('Сегодня занятий нет', 'По расписанию групп на сегодня ничего не назначено', 'cal', 'sm')}</div>
  </div>
  <div class="grid cols-2e" style="margin-bottom:20px">
    <div class="card"><div class="card-h"><h3>Должники</h3><button class="btn ghost sm" type="button" data-action="pay-debtors">Все</button></div>
      ${debtTop.length ? `<div class="rows">${debtTop.map(b => `<div class="row"><div class="person grow" style="cursor:pointer" data-action="go" data-href="#/students/${esc(b.student.id)}">${avatar(b.student.full_name)}<div><b>${esc(b.student.full_name)}</b><small>${esc(b.group.name)}</small></div></div>
        <div class="right"><b style="color:var(--bad)">${money(b.debt)}</b><br>${payBadge(b.status)}</div></div>`).join('')}</div>` : empty('Должников нет', 'Все оплатили текущий месяц', 'tick', 'sm')}</div>
    <div class="card"><div class="card-h"><h3>Последние оплаты</h3></div>
      ${recentPay.length ? `<div class="rows">${recentPay.map(p => { const s = S(p.student_id), g = G(p.group_id); return `<div class="row"><div class="grow"><b>${esc(s ? s.full_name : 'Удалён')}</b><small>${esc(g ? g.name : '—')} · ${fmtDate(p.paid_at)} · ${esc(METHODS[p.method] || '')}</small></div><b style="color:#0a8f64">+${money(p.amount)}</b></div>`; }).join('')}</div>` : empty('Оплат пока нет', '', 'card', 'sm')}</div>
  </div>
  <div class="card"><div class="card-h"><h3>Последние пропуски</h3></div>
    ${recentAbs.length ? `<div class="table-wrap"><table class="tbl compact"><thead><tr><th>Дата</th><th>Ученик</th><th>Группа</th><th>Причина</th></tr></thead><tbody>${recentAbs.map(a => { const s = S(a.student_id), g = G(a.group_id); return `<tr><td class="nowrap">${fmtDate(a.date)}</td><td class="strong">${esc(s ? s.full_name : '—')}</td><td>${esc(g ? g.name : '—')}</td><td>${esc(reasonText(a) || '—')}</td></tr>`; }).join('')}</tbody></table></div>` : empty('Пропусков нет', '', 'tick', 'sm')}</div>`;
}

/* ---------- Ученики ---------- */
function pageStudents() {
  const f = ui.filters.students;
  const groups = db.groups.slice().sort((a, b) => a.name.localeCompare(b.name, 'ru')).map(g => [g.id, g.name + (g.status === 'closed' ? ' (закрыта)' : '')]);
  return `${pageHead('Ученики', 'Список, поиск и управление учениками', `<button class="btn primary" type="button" data-action="student-add">${ico('plus', 18)} Добавить ученика</button>`)}
  <div class="card flush">
    <div class="toolbar">
      <div class="search">${ico('search', 18)}<input class="input" placeholder="Поиск по ФИО или телефону" value="${esc(f.q)}" data-filter="students.q" aria-label="Поиск"></div>
      <select class="input" data-filter="students.group" aria-label="Группа">${opts(groups, f.group, 'Все группы')}</select>
      <select class="input" data-filter="students.status" aria-label="Статус">${opts(Object.entries(ST_STUDENT), f.status, 'Все (без архива)')}</select>
      <select class="input" data-filter="students.debt" aria-label="Оплата">${opts([['debt', 'Есть долг'], ['paid', 'Оплачено']], f.debt, 'Любая оплата')}</select>
    </div>
    <div id="students-table">${studentsTable()}</div>
  </div>`;
}
function studentsTable() {
  const f = ui.filters.students, q = f.q.trim().toLowerCase(), qd = q.replace(/\D/g, '');
  const bill = billing();
  const list = db.students.filter(s => {
    if (f.status ? s.status !== f.status : s.status === 'archived') return false;
    if (q) {
      const ok = s.full_name.toLowerCase().includes(q) || (qd && (String(s.phone).replace(/\D/g, '').includes(qd) || String(s.parent_phone || '').replace(/\D/g, '').includes(qd)));
      if (!ok) return false;
    }
    if (f.group && !activeEnr().some(e => e.student_id === s.id && e.group_id === f.group)) return false;
    if (f.debt) { const st = studentPayState(s.id, bill); if (f.debt === 'debt' ? !(st === 'debt' || st === 'partial') : st !== 'paid') return false; }
    return true;
  }).sort(byName);
  if (!list.length) return empty('Ученики не найдены', 'Измените фильтры или добавьте нового ученика', 'users');
  return `<div class="table-wrap"><table class="tbl"><thead><tr><th>Ученик</th><th>Группы</th><th>Статус</th><th>Оплата (${MONTHS_S[Number(curMonth().slice(5)) - 1]})</th><th></th></tr></thead><tbody>
  ${list.map(s => {
    const gs = groupsOfStudent(s.id);
    return `<tr class="click" data-action="go" data-href="#/students/${esc(s.id)}">
      <td><div class="person">${avatar(s.full_name)}<div><b>${esc(s.full_name)}</b><small>${esc(s.phone)}</small></div></div></td>
      <td>${gs.length ? gs.map(g => `<span class="chip">${esc(g.name)}</span>`).join('') : '<span class="muted">—</span>'}</td>
      <td>${badge(ST_STUDENT[s.status] || s.status, ST_STUDENT_KIND[s.status] || 'gray')}</td>
      <td>${s.status === 'active' ? payBadge(studentPayState(s.id, bill)) : '<span class="muted">—</span>'}</td>
      <td class="acts"><button class="icon-btn" type="button" title="Редактировать" aria-label="Редактировать" data-action="student-edit" data-id="${esc(s.id)}">${ico('edit')}</button>
      ${s.status === 'archived' ? `<button class="icon-btn" type="button" title="Вернуть из архива" aria-label="Вернуть" data-action="student-restore" data-id="${esc(s.id)}">${ico('reset')}</button>`
        : `<button class="icon-btn del" type="button" title="В архив" aria-label="В архив" data-action="student-archive" data-id="${esc(s.id)}">${ico('archive')}</button>`}</td></tr>`;
  }).join('')}</tbody></table></div><div class="small muted" style="padding:12px 18px;border-top:1px solid var(--line)">Найдено: ${list.length}</div>`;
}

function pageStudent(id) {
  const s = S(id);
  if (!s) return backBtn('#/students', 'К ученикам') + `<div class="card">${empty('Ученик не найден', 'Возможно, запись была удалена', 'users')}</div>`;
  const cm = curMonth(), bill = billing(cm).filter(b => b.student.id === id);
  const gs = groupsOfStudent(id);
  const recs = db.attendance.filter(a => a.student_id === id).sort((a, b) => b.date.localeCompare(a.date));
  const st = attStats(recs);
  const pays = db.payments.filter(p => p.student_id === id).sort((a, b) => b.paid_at.localeCompare(a.paid_at) || (b.created_at || 0) - (a.created_at || 0));
  const debt = sum(bill, b => b.debt), paidM = sum(bill, b => b.paid), totalPaid = sum(pays, p => p.amount);
  const free = db.groups.filter(g => g.status === 'active' && !gs.some(x => x.id === g.id));
  return `${backBtn('#/students', 'К ученикам')}
  <div class="card" style="margin-bottom:20px"><div class="profile">${avatar(s.full_name, 'lg')}
    <div class="grow"><h1>${esc(s.full_name)}</h1><div style="margin-top:6px;display:flex;gap:8px;flex-wrap:wrap;align-items:center">${badge(ST_STUDENT[s.status], ST_STUDENT_KIND[s.status])}${s.status === 'active' ? payBadge(studentPayState(id, billing(cm))) : ''}</div></div>
    <div style="display:flex;gap:10px;flex-wrap:wrap">
      ${s.status === 'active' ? `<button class="btn ok" type="button" data-action="pay-add" data-student="${esc(id)}">${ico('plus', 16)} Принять оплату</button>` : ''}
      <button class="btn ghost" type="button" data-action="student-edit" data-id="${esc(id)}">${ico('edit', 16)} Изменить</button>
      ${s.status === 'archived' ? `<button class="btn soft" type="button" data-action="student-restore" data-id="${esc(id)}">${ico('reset', 16)} Из архива</button>` : `<button class="btn ghost" type="button" data-action="student-archive" data-id="${esc(id)}">${ico('archive', 16)} В архив</button>`}
    </div></div>
    <div class="info-grid" style="margin-top:22px;padding-top:20px;border-top:1px solid var(--line)">
      <div><small>Телефон</small><b>${esc(s.phone)}</b></div><div><small>Телефон родителя</small><b>${esc(s.parent_phone || '—')}</b></div>
      <div><small>Дата рождения</small><b>${fmtDate(s.birth_date)}</b></div><div><small>Дата регистрации</small><b>${fmtDate(s.created_at)}</b></div>
      <div style="grid-column:1/-1"><small>Заметка</small><b style="font-weight:500">${esc(s.note || '—')}</b></div></div></div>

  <div class="grid stats">
    <div class="card stat"><div class="bub b">${ico('card', 26)}</div><div><small>Оплачено за ${esc(monthLabel(cm))}</small><b>${money(paidM)}</b></div></div>
    <div class="card stat"><div class="bub d">${ico('alert', 26)}</div><div><small>Долг за месяц</small><b>${money(debt)}</b></div></div>
    <div class="card stat"><div class="bub a">${ico('trend', 26)}</div><div><small>Всего оплачено</small><b>${money(totalPaid)}</b></div></div>
    <div class="card stat"><div class="bub c">${ico('check', 26)}</div><div><small>Посещаемость</small><b>${st.pct === null ? '—' : st.pct + '%'}</b></div></div>
  </div>

  <div class="card" style="margin-bottom:20px"><div class="card-h"><h3>Группы</h3></div>
    ${gs.length ? `<div class="rows">${gs.map(g => { const b = bill.find(x => x.group.id === g.id); return `<div class="row"><div class="grow" style="cursor:pointer" data-action="go" data-href="#/groups/${esc(g.id)}"><b>${esc(g.name)}</b><small>${esc(schedText(g))}</small></div>
      ${b ? `<div class="right small"><span class="muted">${money(b.paid)} из ${money(b.price)}</span><br>${payBadge(b.status)}</div>` : ''}
      <button class="icon-btn del" type="button" title="Убрать из группы" aria-label="Убрать из группы" data-action="student-unenroll" data-sid="${esc(id)}" data-gid="${esc(g.id)}">${ico('x')}</button></div>`; }).join('')}</div>` : empty('Ученик не состоит в группах', '', 'layers', 'sm')}
    ${s.status !== 'archived' && free.length ? `<div class="inline-add" style="margin-top:16px;padding-top:16px;border-top:1px solid var(--line)"><select class="input" id="enrollSel" aria-label="Группа">${opts(free.map(g => [g.id, g.name]), '', 'Выберите группу')}</select><button class="btn soft" type="button" data-action="student-enroll" data-sid="${esc(id)}">${ico('plus', 16)} Добавить в группу</button></div>` : ''}</div>

  <div class="grid cols-2e">
    <div class="card flush"><div class="card-h" style="padding:20px 22px 0"><h3>История оплат</h3></div>
      ${pays.length ? `<div class="table-wrap"><table class="tbl compact"><thead><tr><th>Дата</th><th>Группа</th><th>Период</th><th class="right">Сумма</th></tr></thead><tbody>${pays.slice(0, 15).map(p => { const g = G(p.group_id); return `<tr><td class="nowrap">${fmtDate(p.paid_at)}</td><td>${esc(g ? g.name : '—')}</td><td>${esc(monthLabel(p.period_month))}</td><td class="right strong nowrap">${money(p.amount)}</td></tr>`; }).join('')}</tbody></table></div>` : empty('Оплат пока нет', '', 'card', 'sm')}</div>
    <div class="card flush"><div class="card-h" style="padding:20px 22px 0"><h3>История посещаемости</h3></div>
      ${recs.length ? `<div class="table-wrap"><table class="tbl compact"><thead><tr><th>Дата</th><th>Группа</th><th>Статус</th><th>Комментарий</th></tr></thead><tbody>${recs.slice(0, 15).map(a => { const g = G(a.group_id); return `<tr><td class="nowrap">${fmtDate(a.date)}</td><td>${esc(g ? g.name : '—')}</td><td>${badge(ATT[a.status], a.status === 'present' ? 'ok' : a.status === 'late' ? 'warn' : 'bad')}</td><td class="small">${esc(reasonText(a) || '—')}</td></tr>`; }).join('')}</tbody></table></div>` : empty('Отметок пока нет', '', 'check', 'sm')}</div>
  </div>`;
}

/* ---------- Группы ---------- */
function pageGroups() {
  const f = ui.filters.groups;
  return `${pageHead('Группы', 'Курсы, расписание и состав', `<button class="btn primary" type="button" data-action="group-add">${ico('plus', 18)} Создать группу</button>`)}
  <div style="margin-bottom:18px"><select class="input" style="width:auto;min-width:200px" data-filter="groups.status" aria-label="Статус группы">${opts(Object.entries(ST_GROUP), f.status, 'Все группы')}</select></div>
  <div id="groups-grid">${groupsGrid()}</div>`;
}
function groupsGrid() {
  const f = ui.filters.groups;
  const list = db.groups.filter(g => !f.status || g.status === f.status).sort((a, b) => a.name.localeCompare(b.name, 'ru'));
  if (!list.length) return `<div class="card">${empty('Групп нет', 'Создайте первую группу', 'layers')}</div>`;
  return `<div class="gcards">${list.map(g => `<div class="card gcard ${g.status === 'closed' ? 'closed' : ''}" data-action="go" data-href="#/groups/${esc(g.id)}">
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><span class="chip" style="margin:0">${esc(g.course || 'Курс')}</span>${badge(ST_GROUP[g.status], g.status === 'active' ? 'ok' : 'gray')}</div>
    <h3>${esc(g.name)}</h3>
    <div class="gmeta"><div>${ico('user', 16)}${esc(g.teacher || 'Преподаватель не указан')}</div><div>${ico('clock', 16)}${esc(schedText(g))}</div><div>${ico('users', 16)}${membersOfGroup(g.id).length} учеников</div></div>
    <div class="gfoot"><span class="price">${money(g.price)}<small class="muted" style="font-weight:500"> / мес</small></span>
      <span><button class="icon-btn" type="button" title="Редактировать" aria-label="Редактировать" data-action="group-edit" data-id="${esc(g.id)}">${ico('edit')}</button></span></div></div>`).join('')}</div>`;
}

function pageGroup(id) {
  const g = G(id);
  if (!g) return backBtn('#/groups', 'К группам') + `<div class="card">${empty('Группа не найдена', '', 'layers')}</div>`;
  const cm = curMonth(), members = membersOfGroup(id), bill = billing(cm).filter(b => b.group.id === id);
  const stAll = attStats(db.attendance.filter(a => a.group_id === id));
  const expected = sum(bill, b => b.price), collected = sum(bill, b => b.paid);
  const candidates = db.students.filter(s => s.status === 'active' && !members.some(m => m.id === s.id)).sort(byName);
  return `${backBtn('#/groups', 'К группам')}
  <div class="card" style="margin-bottom:20px"><div class="profile"><div class="grow"><div style="display:flex;gap:8px;margin-bottom:8px">${badge(ST_GROUP[g.status], g.status === 'active' ? 'ok' : 'gray')}<span class="chip" style="margin:0">${esc(g.course || 'Курс')}</span></div><h1>${esc(g.name)}</h1></div>
    <div style="display:flex;gap:10px;flex-wrap:wrap">
      ${g.status === 'active' ? `<button class="btn primary" type="button" data-action="att-go" data-gid="${esc(id)}">${ico('check', 16)} Перекличка</button>` : ''}
      <button class="btn ghost" type="button" data-action="group-edit" data-id="${esc(id)}">${ico('edit', 16)} Изменить</button>
      ${g.status === 'active' ? `<button class="btn ghost" type="button" data-action="group-close" data-id="${esc(id)}">${ico('archive', 16)} Закрыть группу</button>` : `<button class="btn soft" type="button" data-action="group-open" data-id="${esc(id)}">${ico('reset', 16)} Открыть снова</button>`}
    </div></div>
    <div class="info-grid" style="margin-top:22px;padding-top:20px;border-top:1px solid var(--line)">
      <div><small>Преподаватель</small><b>${esc(g.teacher || '—')}</b></div><div><small>Расписание</small><b>${esc(schedText(g))}</b></div>
      <div><small>Стоимость</small><b>${money(g.price)} / мес</b></div><div><small>Дата старта</small><b>${fmtDate(g.start_date)}</b></div></div></div>
  <div class="grid stats">
    <div class="card stat"><div class="bub a">${ico('users', 26)}</div><div><small>Учеников</small><b>${members.length}</b></div></div>
    <div class="card stat"><div class="bub c">${ico('check', 26)}</div><div><small>Посещаемость группы</small><b>${stAll.pct === null ? '—' : stAll.pct + '%'}</b></div></div>
    <div class="card stat"><div class="bub b">${ico('card', 26)}</div><div><small>Собрано за ${MONTHS_S[Number(cm.slice(5)) - 1]}</small><b>${money(collected)}</b></div></div>
    <div class="card stat"><div class="bub d">${ico('alert', 26)}</div><div><small>Осталось собрать</small><b>${money(Math.max(0, expected - collected))}</b></div></div>
  </div>
  <div class="card flush"><div class="card-h" style="padding:20px 22px 0"><h3>Состав группы</h3></div>
    ${members.length ? `<div class="table-wrap"><table class="tbl"><thead><tr><th>Ученик</th><th>Посещаемость</th><th>Оплата</th><th></th></tr></thead><tbody>${members.map(s => {
      const p = attStats(db.attendance.filter(a => a.student_id === s.id && a.group_id === id)).pct;
      const b = bill.find(x => x.student.id === s.id);
      return `<tr class="click" data-action="go" data-href="#/students/${esc(s.id)}"><td><div class="person">${avatar(s.full_name)}<div><b>${esc(s.full_name)}</b><small>${esc(s.phone)}</small></div></div></td>
        <td>${pctHtml(p)}</td><td>${b ? payBadge(b.status) : '<span class="muted">—</span>'}</td>
        <td class="acts"><button class="icon-btn" type="button" title="Перевести в другую группу" aria-label="Перевести" data-action="member-transfer" data-sid="${esc(s.id)}" data-gid="${esc(id)}">${ico('repeat')}</button>
        <button class="icon-btn del" type="button" title="Убрать из группы" aria-label="Убрать" data-action="member-remove" data-sid="${esc(s.id)}" data-gid="${esc(id)}">${ico('x')}</button></td></tr>`;
    }).join('')}</tbody></table></div>` : empty('В группе пока никого нет', '', 'users', 'sm')}
    ${g.status === 'active' ? `<div class="inline-add" style="padding:18px 22px;border-top:1px solid var(--line)"><select class="input" id="memberSel" aria-label="Ученик">${opts(candidates.map(s => [s.id, s.full_name]), '', candidates.length ? 'Добавить ученика…' : 'Нет доступных учеников')}</select><button class="btn soft" type="button" data-action="member-add" data-gid="${esc(id)}">${ico('plus', 16)} Добавить</button></div>` : ''}</div>`;
}

/* ---------- Перекличка ---------- */
function rosterFor(gid, date) {
  const ids = new Set();
  db.enrollments.forEach(e => { if (e.group_id === gid && coversDate(e, date)) ids.add(e.student_id); });
  db.attendance.forEach(a => { if (a.group_id === gid && a.date === date) ids.add(a.student_id); });
  return [...ids].map(S).filter(Boolean).filter(s => findAtt(s.id, gid, date) || (s.status === 'active')).sort(byName);
}
function attInit() {
  if (!att.group || !G(att.group)) {
    const t = todayStr(), dow = new Date().getDay(), act = db.groups.filter(g => g.status === 'active');
    const g = act.find(x => x.days.includes(dow) && x.start_date <= t) || act[0];
    att.group = g ? g.id : '';
  }
  att.draft = {};
  if (att.group) rosterFor(att.group, att.date).forEach(s => {
    const r = findAtt(s.id, att.group, att.date);
    att.draft[s.id] = r ? { status: r.status, reason: r.reason || '', comment: r.comment || '' } : { status: '', reason: '', comment: '' };
  });
  att.dirty = false;
}
function pageAttendance() {
  if (!att.dirty) attInit();
  const groups = db.groups.filter(g => g.status === 'active').sort((a, b) => a.name.localeCompare(b.name, 'ru'));
  if (!groups.length) return pageHead('Перекличка') + `<div class="card">${empty('Нет активных групп', 'Сначала создайте группу и добавьте в неё учеников', 'layers')}</div>`;
  return `${pageHead('Перекличка', 'Отметьте посещаемость и укажите причину пропуска')}
  <div class="card" style="margin-bottom:20px"><div class="grid2 filters" style="margin:0">
    <div class="field" style="margin:0"><label for="attGroup">Группа</label><select class="input" id="attGroup" data-filter="att.group">${opts(groups.map(g => [g.id, g.name]), att.group)}</select></div>
    <div class="field" style="margin:0"><label for="attDate">Дата занятия</label><input class="input" id="attDate" type="date" value="${esc(att.date)}" max="${todayStr()}" data-filter="att.date"></div></div></div>
  <div id="att-body">${attBody()}</div>
  <div id="att-history">${attHistory()}</div>`;
}
function attBody() {
  const g = G(att.group);
  if (!g) return `<div class="card">${empty('Выберите группу', '', 'layers')}</div>`;
  const studs = Object.keys(att.draft).map(S).filter(Boolean).sort(byName);
  const dow = parseISO(att.date).getDay();
  const notLesson = !g.days.includes(dow);
  if (!studs.length) return `<div class="card">${empty('В группе нет учеников на эту дату', 'Добавьте учеников на странице группы', 'users')}</div>`;
  const c = { present: 0, late: 0, absent: 0, none: 0 };
  studs.forEach(s => { const st = att.draft[s.id].status; c[st || 'none']++; });
  return `<div class="card flush">
    <div class="toolbar" style="justify-content:space-between">
      <div class="sum-chips">${badge('Пришли: ' + c.present, 'ok')}${badge('Опоздали: ' + c.late, 'warn')}${badge('Не пришли: ' + c.absent, 'bad')}${badge('Не отмечено: ' + c.none, 'gray')}</div>
      <div style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn ghost sm" type="button" data-action="att-reset">${ico('reset', 15)} Сбросить</button>
      <button class="btn soft sm" type="button" data-action="att-all">${ico('tick', 15)} Все присутствуют</button>
      <button class="btn primary sm" type="button" data-action="att-save">${ico('check', 15)} Сохранить${att.dirty ? ' •' : ''}</button></div></div>
    ${notLesson ? `<div class="hint" style="margin:14px 18px 0">В этот день недели занятий по расписанию нет (${esc(schedText(g))}). Вы всё равно можете сделать отметки.</div>` : ''}
    ${studs.map(s => {
      const d = att.draft[s.id], stt = d.status;
      return `<div class="att-row"><div class="person">${avatar(s.full_name)}<div><b>${esc(s.full_name)}</b><small>${esc(s.phone)}${s.status !== 'active' ? ' · ' + esc(ST_STUDENT[s.status]) : ''}</small></div></div>
        <div class="seg" role="group" aria-label="Статус">
          <button type="button" class="${stt === 'present' ? 'on-present' : ''}" data-action="att-set" data-sid="${esc(s.id)}" data-st="present">${ico('tick', 14)} Пришёл</button>
          <button type="button" class="${stt === 'late' ? 'on-late' : ''}" data-action="att-set" data-sid="${esc(s.id)}" data-st="late">${ico('clock', 14)} Опоздал</button>
          <button type="button" class="${stt === 'absent' ? 'on-absent' : ''}" data-action="att-set" data-sid="${esc(s.id)}" data-st="absent">${ico('x', 14)} Не пришёл</button></div>
        ${stt === 'absent' ? `<div class="att-extra"><select class="input" data-att="reason" data-sid="${esc(s.id)}" aria-label="Причина">${opts(Object.entries(REASONS), d.reason)}</select>
          <input class="input" data-att="comment" data-sid="${esc(s.id)}" placeholder="Комментарий к пропуску" value="${esc(d.comment)}" maxlength="300" aria-label="Комментарий"></div>` : ''}
        ${stt === 'late' ? `<div class="att-extra"><input class="input" data-att="comment" data-sid="${esc(s.id)}" placeholder="Комментарий (необязательно)" value="${esc(d.comment)}" maxlength="300" aria-label="Комментарий"></div>` : ''}</div>`;
    }).join('')}</div>`;
}
function attHistory() {
  if (!att.group) return '';
  const by = {};
  db.attendance.filter(a => a.group_id === att.group).forEach(a => { (by[a.date] = by[a.date] || []).push(a); });
  const dates = Object.keys(by).sort().reverse().slice(0, 10);
  if (!dates.length) return '';
  return `<div class="card flush" style="margin-top:20px"><div class="card-h" style="padding:20px 22px 0"><h3>Сохранённые занятия группы</h3></div>
    <div class="table-wrap"><table class="tbl compact"><thead><tr><th>Дата</th><th>Пришли</th><th>Опоздали</th><th>Не пришли</th><th></th></tr></thead><tbody>
    ${dates.map(dt => { const s = attStats(by[dt]); return `<tr><td class="strong">${fmtDate(dt)} <span class="muted small">${DAYS[parseISO(dt).getDay()]}</span></td><td>${s.present}</td><td>${s.late}</td><td>${s.absent}</td><td class="acts"><button class="btn ghost sm" type="button" data-action="att-open-date" data-date="${dt}">Открыть / изменить</button></td></tr>`; }).join('')}
    </tbody></table></div></div>`;
}

/* ---------- Оплаты ---------- */
function pagePayments() {
  const f = ui.filters.payments;
  return `${pageHead('Оплаты', 'Приём платежей и контроль долгов', `<button class="btn primary" type="button" data-action="pay-add">${ico('plus', 18)} Добавить оплату</button>`)}
  <div class="tabs" role="tablist"><button type="button" class="${f.tab === 'all' ? 'on' : ''}" data-action="pay-tab" data-tab="all">Все оплаты</button><button type="button" class="${f.tab === 'debt' ? 'on' : ''}" data-action="pay-tab" data-tab="debt">Должники</button></div>
  <div id="pay-body">${payBody()}</div>`;
}
function payBody() {
  const f = ui.filters.payments, t = todayStr(), cm = curMonth();
  const groups = db.groups.slice().sort((a, b) => a.name.localeCompare(b.name, 'ru')).map(g => [g.id, g.name]);
  const q = f.q.trim().toLowerCase();
  const gSel = `<select class="input" data-filter="payments.group" aria-label="Группа">${opts(groups, f.group, 'Все группы')}</select>`;
  const search = `<div class="search">${ico('search', 18)}<input class="input" placeholder="Поиск по ученику" value="${esc(f.q)}" data-filter="payments.q" aria-label="Поиск"></div>`;
  if (f.tab === 'debt') {
    const rows = billing(cm).filter(b => b.debt > 0 && (!f.group || b.group.id === f.group) && (!q || b.student.full_name.toLowerCase().includes(q))).sort((a, b) => b.debt - a.debt);
    return `<div class="grid stats"><div class="card stat"><div class="bub d">${ico('alert', 26)}</div><div><small>Должников (${esc(monthLabel(cm))})</small><b>${new Set(rows.map(r => r.student.id)).size}</b></div></div>
      <div class="card stat"><div class="bub a">${ico('card', 26)}</div><div><small>Общая сумма долга</small><b>${money(sum(rows, r => r.debt))}</b></div></div></div>
    <div class="card flush"><div class="toolbar">${search}${gSel}</div>
    ${rows.length ? `<div class="table-wrap"><table class="tbl"><thead><tr><th>Ученик</th><th>Группа</th><th class="right">К оплате</th><th class="right">Оплачено</th><th class="right">Долг</th><th>Статус</th><th></th></tr></thead><tbody>
      ${rows.map(b => `<tr><td><div class="person" style="cursor:pointer" data-action="go" data-href="#/students/${esc(b.student.id)}">${avatar(b.student.full_name)}<div><b>${esc(b.student.full_name)}</b><small>${esc(b.student.phone)}</small></div></div></td>
        <td>${esc(b.group.name)}</td><td class="right nowrap">${money(b.price)}</td><td class="right nowrap">${money(b.paid)}</td><td class="right nowrap strong" style="color:var(--bad)">${money(b.debt)}</td><td>${payBadge(b.status)}</td>
        <td class="acts"><button class="btn soft sm" type="button" data-action="pay-add" data-student="${esc(b.student.id)}" data-group="${esc(b.group.id)}">Принять оплату</button></td></tr>`).join('')}</tbody></table></div>` : empty('Должников нет', 'Все ученики оплатили текущий месяц', 'tick')}</div>`;
  }
  const list = filteredPayments();
  const today = sum(db.payments.filter(p => p.paid_at === t), p => p.amount), month = sum(db.payments.filter(p => p.paid_at.slice(0, 7) === cm), p => p.amount);
  return `<div class="grid stats">
    <div class="card stat"><div class="bub b">${ico('trend', 26)}</div><div><small>Сегодня</small><b>${money(today)}</b></div></div>
    <div class="card stat"><div class="bub a">${ico('cal', 26)}</div><div><small>За ${esc(monthLabel(cm))}</small><b>${money(month)}</b></div></div>
    <div class="card stat"><div class="bub c">${ico('card', 26)}</div><div><small>По фильтру (${list.length})</small><b>${money(sum(list, p => p.amount))}</b></div></div></div>
  <div class="card flush"><div class="toolbar">${search}${gSel}
    <select class="input" data-filter="payments.method" aria-label="Способ">${opts(Object.entries(METHODS), f.method, 'Все способы')}</select>
    <input class="input" type="date" value="${esc(f.from)}" data-filter="payments.from" aria-label="С даты" title="С даты">
    <input class="input" type="date" value="${esc(f.to)}" data-filter="payments.to" aria-label="По дату" title="По дату"></div>
  ${list.length ? `<div class="table-wrap"><table class="tbl"><thead><tr><th>Дата</th><th>Ученик</th><th>Группа</th><th>Период</th><th>Способ</th><th class="right">Сумма</th><th></th></tr></thead><tbody>
    ${list.slice(0, 200).map(p => { const s = S(p.student_id), g = G(p.group_id); return `<tr><td class="nowrap">${fmtDate(p.paid_at)}</td>
      <td><b class="strong">${esc(s ? s.full_name : 'Удалён')}</b>${p.comment ? `<br><small class="muted">${esc(p.comment)}</small>` : ''}</td><td>${esc(g ? g.name : '—')}</td><td class="nowrap">${esc(monthLabel(p.period_month))}</td><td>${badge(METHODS[p.method] || '—', 'p')}</td>
      <td class="right nowrap strong">${money(p.amount)}</td><td class="acts"><button class="icon-btn" type="button" title="Редактировать" aria-label="Редактировать" data-action="pay-edit" data-id="${esc(p.id)}">${ico('edit')}</button><button class="icon-btn del" type="button" title="Удалить" aria-label="Удалить" data-action="pay-del" data-id="${esc(p.id)}">${ico('trash')}</button></td></tr>`; }).join('')}</tbody></table></div>
    ${list.length > 200 ? `<div class="small muted" style="padding:12px 18px;border-top:1px solid var(--line)">Показаны первые 200 из ${list.length}. Уточните фильтры.</div>` : ''}` : empty('Оплат не найдено', 'Измените фильтры или добавьте оплату', 'card')}</div>`;
}
function filteredPayments() {
  const f = ui.filters.payments, q = f.q.trim().toLowerCase();
  return db.payments.filter(p => {
    if (f.group && p.group_id !== f.group) return false;
    if (f.method && p.method !== f.method) return false;
    if (f.from && p.paid_at < f.from) return false;
    if (f.to && p.paid_at > f.to) return false;
    if (q) { const s = S(p.student_id); if (!s || !s.full_name.toLowerCase().includes(q)) return false; }
    return true;
  }).sort((a, b) => b.paid_at.localeCompare(a.paid_at) || (b.created_at || 0) - (a.created_at || 0));
}

/* ---------- Отчёты ---------- */
function pageReports() {
  const f = ui.filters.reports;
  const groups = db.groups.slice().sort((a, b) => a.name.localeCompare(b.name, 'ru')).map(g => [g.id, g.name]);
  return `${pageHead('Отчёты', 'Посещаемость и платежи за период', `<button class="btn ghost" type="button" data-action="rep-export">${ico('download', 18)} Экспорт CSV (Excel)</button>`)}
  <div class="tabs"><button type="button" class="${f.tab === 'att' ? 'on' : ''}" data-action="rep-tab" data-tab="att">Посещаемость</button><button type="button" class="${f.tab === 'pay' ? 'on' : ''}" data-action="rep-tab" data-tab="pay">Платежи</button></div>
  <div class="card" style="margin-bottom:20px"><div class="grid2 filters" style="grid-template-columns:repeat(auto-fit,minmax(160px,1fr));margin:0">
    <div class="field" style="margin:0"><label>С даты</label><input class="input" type="date" value="${esc(f.from)}" data-filter="reports.from"></div>
    <div class="field" style="margin:0"><label>По дату</label><input class="input" type="date" value="${esc(f.to)}" data-filter="reports.to"></div>
    <div class="field" style="margin:0"><label>Группа</label><select class="input" data-filter="reports.group">${opts(groups, f.group, 'Все группы')}</select></div></div></div>
  <div id="report-body">${reportBody()}</div>`;
}
function reportAttData() {
  const f = ui.filters.reports;
  const recs = db.attendance.filter(a => (!f.group || a.group_id === f.group) && (!f.from || a.date >= f.from) && (!f.to || a.date <= f.to));
  const map = {};
  recs.forEach(a => { const k = a.student_id + '|' + a.group_id; (map[k] = map[k] || []).push(a); });
  const rows = Object.entries(map).map(([k, rs]) => { const [sid, gid] = k.split('|'); return { s: S(sid), g: G(gid), st: attStats(rs) }; }).filter(r => r.s && r.g)
    .sort((a, b) => a.g.name.localeCompare(b.g.name, 'ru') || byName(a.s, b.s));
  const byGroup = {};
  recs.forEach(a => { (byGroup[a.group_id] = byGroup[a.group_id] || []).push(a); });
  return { recs, rows, byGroup };
}
function reportPayData() {
  const f = ui.filters.reports;
  return db.payments.filter(p => (!f.group || p.group_id === f.group) && (!f.from || p.paid_at >= f.from) && (!f.to || p.paid_at <= f.to)).sort((a, b) => b.paid_at.localeCompare(a.paid_at));
}
function reportBody() {
  const f = ui.filters.reports;
  if (f.from && f.to && f.from > f.to) return `<div class="card">${empty('Неверный период', 'Дата начала позже даты окончания', 'alert')}</div>`;
  if (f.tab === 'att') {
    const { recs, rows, byGroup } = reportAttData();
    if (!recs.length) return `<div class="card">${empty('Нет данных за период', 'Отметок посещаемости не найдено', 'check')}</div>`;
    const total = attStats(recs);
    return `<div class="grid stats">
      <div class="card stat"><div class="bub c">${ico('check', 26)}</div><div><small>Средняя посещаемость</small><b>${total.pct}%</b></div></div>
      <div class="card stat"><div class="bub b">${ico('tick', 26)}</div><div><small>Пришли / опоздали</small><b>${total.present + total.late}</b></div></div>
      <div class="card stat"><div class="bub d">${ico('x', 26)}</div><div><small>Пропуски</small><b>${total.absent}</b></div></div></div>
    <div class="card flush" style="margin-bottom:20px"><div class="card-h" style="padding:20px 22px 0"><h3>По группам</h3></div><div class="table-wrap"><table class="tbl compact"><thead><tr><th>Группа</th><th>Отметок</th><th>Пропусков</th><th style="min-width:180px">Посещаемость</th></tr></thead><tbody>
      ${Object.entries(byGroup).map(([gid, rs]) => ({ g: G(gid), st: attStats(rs) })).filter(x => x.g).sort((a, b) => a.g.name.localeCompare(b.g.name, 'ru')).map(x => `<tr><td class="strong">${esc(x.g.name)}</td><td>${x.st.total}</td><td>${x.st.absent}</td><td><div style="display:flex;align-items:center;gap:12px"><div class="progress" style="flex:1"><i style="width:${x.st.pct}%"></i></div>${pctHtml(x.st.pct)}</div></td></tr>`).join('')}</tbody></table></div></div>
    <div class="card flush"><div class="card-h" style="padding:20px 22px 0"><h3>По ученикам</h3></div><div class="table-wrap"><table class="tbl compact"><thead><tr><th>Ученик</th><th>Группа</th><th>Пришёл</th><th>Опоздал</th><th>Не пришёл</th><th>%</th></tr></thead><tbody>
      ${rows.map(r => `<tr class="click" data-action="go" data-href="#/students/${esc(r.s.id)}"><td class="strong">${esc(r.s.full_name)}</td><td>${esc(r.g.name)}</td><td>${r.st.present}</td><td>${r.st.late}</td><td>${r.st.absent}</td><td>${pctHtml(r.st.pct)}</td></tr>`).join('')}</tbody></table></div></div>`;
  }
  const pays = reportPayData();
  if (!pays.length) return `<div class="card">${empty('Нет данных за период', 'Оплат не найдено', 'card')}</div>`;
  const byG = {}, byM = {};
  pays.forEach(p => { const g = G(p.group_id); const gn = g ? g.name : '—'; byG[gn] = byG[gn] || { n: 0, s: 0 }; byG[gn].n++; byG[gn].s += p.amount; byM[p.method] = byM[p.method] || { n: 0, s: 0 }; byM[p.method].n++; byM[p.method].s += p.amount; });
  return `<div class="grid stats">
    <div class="card stat"><div class="bub b">${ico('trend', 26)}</div><div><small>Итого за период</small><b>${money(sum(pays, p => p.amount))}</b></div></div>
    <div class="card stat"><div class="bub a">${ico('card', 26)}</div><div><small>Количество платежей</small><b>${pays.length}</b></div></div></div>
  <div class="grid cols-2e" style="margin-bottom:20px">
    <div class="card flush"><div class="card-h" style="padding:20px 22px 0"><h3>По группам</h3></div><div class="table-wrap"><table class="tbl compact"><thead><tr><th>Группа</th><th>Платежей</th><th class="right">Сумма</th></tr></thead><tbody>${Object.entries(byG).sort((a, b) => b[1].s - a[1].s).map(([n, v]) => `<tr><td class="strong">${esc(n)}</td><td>${v.n}</td><td class="right nowrap strong">${money(v.s)}</td></tr>`).join('')}</tbody></table></div></div>
    <div class="card flush"><div class="card-h" style="padding:20px 22px 0"><h3>По способам оплаты</h3></div><div class="table-wrap"><table class="tbl compact"><thead><tr><th>Способ</th><th>Платежей</th><th class="right">Сумма</th></tr></thead><tbody>${Object.entries(byM).sort((a, b) => b[1].s - a[1].s).map(([m, v]) => `<tr><td class="strong">${esc(METHODS[m] || m)}</td><td>${v.n}</td><td class="right nowrap strong">${money(v.s)}</td></tr>`).join('')}</tbody></table></div></div></div>
  <div class="card flush"><div class="card-h" style="padding:20px 22px 0"><h3>Все платежи за период</h3></div><div class="table-wrap"><table class="tbl compact"><thead><tr><th>Дата</th><th>Ученик</th><th>Группа</th><th>Период</th><th>Способ</th><th class="right">Сумма</th></tr></thead><tbody>
    ${pays.slice(0, 200).map(p => { const s = S(p.student_id), g = G(p.group_id); return `<tr><td class="nowrap">${fmtDate(p.paid_at)}</td><td class="strong">${esc(s ? s.full_name : '—')}</td><td>${esc(g ? g.name : '—')}</td><td class="nowrap">${esc(monthLabel(p.period_month))}</td><td>${esc(METHODS[p.method] || '')}</td><td class="right nowrap strong">${money(p.amount)}</td></tr>`; }).join('')}</tbody></table></div>
    ${pays.length > 200 ? `<div class="small muted" style="padding:12px 18px;border-top:1px solid var(--line)">В таблице первые 200 строк. В CSV попадут все ${pays.length}.</div>` : ''}</div>`;
}

/* ---------- Заявки ---------- */
const APP_ST = { new: ['Новая', 'info'], contacted: ['Связались', 'warn'], enrolled: ['Записан', 'ok'], rejected: ['Отказ', 'gray'] };
const digitsOf = s => String(s || '').replace(/\D/g, '');
const A = id => db.applications.find(a => a.id === id);
function newApps() { return db.applications.filter(a => a.status === 'new'); }
const applyUrl = () => location.origin + '/apply';
const appTab = () => ui.filters.applications.tab || (newApps().length ? 'new' : 'all');
const fmtDateTime = ms => { const d = new Date(ms); return `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`; };
function timeAgo(ms) {
  const m = Math.floor((Date.now() - ms) / 60000);
  if (m < 1) return 'только что';
  if (m < 60) return m + ' мин назад';
  const h = Math.floor(m / 60);
  if (h < 24) return h + ' ч назад';
  return fmtDateTime(ms).slice(0, 10);
}
async function copyText(t) {
  try { await navigator.clipboard.writeText(t); return true; } catch (e) { /* пробуем запасной способ */ }
  const ta = document.createElement('textarea'); ta.value = t; ta.style.cssText = 'position:fixed;opacity:0;top:0;left:0';
  document.body.appendChild(ta); ta.select();
  let ok = false; try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
  ta.remove(); return ok;
}

function appsTabs() {
  const tab = appTab(), cnt = st => db.applications.filter(a => a.status === st).length;
  const tabs = [['all', 'Все', db.applications.length], ['new', 'Новые', cnt('new')], ['contacted', 'Связались', cnt('contacted')], ['enrolled', 'Записаны', cnt('enrolled')], ['rejected', 'Отказ', cnt('rejected')]];
  return `<div class="tabs" role="tablist">${tabs.map(([k, l, n]) => `<button type="button" class="${tab === k ? 'on' : ''}" data-action="app-tab" data-tab="${k}">${l}<span class="tab-n">${n}</span></button>`).join('')}</div>`;
}
function pageApplications() {
  const f = ui.filters.applications;
  const groups = db.groups.slice().sort((a, b) => a.name.localeCompare(b.name, 'ru')).map(g => [g.id, g.name]).concat([['__none', 'Курс не выбран']]);
  return `${pageHead('Заявки', 'Те, кто хочет учиться: свяжитесь и запишите в группу', `<button class="btn ghost" type="button" data-action="app-copy">${ico('link', 18)} Скопировать ссылку</button>
    <a class="btn primary" href="/apply" target="_blank" rel="noopener">${ico('arrow', 18)} Открыть форму</a>`)}
  <div class="hint">Отправляйте эту ссылку в Telegram, Instagram и на сайт: <b>${esc(applyUrl())}</b>. Заявки появятся здесь, а в меню загорится счётчик новых.</div>
  <div id="apps-tabs">${appsTabs()}</div>
  <div class="card flush">
    <div class="toolbar">
      <div class="search">${ico('search', 18)}<input class="input" placeholder="Поиск по имени, телефону или комментарию" value="${esc(f.q)}" data-filter="applications.q" aria-label="Поиск"></div>
      <select class="input" data-filter="applications.group" aria-label="Курс">${opts(groups, f.group, 'Все курсы')}</select>
    </div>
    <div id="apps-list">${appsList()}</div>
  </div>`;
}
function appsList() {
  const f = ui.filters.applications, tab = appTab(), q = f.q.trim().toLowerCase(), qd = digitsOf(q);
  const list = db.applications.filter(a => {
    if (tab !== 'all' && a.status !== tab) return false;
    if (f.group === '__none' ? a.group_id : (f.group && a.group_id !== f.group)) return false;
    if (q && !(a.full_name.toLowerCase().includes(q) || (qd && digitsOf(a.phone).includes(qd)) || String(a.message).toLowerCase().includes(q))) return false;
    return true;
  }).sort((a, b) => b.created_at - a.created_at);
  if (!list.length) {
    if (!db.applications.length) return empty('Заявок пока нет', 'Когда кто-то оставит заявку на странице записи, она появится здесь. Скопируйте ссылку выше и отправьте её тем, кто хочет учиться.', 'inbox');
    return empty(tab === 'new' && !q && !f.group ? 'Новых заявок нет' : 'Ничего не найдено', 'Смените вкладку или фильтры', 'inbox');
  }
  return list.map(appItem).join('');
}
function appItem(a) {
  const [stText, stKind] = APP_ST[a.status] || [a.status, 'gray'];
  const g = G(a.group_id), id = esc(a.id);
  const course = a.course_title || (g ? (g.course || g.name) : '');
  const open = a.status === 'new' || a.status === 'contacted';
  const btns = [];
  if (a.status === 'new') btns.push(`<button class="btn soft sm" type="button" data-action="app-contacted" data-id="${id}">${ico('phone', 15)} Связались</button>`);
  if (open) btns.push(`<button class="btn primary sm" type="button" data-action="app-enroll" data-id="${id}">${ico('tick', 15)} Записать</button>`);
  if (a.status === 'rejected') btns.push(`<button class="btn soft sm" type="button" data-action="app-reopen" data-id="${id}">${ico('reset', 15)} Вернуть в новые</button>`);
  if (a.status === 'enrolled' && S(a.student_id)) btns.push(`<button class="btn ghost sm" type="button" data-action="go" data-href="#/students/${esc(a.student_id)}">Открыть ученика ${ico('arrow', 15)}</button>`);
  const icons = [];
  if (open) icons.push(`<button class="icon-btn del" type="button" title="Отклонить" aria-label="Отклонить" data-action="app-reject" data-id="${id}">${ico('x')}</button>`);
  icons.push(`<button class="icon-btn" type="button" title="Заметка" aria-label="Заметка" data-action="app-note" data-id="${id}">${ico('edit')}</button>`);
  icons.push(`<button class="icon-btn del" type="button" title="Удалить" aria-label="Удалить" data-action="app-del" data-id="${id}">${ico('trash')}</button>`);
  return `<div class="app-item">
    <div class="app-top"><div class="person grow">${avatar(a.full_name)}<div><b>${esc(a.full_name)}</b><small><a href="tel:${esc(String(a.phone).replace(/[^\d+]/g, ''))}">${esc(a.phone)}</a></small></div></div>
      <div class="app-meta">${badge(stText, stKind)}<small class="muted" title="${esc(fmtDateTime(a.created_at))}">${esc(timeAgo(a.created_at))}</small></div></div>
    <div class="app-course${course ? '' : ' muted'}">${ico('layers', 15)} ${course ? esc(course) + (g && g.status === 'closed' ? ' (группа закрыта)' : '') : 'Курс не выбран: нужна консультация'}</div>
    ${a.message ? `<div class="app-msg">${esc(a.message)}</div>` : ''}
    ${a.note ? `<div class="app-note">${ico('edit', 14)}<span>${esc(a.note)}</span></div>` : ''}
    <div class="app-actions">${btns.join('')}<span class="grow"></span>${icons.join('')}</div></div>`;
}

/* ---------- Настройки ---------- */
/* =====================================================================
   Доступы LMS: преподаватели и логины учеников
   ===================================================================== */
const TCH = id => db.teachers.find(t => t.id === id);
const accOf = sid => db.accounts.find(a => a.student_id === sid);
const lmsUrl = () => location.origin + '/lms';
const teacherGroups = tid => db.group_teachers.filter(x => x.teacher_id === tid).map(x => G(x.group_id)).filter(Boolean);
function genPw() {
  const abc = 'abcdefghjkmnpqrstuvwxyz23456789', a = new Uint32Array(8); crypto.getRandomValues(a);
  return [...a].map(n => abc[n % abc.length]).join('');
}
function teachersCard() {
  const rows = db.teachers.map(t => {
    const gs = teacherGroups(t.id);
    return `<tr><td class="strong">${esc(t.full_name)}${t.status === 'disabled' ? ' ' + badge('Отключён', 'gray') : ''}</td><td class="nowrap"><code>${esc(t.login)}</code></td>
      <td>${gs.length ? gs.map(g => `<span class="chip">${esc(g.name)}</span>`).join(' ') : '<span class="muted">группы не назначены</span>'}</td>
      <td class="acts"><button class="btn soft sm" type="button" data-action="teacher-groups" data-id="${esc(t.id)}">Группы</button>
      <button class="icon-btn" type="button" title="Новый пароль" aria-label="Новый пароль" data-action="teacher-pass" data-id="${esc(t.id)}">${ico('key')}</button>
      <button class="icon-btn" type="button" title="Изменить" aria-label="Изменить" data-action="teacher-edit" data-id="${esc(t.id)}">${ico('edit')}</button>
      <button class="icon-btn del" type="button" title="Удалить" aria-label="Удалить" data-action="teacher-del" data-id="${esc(t.id)}">${ico('trash')}</button></td></tr>`;
  }).join('');
  return `<div class="card flush" id="teachers-card"><div class="card-h" style="padding:18px 20px 0"><h3>Преподаватели</h3><button class="btn primary sm" type="button" data-action="teacher-new">${ico('plus', 16)} Добавить</button></div>
    ${rows ? `<div class="table-wrap"><table class="tbl"><thead><tr><th>ФИО</th><th>Логин</th><th>Группы</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>`
      : empty('Преподавателей пока нет', 'Добавьте преподавателя и назначьте ему группы — он увидит их в кабинете /lms', 'users', 'sm')}</div>`;
}
function accStudents() {
  const f = ui.filters.access, q = f.q.trim().toLowerCase();
  let list = db.students.filter(s => s.status === 'active');
  if (f.group) { const ids = new Set(membersOfGroup(f.group).map(x => x.id)); list = list.filter(s => ids.has(s.id)); }
  if (q) list = list.filter(s => s.full_name.toLowerCase().includes(q) || (accOf(s.id) && accOf(s.id).login.toLowerCase().includes(q)));
  list.sort(byName);
  if (!list.length) return empty('Никого не найдено', '', 'search', 'sm');
  return `<div class="table-wrap"><table class="tbl"><thead><tr><th>Ученик</th><th>Группы</th><th>Логин</th><th></th></tr></thead><tbody>${list.map(s => {
    const a = accOf(s.id), gs = groupsOfStudent(s.id);
    return `<tr><td class="strong">${esc(s.full_name)}</td><td>${gs.map(g => `<span class="chip">${esc(g.name)}</span>`).join(' ') || '<span class="muted">—</span>'}</td>
      <td>${a ? `<code>${esc(a.login)}</code>` : '<span class="muted">нет доступа</span>'}</td>
      <td class="acts"><button class="btn ${a ? 'ghost' : 'soft'} sm" type="button" data-action="acc-edit" data-id="${esc(s.id)}">${a ? 'Изменить' : 'Выдать доступ'}</button>
      ${a ? `<button class="icon-btn del" type="button" title="Закрыть доступ" aria-label="Закрыть доступ" data-action="acc-del" data-id="${esc(s.id)}">${ico('trash')}</button>` : ''}</td></tr>`;
  }).join('')}</tbody></table></div><div class="small muted" style="padding:12px 18px;border-top:1px solid var(--line)">Показано: ${list.length} · с доступом: ${list.filter(s => accOf(s.id)).length}</div>`;
}
function pageAccess() {
  const f = ui.filters.access, groups = db.groups.filter(g => g.status === 'active').sort((a, b) => a.name.localeCompare(b.name, 'ru'));
  return `${pageHead('Доступы LMS', 'Кабинеты преподавателей и учеников: логины, пароли и привязка к группам')}
  <div class="notice" style="margin-bottom:20px"><div class="grow"><b>Адрес кабинета:</b> <code>${esc(lmsUrl())}</code> — раздайте его преподавателям и ученикам вместе с логином и паролем.</div>
    <button class="btn soft sm" type="button" data-action="lms-copy">${ico('link', 16)} Скопировать</button> <a class="btn ghost sm" href="/lms" target="_blank" rel="noopener">Открыть</a></div>
  ${teachersCard()}
  <div class="card flush" style="margin-top:20px"><div class="card-h" style="padding:18px 20px 0"><h3>Ученики</h3></div>
    <div class="toolbar" style="padding:14px 20px">
      <div class="search">${ico('search', 18)}<input class="input" placeholder="Поиск по имени или логину" value="${esc(f.q)}" data-filter="access.q" aria-label="Поиск"></div>
      <select class="input" data-filter="access.group" aria-label="Группа">${opts(groups.map(g => [g.id, g.name]), f.group, 'Все группы')}</select>
      <button class="btn primary sm" type="button" data-action="acc-bulk">${ico('key', 16)} Выдать доступы всей группе</button></div>
    <div id="acc-list">${accStudents()}</div></div>`;
}

/* =====================================================================
   Магазин CoinShop, заказы, баллы и коины учеников
   ===================================================================== */
let shopData = null, shopTab = 'orders';
const ORDER_ST = { new: ['Новый', 'info'], done: ['Выдан', 'ok'], cancelled: ['Отменён', 'gray'] };
async function loadShop() {
  try { shopData = await api('GET', '/api/game/overview'); }
  catch (e) { if (!e.silent) toast(e.message, 'error'); return; }
  const r = $('#shop-root'); if (r) r.innerHTML = shopBody();
}
function pageShop() {
  return `${pageHead('Магазин и баллы', 'Товары за коины, выдача заказов и начисления ученикам')}<div id="shop-root">${shopData ? shopBody() : '<div class="card"><div class="muted" style="padding:20px">Загрузка…</div></div>'}</div>`;
}
function shopBody() {
  const d = shopData, newN = d.orders.filter(o => o.status === 'new').length;
  const tabs = [['orders', 'Заказы' + (newN ? ' · ' + newN : '')], ['products', 'Товары'], ['points', 'Баллы и коины']];
  return `<div class="tabs" style="margin-bottom:18px">${tabs.map(([k, l]) => `<button type="button" class="tab${shopTab === k ? ' on' : ''}" data-action="shop-tab" data-tab="${k}">${esc(l)}</button>`).join('')}</div>`
    + (shopTab === 'orders' ? shopOrders(d) : shopTab === 'products' ? shopProducts(d) : shopPoints(d));
}
function shopOrders(d) {
  if (!d.orders.length) return `<div class="card">${empty('Заказов пока нет', 'Когда ученик купит товар за коины, заказ появится здесь', 'gift')}</div>`;
  return `<div class="card flush"><div class="table-wrap"><table class="tbl"><thead><tr><th>Дата</th><th>Ученик</th><th>Товары</th><th class="right">Коины</th><th>Статус</th><th></th></tr></thead><tbody>${d.orders.map(o => {
    const st = ORDER_ST[o.status] || [o.status, 'gray'];
    return `<tr><td class="nowrap">${esc(fmtDateTime(o.created_at))}</td><td class="strong">${esc(o.full_name)}</td>
      <td>${o.items.map(i => `${esc(i.icon || '')} ${esc(i.title)} × ${i.qty}`).join('<br>')}</td><td class="right">${o.total}</td><td>${badge(st[0], st[1])}</td>
      <td class="acts">${o.status === 'new' ? `<button class="btn soft sm" type="button" data-action="order-done" data-id="${esc(o.id)}">Выдан</button><button class="btn ghost sm" type="button" data-action="order-cancel" data-id="${esc(o.id)}">Отменить</button>` : ''}</td></tr>`;
  }).join('')}</tbody></table></div></div>`;
}
function shopProducts(d) {
  const add = `<div style="display:flex;justify-content:flex-end;margin-bottom:14px"><button class="btn primary" type="button" data-action="product-new">${ico('plus', 16)} Добавить товар</button></div>`;
  if (!d.products.length) return add + `<div class="card">${empty('Товаров пока нет', 'Добавьте первый товар: ученики смогут купить его за коины', 'gift')}</div>`;
  return add + `<div class="card flush"><div class="table-wrap"><table class="tbl"><thead><tr><th>Товар</th><th class="right">Цена, коинов</th><th class="right">Остаток</th><th>Показ</th><th></th></tr></thead><tbody>${d.products.map(p => `<tr>
    <td class="strong"><span style="font-size:20px;margin-right:8px">${esc(p.icon)}</span>${esc(p.title)}${p.description ? `<div class="small muted">${esc(p.description)}</div>` : ''}</td>
    <td class="right">${p.price}</td><td class="right">${p.stock === null ? '∞' : p.stock}</td><td>${p.active ? badge('В магазине', 'ok') : badge('Скрыт', 'gray')}</td>
    <td class="acts"><button class="icon-btn" type="button" title="Изменить" aria-label="Изменить" data-action="product-edit" data-id="${esc(p.id)}">${ico('edit')}</button>
    <button class="icon-btn del" type="button" title="Удалить" aria-label="Удалить" data-action="product-del" data-id="${esc(p.id)}">${ico('trash')}</button></td></tr>`).join('')}</tbody></table></div></div>`;
}
function shopPoints(d) {
  const r = d.rules, students = db.students.filter(s => s.status === 'active').sort(byName);
  const rule = (k, label, hint) => `<div class="field"><label>${label}</label><input class="input" type="number" name="${k}" min="0" max="1000" step="1" value="${r[k]}" required><div class="small muted">${hint}</div></div>`;
  return `<div class="grid2" style="align-items:start">
    <div class="card"><div class="card-h"><h3>Начислить или списать</h3></div>
      <form data-form="adjust">
        <div class="field"><label>Ученик</label><select class="input" name="student_id" required>${opts(students.map(s => [s.id, s.full_name]), '', 'Выберите ученика')}</select></div>
        <div class="grid2"><div class="field"><label>Баллы</label><input class="input" type="number" name="points" step="1" placeholder="0"></div>
        <div class="field"><label>Коины</label><input class="input" type="number" name="coins" step="1" placeholder="0"></div></div>
        <div class="field"><label>Причина</label><input class="input" name="reason" maxlength="120" placeholder="Например: победа в хакатоне"></div>
        <div class="small muted" style="margin-bottom:12px">Минус списывает. Баллы влияют на рейтинг, коины можно потратить в магазине.</div>
        <button class="btn primary" type="submit">Применить</button></form></div>
    <div class="card"><div class="card-h"><h3>Правила начисления</h3></div>
      <form data-form="rules">
        ${rule('lesson_points', 'Баллы за пройденный урок', 'Начисляются один раз за урок')}${rule('lesson_coins', 'Коины за пройденный урок', '')}
        ${rule('quiz_points', 'Баллы за верный ответ в тесте', 'Только за улучшение лучшего результата')}${rule('quiz_coins', 'Коины за верный ответ в тесте', '')}
        ${rule('task_coins_per_10', 'Коины за каждые 10 баллов оценки', 'Баллы за задание равны оценке преподавателя')}
        <button class="btn primary" type="submit">Сохранить правила</button></form></div></div>
    <div class="card flush" style="margin-top:20px"><div class="card-h" style="padding:18px 20px 0"><h3>Лидеры по баллам</h3></div>
      ${d.top.length ? `<div class="table-wrap"><table class="tbl"><thead><tr><th>#</th><th>Ученик</th><th class="right">Баллы</th><th class="right">Коины</th></tr></thead><tbody>${d.top.map((t, i) => `<tr><td>${i + 1}</td><td class="strong">${esc(t.full_name)}</td><td class="right">${t.points}</td><td class="right">${t.coins}</td></tr>`).join('')}</tbody></table></div>` : empty('Начислений пока нет', '', 'chart', 'sm')}</div>`;
}
function productForm(p) {
  modal(p ? 'Изменить товар' : 'Новый товар', `<form data-form="product" data-id="${p ? esc(p.id) : ''}">
    <div class="grid2">${field('Название *', `<input class="input" name="title" required maxlength="80" value="${esc(p ? p.title : '')}" placeholder="Кружка NextCode">`)}
    ${field('Значок (эмодзи)', `<input class="input" name="icon" maxlength="8" value="${esc(p ? p.icon : '🎁')}">`)}</div>
    ${field('Описание', `<input class="input" name="description" maxlength="300" value="${esc(p ? p.description : '')}">`)}
    <div class="grid2">${field('Цена в коинах *', `<input class="input" type="number" name="price" required min="1" step="1" value="${p ? p.price : ''}">`)}
    ${field('Остаток (пусто — без ограничения)', `<input class="input" type="number" name="stock" min="0" step="1" value="${p && p.stock !== null ? p.stock : ''}">`)}</div>
    <label class="check"><input type="checkbox" name="active" ${!p || p.active ? 'checked' : ''}> Показывать в магазине</label>
    <div class="modal-foot"><button class="btn ghost" type="button" data-action="modal-close">Отмена</button><button class="btn primary" type="submit">${p ? 'Сохранить' : 'Добавить'}</button></div></form>`);
}
function teacherForm(t) {
  modal(t ? 'Изменить преподавателя' : 'Новый преподаватель', `<form data-form="teacher" data-id="${t ? esc(t.id) : ''}">
    ${field('ФИО *', `<input class="input" name="full_name" required maxlength="80" value="${t ? esc(t.full_name) : ''}">`)}
    ${field('Логин *', `<input class="input" name="login" required maxlength="32" autocapitalize="none" autocomplete="off" value="${t ? esc(t.login) : ''}" placeholder="например, aziz.k">`)}
    ${t ? field('Статус', `<select class="input" name="status"><option value="active"${t.status === 'active' ? ' selected' : ''}>Активен</option><option value="disabled"${t.status === 'disabled' ? ' selected' : ''}>Отключён (вход закрыт)</option></select>`)
        : field('Пароль * (минимум 6 символов)', `<div class="pw-row"><input class="input" name="password" required minlength="6" maxlength="72" autocomplete="new-password" value="${genPw()}"></div><div class="hint">Пароль сгенерирован, его можно изменить. Передайте его преподавателю — потом он не будет виден.</div>`)}
    <div class="modal-foot"><button class="btn ghost" type="button" data-action="modal-close">Отмена</button><button class="btn primary" type="submit">Сохранить</button></div></form>`);
}
function passForm(kind, id, name, login) {
  modal('Новый пароль', `<form data-form="newpass" data-kind="${kind}" data-id="${esc(id)}"><p class="muted" style="margin-bottom:14px">${esc(name)} · логин <code>${esc(login)}</code>. Прежние сессии будут закрыты.</p>
    ${field('Новый пароль * (минимум 6 символов)', `<input class="input" name="password" required minlength="6" maxlength="72" autocomplete="new-password" value="${genPw()}">`)}
    <div class="modal-foot"><button class="btn ghost" type="button" data-action="modal-close">Отмена</button><button class="btn primary" type="submit">Сменить пароль</button></div></form>`);
}
function accForm(sid) {
  const st = S(sid); if (!st) return; const a = accOf(sid);
  const parts = st.full_name.trim().toLowerCase().split(/\s+/);
  const suggest = a ? a.login : ((parts[0] || 'student').replace(/[^a-z0-9]/g, '') || 'student') + ((parts[1] || '')[0] || '').replace(/[^a-z0-9]/g, '') + Math.floor(10 + Math.random() * 90);
  modal(a ? 'Доступ ученика' : 'Выдать доступ ученику', `<form data-form="acc" data-id="${esc(sid)}"><p class="muted" style="margin-bottom:14px">Ученик: <b style="color:var(--text)">${esc(st.full_name)}</b></p>
    ${field('Логин * (латиница, цифры, . _ -)', `<input class="input" name="login" required maxlength="32" autocapitalize="none" autocomplete="off" value="${esc(suggest)}">`)}
    ${field(a ? 'Новый пароль (оставьте пустым, чтобы не менять)' : 'Пароль * (минимум 6 символов)', `<input class="input" name="password" ${a ? '' : 'required'} minlength="6" maxlength="72" autocomplete="new-password" value="${a ? '' : genPw()}">`)}
    <div class="modal-foot"><button class="btn ghost" type="button" data-action="modal-close">Отмена</button><button class="btn primary" type="submit">Сохранить</button></div></form>`);
}
function tgroupsForm(tid) {
  const t = TCH(tid); if (!t) return; const mine = new Set(teacherGroups(tid).map(g => g.id));
  const gs = db.groups.slice().sort((a, b) => a.name.localeCompare(b.name, 'ru'));
  modal('Группы преподавателя', `<form data-form="tgroups" data-id="${esc(tid)}"><p class="muted" style="margin-bottom:12px">${esc(t.full_name)} увидит отмеченные группы в своём кабинете.</p>
    <div class="check-list">${gs.map(g => `<label class="check"><input type="checkbox" name="g" value="${esc(g.id)}"${mine.has(g.id) ? ' checked' : ''}> <span><b>${esc(g.name)}</b> <span class="muted small">${esc(g.course || '')}${g.status === 'closed' ? ' · закрыта' : ''}</span></span></label>`).join('') || '<div class="muted">Групп нет</div>'}</div>
    <div class="modal-foot"><button class="btn ghost" type="button" data-action="modal-close">Отмена</button><button class="btn primary" type="submit">Сохранить</button></div></form>`);
}
function bulkResult(created, groupName) {
  const text = created.map(c => `${c.full_name}\t${c.login}\t${c.password}`).join('\n');
  modal('Доступы выданы', `${created.length ? `<p class="muted" style="margin-bottom:12px">Группа «${esc(groupName)}». <b style="color:var(--text)">Пароли показаны один раз</b> — сохраните или скопируйте их сейчас.</p>
    <div class="table-wrap"><table class="tbl compact" style="min-width:0"><thead><tr><th>Ученик</th><th>Логин</th><th>Пароль</th></tr></thead><tbody>${created.map(c => `<tr><td>${esc(c.full_name)}</td><td><code>${esc(c.login)}</code></td><td><code>${esc(c.password)}</code></td></tr>`).join('')}</tbody></table></div>
    <textarea id="bulk-text" hidden>${esc(text)}</textarea>`
    : '<p class="muted">У всех учеников этой группы доступ уже есть.</p>'}
    <div class="modal-foot">${created.length ? `<button class="btn soft" type="button" data-action="bulk-copy">${ico('link', 16)} Скопировать всё</button>` : ''}<button class="btn primary" type="button" data-action="modal-close">Готово</button></div>`);
}

function pageSettings() {
  return `${pageHead('Настройки', 'Безопасность и данные')}
  <div class="grid cols-2e">
    <div class="card"><div class="card-h"><h3>Смена пароля</h3></div>
      <form data-form="password" autocomplete="off">
        <div class="field"><label>Текущий пароль</label><input class="input" type="password" name="old" required autocomplete="current-password"></div>
        <div class="field"><label>Новый пароль (минимум 6 символов)</label><input class="input" type="password" name="pw1" required minlength="6" autocomplete="new-password"></div>
        <div class="field"><label>Повторите новый пароль</label><input class="input" type="password" name="pw2" required minlength="6" autocomplete="new-password"></div>
        <button class="btn primary" type="submit">Сохранить пароль</button></form></div>
    <div class="card"><div class="card-h"><h3>Данные</h3></div>
      <p class="muted small" style="margin-bottom:10px">Где хранятся данные: <b id="storageInfo">проверяю…</b></p>
      <p class="muted small" style="margin-bottom:16px">Здесь можно скачать выгрузку всех записей в JSON. О резервных копиях базы см. README.</p>
      <div style="display:flex;flex-direction:column;gap:10px;align-items:flex-start">
        <button class="btn ghost" type="button" data-action="data-export">${ico('download', 16)} Скачать выгрузку (JSON)</button></div></div>
  </div>`;
}

/* =====================================================================
   Роутер и рендер
   ===================================================================== */
function parseRoute() {
  const h = location.hash.replace(/^#\/?/, '').split('?')[0];
  const parts = h.split('/').filter(Boolean);
  return { page: parts[0] || 'dashboard', id: parts[1] ? decodeURIComponent(parts[1]) : null };
}
async function loadStorageInfo() {
  let text = 'не удалось определить';
  try {
    const h = await (await fetch('/api/health', { credentials: 'same-origin' })).json();
    text = h.storage === 'cloud' ? 'облачная база Turso (данные сохраняются постоянно)' : 'локальный файл на сервере (data/academy.db)';
    if (h.version) text += ' · версия ' + h.version;
    text += ` · сейчас в базе: учеников ${db.students.length}, групп ${db.groups.length}`;
  } catch (e) { /* не критично: просто покажем «не удалось определить» */ }
  const el = $('#storageInfo'); if (el) el.textContent = text;
}
function render() {
  const app = $('#app');
  if (!sessionOn) { app.innerHTML = loginView(); return; }
  const r = parseRoute();
  const pages = { dashboard: () => pageDashboard(), students: id => id ? pageStudent(id) : pageStudents(), groups: id => id ? pageGroup(id) : pageGroups(),
    attendance: () => pageAttendance(), payments: () => pagePayments(), reports: () => pageReports(), settings: () => pageSettings(),
    applications: () => pageApplications(), access: () => pageAccess(), shop: () => pageShop() };
  const page = pages[r.page] ? r.page : 'dashboard';
  let content;
  try { content = pages[page](r.id); }
  catch (e) { console.error(e); content = `<div class="card">${empty('Ошибка отображения страницы', String(e.message || e), 'alert')}</div>`; }
  app.innerHTML = shell(page, content);
  if (page === 'settings') loadStorageInfo();
  if (page === 'shop') loadShop();
}
const regions = {
  access: () => { const r = $('#acc-list'); if (r) r.innerHTML = accStudents(); },
  students: () => { const r = $('#students-table'); if (r) r.innerHTML = studentsTable(); },
  groups: () => { const r = $('#groups-grid'); if (r) r.innerHTML = groupsGrid(); },
  payments: () => { const r = $('#pay-body'); if (r) r.innerHTML = payBody(); },
  reports: () => { const r = $('#report-body'); if (r) r.innerHTML = reportBody(); },
  applications: () => { const r = $('#apps-list'), t = $('#apps-tabs'); if (r) r.innerHTML = appsList(); if (t) t.innerHTML = appsTabs(); },
};
const refreshAtt = () => { const b = $('#att-body'); if (b) b.innerHTML = attBody(); };

/* Заявки приходят снаружи, пока администратор работает в панели, поэтому список заявок подтягивается сам:
   при открытии «Главной» и «Заявок», при возврате на вкладку браузера и раз в 30 секунд. Остальные данные меняет только сам администратор. */
const appsSignature = list => list.map(a => a.id + ':' + a.status + ':' + a.updated_at).join('|');
function paintBadge() {
  const n = newApps().length, link = document.querySelector('.nav a[href="#/applications"]');
  if (!link) return;
  let b = link.querySelector('.nav-badge');
  if (n && !b) { b = document.createElement('em'); b.className = 'nav-badge'; link.appendChild(b); }
  if (b) { if (n) { b.textContent = n; b.title = 'Новых заявок: ' + n; } else b.remove(); }
}
async function syncApplications() {
  if (!sessionOn || document.hidden) return;
  let d;
  try { d = await api('GET', '/api/applications'); } catch (e) { return; }
  if (appsSignature(d.applications) === appsSignature(db.applications)) return;
  db.applications = d.applications;
  paintBadge();
  const page = parseRoute().page, busy = $('#modal-root').firstChild || $('#confirm-root').firstChild;
  if (page === 'applications') regions.applications();
  else if (page === 'dashboard' && !busy) render();
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) syncApplications(); });
setInterval(syncApplications, 30000);

/* =====================================================================
   Формы (модальные окна)
   ===================================================================== */
const field = (label, input, extra = '') => `<div class="field" ${extra}><label>${label}</label>${input}</div>`;

function openStudentForm(id) {
  const s = id ? S(id) : null;
  const act = db.groups.filter(g => g.status === 'active');
  modal(s ? 'Редактировать ученика' : 'Новый ученик', `<form data-form="student" data-id="${esc(s ? s.id : '')}">
    ${field('ФИО *', `<input class="input" name="full_name" required maxlength="120" value="${esc(s ? s.full_name : '')}" placeholder="Фамилия Имя">`)}
    <div class="grid2">${field('Телефон *', `<input class="input" name="phone" required type="tel" maxlength="25" value="${esc(s ? s.phone : '')}" placeholder="+998 90 123 45 67">`)}
    ${field('Телефон родителя', `<input class="input" name="parent_phone" type="tel" maxlength="25" value="${esc(s ? s.parent_phone : '')}" placeholder="+998 ...">`)}</div>
    <div class="grid2">${field('Дата рождения', `<input class="input" name="birth_date" type="date" max="${todayStr()}" value="${esc(s ? s.birth_date : '')}">`)}
    ${s ? field('Статус', `<select class="input" name="status">${opts(Object.entries(ST_STUDENT), s.status)}</select>`)
        : field('Группа', `<select class="input" name="group_id">${opts(act.map(g => [g.id, g.name]), '', 'Без группы')}</select>`)}</div>
    ${field('Заметка', `<textarea class="input" name="note" maxlength="500">${esc(s ? s.note : '')}</textarea>`)}
    <div class="modal-foot"><button class="btn ghost" type="button" data-action="modal-close">Отмена</button><button class="btn primary" type="submit">${s ? 'Сохранить' : 'Добавить'}</button></div></form>`);
}
function openGroupForm(id) {
  const g = id ? G(id) : null;
  modal(g ? 'Редактировать группу' : 'Новая группа', `<form data-form="group" data-id="${esc(g ? g.id : '')}">
    ${field('Название *', `<input class="input" name="name" required maxlength="80" value="${esc(g ? g.name : '')}" placeholder="Например, Frontend-2">`)}
    <div class="grid2">${field('Курс / направление', `<input class="input" name="course" maxlength="120" value="${esc(g ? g.course : '')}">`)}
    ${field('Преподаватель', `<input class="input" name="teacher" maxlength="120" value="${esc(g ? g.teacher : '')}">`)}</div>
    ${field('Филиал (для рейтинга учеников)', `<input class="input" name="branch" maxlength="60" value="${esc(g ? g.branch || '' : '')}" placeholder="Например: Sergeli">`)}
    <label class="check" style="margin:2px 0 12px"><input type="checkbox" name="strict_deadline" ${g && g.strict_deadline ? 'checked' : ''}> Строгие дедлайны (для Senior-групп): у каждого домашнего задания обязателен срок сдачи, после срока ученик не сможет отправить работу</label>
    ${field('Дни занятий *', `<div class="daypick">${DAY_ORDER.map(d => `<label><input type="checkbox" name="days" value="${d}" ${g && g.days.includes(d) ? 'checked' : ''}><span>${DAYS[d]}</span></label>`).join('')}</div>`)}
    <div class="grid2">${field('Начало *', `<input class="input" type="time" name="time_start" required value="${esc(g ? g.time_start : '14:00')}">`)}
    ${field('Конец *', `<input class="input" type="time" name="time_end" required value="${esc(g ? g.time_end : '16:00')}">`)}</div>
    <div class="grid2">${field('Стоимость в месяц, сум *', `<input class="input" type="number" name="price" required min="0" step="1" value="${g ? esc(g.price) : ''}" placeholder="500000">`)}
    ${field('Дата старта *', `<input class="input" type="date" name="start_date" required value="${esc(g ? g.start_date : todayStr())}">`)}</div>
    ${g ? field('Статус', `<select class="input" name="status">${opts(Object.entries(ST_GROUP), g.status)}</select>`) : ''}
    <div class="modal-foot"><button class="btn ghost" type="button" data-action="modal-close">Отмена</button><button class="btn primary" type="submit">${g ? 'Сохранить' : 'Создать'}</button></div></form>`);
}
function payInfo(sid, gid, period, excludeId) {
  const g = G(gid); if (!g || !period) return null;
  const paid = sum(db.payments.filter(p => p.student_id === sid && p.group_id === gid && p.period_month === period && p.id !== excludeId), p => p.amount);
  return { price: Number(g.price) || 0, paid, rest: Math.max(0, (Number(g.price) || 0) - paid) };
}
const payHint = (sid, gid, period, excludeId) => { const i = payInfo(sid, gid, period, excludeId); return i ? `Стоимость: <b>${money(i.price)}</b> · уже оплачено за период: <b>${money(i.paid)}</b> · остаток: <b>${money(i.rest)}</b>` : 'Выберите ученика и группу, чтобы увидеть остаток'; };
const payGroupOptions = (sid, gid) => {
  const gs = groupsOfStudent(sid); const g = G(gid); if (g && !gs.some(x => x.id === g.id)) gs.push(g);
  return gs.length ? opts(gs.map(x => [x.id, x.name]), gid) : opts([], '', sid ? 'У ученика нет активных групп' : 'Сначала выберите ученика');
};
function openPaymentForm({ id, student, group, period } = {}) {
  const p = id ? db.payments.find(x => x.id === id) : null;
  const sid = p ? p.student_id : (student || '');
  let gid = p ? p.group_id : (group || '');
  if (!gid && sid) { const gs = groupsOfStudent(sid); if (gs.length === 1) gid = gs[0].id; }
  const per = p ? p.period_month : (period || curMonth());
  const studs = db.students.filter(s => s.status === 'active' || (p && s.id === p.student_id)).sort(byName);
  const info = payInfo(sid, gid, per, p ? p.id : null);
  const amount = p ? p.amount : (info && info.rest ? info.rest : '');
  modal(p ? 'Редактировать оплату' : 'Новая оплата', `<form data-form="payment" data-id="${esc(p ? p.id : '')}">
    ${field('Ученик *', `<select class="input" name="student_id" required data-pay="student">${opts(studs.map(s => [s.id, s.full_name]), sid, 'Выберите ученика')}</select>`)}
    ${field('Группа *', `<select class="input" name="group_id" required data-pay="group">${payGroupOptions(sid, gid)}</select>`)}
    <div class="grid2">${field('Период оплаты (месяц) *', `<input class="input" type="month" name="period_month" required value="${esc(per)}" data-pay="period" placeholder="ГГГГ-ММ">`)}
    ${field('Сумма, сум *', `<input class="input" type="number" name="amount" required min="1" step="1" value="${esc(amount)}">`)}</div>
    <div class="hint" id="payHint">${payHint(sid, gid, per, p ? p.id : null)}</div>
    <div class="grid2">${field('Дата оплаты *', `<input class="input" type="date" name="paid_at" required max="${todayStr()}" value="${esc(p ? p.paid_at : todayStr())}">`)}
    ${field('Способ *', `<select class="input" name="method">${opts(Object.entries(METHODS), p ? p.method : 'cash')}</select>`)}</div>
    ${field('Комментарий', `<input class="input" name="comment" maxlength="200" value="${esc(p ? p.comment : '')}">`)}
    <div class="modal-foot"><button class="btn ghost" type="button" data-action="modal-close">Отмена</button><button class="btn primary" type="submit">${p ? 'Сохранить' : 'Принять оплату'}</button></div></form>`);
}
function payRecalc(form, which) {
  const el = form.elements;
  if (which === 'student') el.group_id.innerHTML = payGroupOptions(el.student_id.value, '');
  if (which === 'student' && el.group_id.options.length === 1 && !el.group_id.value) { /* нет групп */ }
  const sid = el.student_id.value, gid = el.group_id.value, per = el.period_month.value, id = form.dataset.id || null;
  const hint = $('#payHint'); if (hint) hint.innerHTML = payHint(sid, gid, per, id);
  if (!id) { const i = payInfo(sid, gid, per, null); if (i) el.amount.value = i.rest || ''; }
}
function openEnrollForm(id) {
  const a = A(id); if (!a) return;
  const groups = db.groups.filter(g => g.status === 'active').sort((x, y) => x.name.localeCompare(y.name, 'ru'));
  if (!groups.length) return toast('Сначала создайте активную группу на странице «Группы»', 'error');
  const sel = groups.some(g => g.id === a.group_id) ? a.group_id : '';
  const same = db.students.find(s => digitsOf(s.phone) === digitsOf(a.phone) && s.full_name.toLowerCase() === a.full_name.toLowerCase());
  modal('Записать в группу', `<form data-form="enroll" data-id="${esc(a.id)}">
    <p class="muted" style="margin-bottom:14px">Заявитель: <b style="color:var(--text)">${esc(a.full_name)}</b><br>${esc(a.phone)}${a.course_title ? '<br>Хотел(а): <b style="color:var(--text)">' + esc(a.course_title) + '</b>' : ''}</p>
    ${field('Группа *', `<select class="input" name="group_id" required>${opts(groups.map(g => [g.id, `${g.name} · ${schedText(g)} · ${money(g.price)}`]), sel, 'Выберите группу')}</select>`)}
    <div class="hint">${same ? 'Такой ученик уже есть в базе: он будет записан в выбранную группу, дубликат не создаётся.' : 'Будет создан ученик с этим именем и телефоном и записан в группу. Телефон родителя и дату рождения можно добавить позже в карточке ученика.'}</div>
    <div class="modal-foot"><button class="btn ghost" type="button" data-action="modal-close">Отмена</button><button class="btn primary" type="submit">Записать</button></div></form>`);
}
function openAppNote(id) {
  const a = A(id); if (!a) return;
  modal('Заметка к заявке', `<form data-form="appnote" data-id="${esc(a.id)}">
    <p class="muted" style="margin-bottom:14px"><b style="color:var(--text)">${esc(a.full_name)}</b>, ${esc(a.phone)}</p>
    ${field('Заметка (видите только вы)', `<textarea class="input" name="note" maxlength="500" placeholder="Например: позвонили, придёт на пробное занятие в пятницу">${esc(a.note)}</textarea>`)}
    <div class="modal-foot"><button class="btn ghost" type="button" data-action="modal-close">Отмена</button><button class="btn primary" type="submit">Сохранить</button></div></form>`);
}
function openTransfer(sid, gid) {
  const s = S(sid), targets = db.groups.filter(g => g.status === 'active' && g.id !== gid && !groupsOfStudent(sid).some(x => x.id === g.id));
  if (!s) return;
  if (!targets.length) { toast('Нет других активных групп для перевода', 'error'); return; }
  modal('Перевод в другую группу', `<form data-form="transfer" data-sid="${esc(sid)}" data-gid="${esc(gid)}">
    <p class="muted" style="margin-bottom:14px">Ученик: <b style="color:var(--text)">${esc(s.full_name)}</b><br>Из группы: <b style="color:var(--text)">${esc((G(gid) || {}).name || '—')}</b></p>
    ${field('Новая группа *', `<select class="input" name="target" required>${opts(targets.map(g => [g.id, g.name]), '', 'Выберите группу')}</select>`)}
    <div class="modal-foot"><button class="btn ghost" type="button" data-action="modal-close">Отмена</button><button class="btn primary" type="submit">Перевести</button></div></form>`);
}

/* =====================================================================
   Обработчики форм
   ===================================================================== */
const err = m => toast(m, 'error');
const enc = encodeURIComponent;
const forms = {
  async product(f, fd, ds) {
    const body = { title: String(fd.get('title')).trim(), icon: String(fd.get('icon') || '').trim(), description: String(fd.get('description') || '').trim(), price: Number(fd.get('price')),
      stock: String(fd.get('stock') || '').trim() === '' ? null : Number(fd.get('stock')), active: fd.get('active') ? 1 : 0 };
    if (!body.title) return err('Введите название товара');
    if (!Number.isInteger(body.price) || body.price < 1) return err('Цена: целое число коинов от 1');
    if (ds.id) await api('PUT', '/api/game/products/' + enc(ds.id), body); else await api('POST', '/api/game/products', body);
    toast('Товар сохранён'); closeModal(); await loadShop();
  },
  async adjust(f, fd) {
    const body = { student_id: String(fd.get('student_id')), points: fd.get('points'), coins: fd.get('coins'), reason: String(fd.get('reason') || '').trim() };
    if (!body.student_id) return err('Выберите ученика');
    const r = await api('POST', '/api/game/adjust', body);
    toast(`Готово. Теперь у ученика ${r.points} баллов и ${r.coins} коинов`); await loadShop();
  },
  async rules(f, fd) {
    const body = {}; ['lesson_points', 'lesson_coins', 'quiz_points', 'quiz_coins', 'task_coins_per_10'].forEach(k => { body[k] = Number(fd.get(k)); });
    await api('PUT', '/api/game/rules', body); toast('Правила сохранены'); await loadShop();
  },
  async login(f, fd) {
    const login = String(fd.get('login')).trim(), password = String(fd.get('password'));
    try {
      await api('POST', '/api/auth/login', { login, password });
      await reload();
    } catch (e) { err(e.message); f.elements.password.value = ''; f.elements.password.focus(); return; }
    sessionOn = true;
    if (!location.hash || location.hash === '#/' || location.hash === '#') location.hash = '#/dashboard';
    render(); window.scrollTo(0, 0);
  },
  async enroll(f, fd, ds) {
    const gid = String(fd.get('group_id')); if (!G(gid)) return err('Выберите группу');
    const r = await api('POST', '/api/applications/' + enc(ds.id) + '/enroll', { group_id: gid });
    closeModal(); toast(r.created ? 'Ученик создан и записан в группу' : 'Существующий ученик записан в группу'); await commit();
  },
  async teacher(f, fd, ds) {
    const body = { full_name: String(fd.get('full_name')).trim(), login: String(fd.get('login')).trim() };
    if (ds.id) { body.status = String(fd.get('status')); await api('PUT', '/api/teachers/' + enc(ds.id), body); toast('Преподаватель обновлён'); }
    else { body.password = String(fd.get('password')); await api('POST', '/api/teachers', body); toast('Преподаватель добавлен. Передайте ему логин и пароль'); }
    closeModal(); await commit();
  },
  async newpass(f, fd, ds) {
    const pw = String(fd.get('password'));
    if (ds.kind === 'teacher') await api('POST', '/api/teachers/' + enc(ds.id) + '/password', { password: pw });
    else await api('POST', '/api/students/' + enc(ds.id) + '/account', { login: accOf(ds.id).login, password: pw });
    closeModal(); toast('Пароль изменён: ' + pw); await commit();
  },
  async acc(f, fd, ds) {
    const login = String(fd.get('login')).trim(), pw = String(fd.get('password') || '');
    await api('POST', '/api/students/' + enc(ds.id) + '/account', pw ? { login, password: pw } : { login });
    closeModal(); toast(pw ? 'Доступ сохранён. Пароль: ' + pw : 'Доступ сохранён'); await commit();
  },
  async tgroups(f, fd, ds) {
    const want = new Set(fd.getAll('g')), had = new Set(teacherGroups(ds.id).map(g => g.id));
    for (const g of db.groups) {
      if (want.has(g.id) === had.has(g.id)) continue;
      const ids = new Set(db.group_teachers.filter(x => x.group_id === g.id).map(x => x.teacher_id));
      if (want.has(g.id)) ids.add(ds.id); else ids.delete(ds.id);
      await api('PUT', '/api/groups/' + enc(g.id) + '/teachers', { teacher_ids: [...ids] });
    }
    closeModal(); toast('Группы преподавателя сохранены'); await commit();
  },
  async appnote(f, fd, ds) {
    await api('PATCH', '/api/applications/' + enc(ds.id), { note: String(fd.get('note') || '').trim() });
    closeModal(); toast('Заметка сохранена'); await commit();
  },
  async student(f, fd, ds) {
    const name = String(fd.get('full_name')).trim().replace(/\s+/g, ' '), phone = String(fd.get('phone')).trim(), par = String(fd.get('parent_phone') || '').trim();
    const birth = String(fd.get('birth_date') || ''), note = String(fd.get('note') || '').trim();
    if (name.length < 3) return err('Введите ФИО (минимум 3 символа)');
    if (!validPhone(phone)) return err('Введите корректный телефон ученика');
    if (par && !validPhone(par)) return err('Введите корректный телефон родителя');
    if (birth && birth > todayStr()) return err('Дата рождения не может быть в будущем');
    const body = { full_name: name, phone, parent_phone: par, birth_date: birth, note };
    if (ds.id) {
      body.status = String(fd.get('status'));
      await api('PUT', '/api/students/' + enc(ds.id), body);
      toast('Изменения сохранены');
    } else {
      const gid = String(fd.get('group_id') || ''); if (gid) body.group_id = gid;
      await api('POST', '/api/students', body);
      toast('Ученик добавлен');
    }
    closeModal(); await commit();
  },
  async group(f, fd, ds) {
    const name = String(fd.get('name')).trim(), days = fd.getAll('days').map(Number).filter(n => n >= 0 && n <= 6);
    const ts = String(fd.get('time_start')), te = String(fd.get('time_end')), price = Number(fd.get('price')), start = String(fd.get('start_date'));
    if (name.length < 2) return err('Введите название группы');
    if (!days.length) return err('Выберите хотя бы один день занятий');
    if (!ts || !te || te <= ts) return err('Время окончания должно быть позже начала');
    if (!Number.isFinite(price) || price < 0) return err('Укажите корректную стоимость');
    if (!start) return err('Укажите дату старта');
    const body = { name, course: String(fd.get('course') || '').trim(), teacher: String(fd.get('teacher') || '').trim(), strict_deadline: fd.get('strict_deadline') === 'on', branch: String(fd.get('branch') || '').trim(), days, time_start: ts, time_end: te, price: Math.round(price), start_date: start };
    if (ds.id) { body.status = String(fd.get('status')); await api('PUT', '/api/groups/' + enc(ds.id), body); toast('Группа сохранена'); }
    else { await api('POST', '/api/groups', body); toast('Группа создана'); }
    closeModal(); await commit();
  },
  async payment(f, fd, ds) {
    const sid = String(fd.get('student_id')), gid = String(fd.get('group_id')), amount = Math.round(Number(fd.get('amount')));
    const date = String(fd.get('paid_at')), method = String(fd.get('method')), period = String(fd.get('period_month')), comment = String(fd.get('comment') || '').trim();
    if (!S(sid)) return err('Выберите ученика');
    if (!G(gid)) return err('Выберите группу (у ученика должна быть группа)');
    if (!Number.isFinite(amount) || amount <= 0) return err('Сумма должна быть больше нуля');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return err('Укажите дату оплаты');
    if (date > todayStr()) return err('Дата оплаты не может быть в будущем');
    if (!METHODS[method]) return err('Выберите способ оплаты');
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(period)) return err('Укажите период оплаты (месяц)');
    const body = { student_id: sid, group_id: gid, amount, paid_at: date, method, period_month: period, comment };
    if (ds.id) { await api('PUT', '/api/payments/' + enc(ds.id), body); toast('Оплата обновлена'); }
    else { await api('POST', '/api/payments', body); toast('Оплата принята: ' + money(amount)); }
    closeModal(); await commit();
  },
  async transfer(f, fd, ds) {
    const target = String(fd.get('target')); if (!G(target)) return err('Выберите группу');
    await api('POST', '/api/enrollments/transfer', { student_id: ds.sid, from_group_id: ds.gid, to_group_id: target });
    closeModal(); toast('Ученик переведён'); await commit();
  },
  async password(f, fd) {
    const old = String(fd.get('old')), a = String(fd.get('pw1')), b = String(fd.get('pw2'));
    if (a.length < 6) return err('Новый пароль слишком короткий');
    if (a !== b) return err('Пароли не совпадают');
    await api('POST', '/api/auth/password', { old_password: old, new_password: a });
    f.reset(); toast('Пароль изменён');
  },
};

/* =====================================================================
   Действия (клики)
   ===================================================================== */
const setStudentStatus = (id, status) => api('PATCH', '/api/students/' + enc(id) + '/status', { status });
const setGroupStatus = (id, status) => api('PATCH', '/api/groups/' + enc(id) + '/status', { status });
const leaveGroup = (sid, gid) => api('POST', '/api/enrollments/leave', { student_id: sid, group_id: gid });
const joinGroup = (sid, gid) => api('POST', '/api/enrollments', { student_id: sid, group_id: gid });

const actions = {
  'shop-tab': el => { shopTab = el.dataset.tab; const r = $('#shop-root'); if (r && shopData) r.innerHTML = shopBody(); },
  'product-new': () => productForm(null),
  'product-edit': el => { const p = shopData && shopData.products.find(x => x.id === el.dataset.id); if (p) productForm(p); },
  'product-del': async el => {
    const p = shopData && shopData.products.find(x => x.id === el.dataset.id); if (!p) return;
    if (!(await confirmDialog(`Удалить товар «${p.title}»? В уже оформленных заказах он останется.`, { ok: 'Удалить' }))) return;
    await api('DELETE', '/api/game/products/' + enc(p.id)); toast('Товар удалён'); await loadShop();
  },
  'order-done': async el => { await api('PATCH', '/api/game/orders/' + enc(el.dataset.id), { status: 'done' }); toast('Заказ отмечен выданным'); await loadShop(); },
  'order-cancel': async el => {
    const o = shopData && shopData.orders.find(x => x.id === el.dataset.id); if (!o) return;
    if (!(await confirmDialog(`Отменить заказ ${o.full_name}? Коины (${o.total}) вернутся ученику, товар вернётся на склад.`, { ok: 'Отменить заказ' }))) return;
    await api('PATCH', '/api/game/orders/' + enc(o.id), { status: 'cancelled' }); toast('Заказ отменён, коины возвращены'); await loadShop();
  },
  'nav-toggle': () => { const l = $('.layout'); if (l) l.classList.toggle('nav-open'); },
  'nav-close': () => { const l = $('.layout'); if (l) l.classList.remove('nav-open'); },
  go: el => { location.hash = el.dataset.href; },
  logout: async () => {
    if (att.dirty && !(await confirmDialog('Есть несохранённые отметки переклички. Выйти без сохранения?', { ok: 'Выйти' }))) return;
    try { await api('POST', '/api/auth/logout'); } catch (e) { /* сессия уже недействительна */ }
    sessionOn = false; att.dirty = false; location.hash = ''; render();
  },
  'modal-close': () => closeModal(),
  'modal-backdrop': (el, e) => { if (e.target === el) closeModal(); },

  'student-add': () => openStudentForm(),
  'student-edit': el => openStudentForm(el.dataset.id),
  'student-archive': async el => {
    const s = S(el.dataset.id); if (!s) return;
    if (!(await confirmDialog(`Ученик «${s.full_name}» будет перенесён в архив и убран из всех групп. История оплат и посещаемости сохранится.`, { title: 'Архивировать ученика?', ok: 'В архив' }))) return;
    await setStudentStatus(s.id, 'archived'); toast('Ученик перенесён в архив'); await commit();
  },
  'student-restore': async el => { const s = S(el.dataset.id); if (!s) return; await setStudentStatus(s.id, 'active'); toast('Ученик возвращён из архива'); await commit(); },
  'student-enroll': async el => {
    const sel = $('#enrollSel'); if (!sel || !sel.value) return err('Выберите группу');
    await joinGroup(el.dataset.sid, sel.value); toast('Добавлен в группу'); await commit();
  },
  'student-unenroll': async el => {
    const s = S(el.dataset.sid), g = G(el.dataset.gid);
    if (!(await confirmDialog(`Убрать «${s ? s.full_name : ''}» из группы «${g ? g.name : ''}»?`, { title: 'Убрать из группы?', ok: 'Убрать' }))) return;
    await leaveGroup(el.dataset.sid, el.dataset.gid); toast('Ученик убран из группы'); await commit();
  },

  'group-add': () => openGroupForm(),
  'group-edit': el => openGroupForm(el.dataset.id),
  'group-close': async el => {
    const g = G(el.dataset.id); if (!g) return;
    if (!(await confirmDialog(`Группа «${g.name}» будет закрыта, все ученики будут убраны из состава. История сохранится.`, { title: 'Закрыть группу?', ok: 'Закрыть' }))) return;
    await setGroupStatus(g.id, 'closed'); toast('Группа закрыта'); await commit();
  },
  'group-open': async el => { const g = G(el.dataset.id); if (!g) return; await setGroupStatus(g.id, 'active'); toast('Группа снова активна'); await commit(); },
  'member-add': async el => {
    const sel = $('#memberSel'); if (!sel || !sel.value) return err('Выберите ученика');
    await joinGroup(sel.value, el.dataset.gid); toast('Ученик добавлен в группу'); await commit();
  },
  'member-remove': async el => {
    const s = S(el.dataset.sid), g = G(el.dataset.gid);
    if (!(await confirmDialog(`Убрать «${s ? s.full_name : ''}» из группы «${g ? g.name : ''}»?`, { title: 'Убрать из группы?', ok: 'Убрать' }))) return;
    await leaveGroup(el.dataset.sid, el.dataset.gid); toast('Ученик убран из группы'); await commit();
  },
  'member-transfer': el => openTransfer(el.dataset.sid, el.dataset.gid),

  'app-tab': el => { ui.filters.applications.tab = el.dataset.tab; render(); },
  'app-copy': async () => { const u = applyUrl(); if (await copyText(u)) toast('Ссылка скопирована'); else err('Не удалось скопировать. Скопируйте вручную: ' + u); },
  'app-contacted': async el => { await api('PATCH', '/api/applications/' + enc(el.dataset.id), { status: 'contacted' }); toast('Отмечено: связались'); await commit(); },
  'app-reopen': async el => { await api('PATCH', '/api/applications/' + enc(el.dataset.id), { status: 'new' }); toast('Заявка возвращена в новые'); await commit(); },
  'app-reject': async el => {
    const a = A(el.dataset.id); if (!a) return;
    if (!(await confirmDialog(`Отклонить заявку от «${a.full_name}»? Её можно будет вернуть в новые.`, { title: 'Отклонить заявку?', ok: 'Отклонить' }))) return;
    await api('PATCH', '/api/applications/' + enc(a.id), { status: 'rejected' }); toast('Заявка отклонена'); await commit();
  },
  'app-enroll': el => openEnrollForm(el.dataset.id),
  'lms-copy': async () => { if (await copyText(lmsUrl())) toast('Адрес кабинета скопирован'); else err('Не удалось скопировать'); },
  'teacher-new': () => teacherForm(null),
  'teacher-edit': el => teacherForm(TCH(el.dataset.id)),
  'teacher-pass': el => { const t = TCH(el.dataset.id); if (t) passForm('teacher', t.id, t.full_name, t.login); },
  'teacher-groups': el => tgroupsForm(el.dataset.id),
  'teacher-del': async el => {
    const t = TCH(el.dataset.id); if (!t) return;
    if (!(await confirmDialog(`Удалить преподавателя «${t.full_name}»? Его уроки и задания в группах сохранятся, но доступ закроется.`, { title: 'Удалить преподавателя?', ok: 'Удалить' }))) return;
    await api('DELETE', '/api/teachers/' + enc(t.id)); toast('Преподаватель удалён'); await commit();
  },
  'acc-edit': el => accForm(el.dataset.id),
  'acc-del': async el => {
    const st = S(el.dataset.id); if (!st) return;
    if (!(await confirmDialog(`Закрыть доступ в кабинет для «${st.full_name}»? Оценки и сданные работы сохранятся.`, { title: 'Закрыть доступ?', ok: 'Закрыть' }))) return;
    await api('DELETE', '/api/students/' + enc(st.id) + '/account'); toast('Доступ закрыт'); await commit();
  },
  'acc-bulk': async () => {
    const gid = ui.filters.access.group, g = G(gid); if (!g) return err('Выберите группу в фильтре справа от поиска');
    const r = await api('POST', '/api/groups/' + enc(gid) + '/accounts', {});
    await commit(); bulkResult(r.created, g.name);
  },
  'bulk-copy': async () => { const t = $('#bulk-text'); if (t && await copyText(t.value)) toast('Скопировано: ФИО, логин, пароль'); else err('Не удалось скопировать'); },
  'app-note': el => openAppNote(el.dataset.id),
  'app-del': async el => {
    const a = A(el.dataset.id); if (!a) return;
    if (!(await confirmDialog(`Заявка от «${a.full_name}» будет удалена без возможности восстановления.` + (a.status === 'enrolled' ? ' Ученик в базе останется.' : ''), { title: 'Удалить заявку?', ok: 'Удалить' }))) return;
    await api('DELETE', '/api/applications/' + enc(a.id)); toast('Заявка удалена'); await commit();
  },

  'att-go': async el => {
    if (att.dirty && !(await confirmDialog('Есть несохранённые отметки. Открыть другую группу без сохранения?', { ok: 'Открыть' }))) return;
    att.group = el.dataset.gid; att.date = todayStr(); att.dirty = false; attInit();
    if (parseRoute().page === 'attendance') render(); else location.hash = '#/attendance';
  },
  'att-set': el => {
    const d = att.draft[el.dataset.sid]; if (!d) return; const st = el.dataset.st;
    if (d.status === st) { d.status = ''; d.reason = ''; }
    else { d.status = st; if (st === 'absent') { if (!d.reason) d.reason = 'no_reason'; } else d.reason = ''; if (st === 'present') d.comment = ''; }
    att.dirty = true; refreshAtt();
  },
  'att-all': () => { Object.values(att.draft).forEach(d => { d.status = 'present'; d.reason = ''; d.comment = ''; }); att.dirty = true; refreshAtt(); toast('Все отмечены как присутствующие'); },
  'att-reset': () => { attInit(); refreshAtt(); },
  'att-save': async () => {
    const ids = Object.keys(att.draft);
    for (const sid of ids) { const d = att.draft[sid]; if (d.status === 'absent' && d.reason === 'other' && !d.comment.trim()) { const s = S(sid); return err(`Укажите комментарий для «${s ? s.full_name : ''}» (причина «Другое»)`); } }
    const records = ids.map(sid => { const d = att.draft[sid]; return { student_id: sid, status: d.status, reason: d.reason, comment: d.comment.trim() }; });
    const saved = records.filter(r => r.status).length, none = records.length - saved;
    await api('PUT', '/api/attendance', { group_id: att.group, date: att.date, records });
    att.dirty = false; await reload();
    toast(none ? `Сохранено: ${saved}. Не отмечено: ${none}` : `Перекличка сохранена (${saved})`); render();
  },
  'att-open-date': async el => {
    if (att.dirty && !(await confirmDialog('Есть несохранённые отметки. Перейти без сохранения?', { ok: 'Перейти' }))) return;
    att.date = el.dataset.date; att.dirty = false; attInit(); render(); window.scrollTo(0, 0);
  },

  'pay-add': el => openPaymentForm({ student: el.dataset.student, group: el.dataset.group }),
  'pay-edit': el => openPaymentForm({ id: el.dataset.id }),
  'pay-del': async el => {
    const p = db.payments.find(x => x.id === el.dataset.id); if (!p) return;
    const s = S(p.student_id);
    if (!(await confirmDialog(`Оплата ${money(p.amount)} от ${fmtDate(p.paid_at)} (${s ? s.full_name : '—'}) будет удалена без возможности восстановления.`, { title: 'Удалить оплату?', ok: 'Удалить' }))) return;
    await api('DELETE', '/api/payments/' + enc(p.id)); toast('Оплата удалена'); await commit();
  },
  'pay-tab': el => { ui.filters.payments.tab = el.dataset.tab; render(); },
  'pay-debtors': () => { ui.filters.payments.tab = 'debt'; if (parseRoute().page === 'payments') render(); else location.hash = '#/payments'; },

  'rep-tab': el => { ui.filters.reports.tab = el.dataset.tab; render(); },
  'rep-export': () => {
    const f = ui.filters.reports, per = `${f.from || 'all'}_${f.to || 'all'}`;
    if (f.from && f.to && f.from > f.to) return err('Неверный период');
    if (f.tab === 'att') {
      const { rows } = reportAttData(); if (!rows.length) return err('Нет данных для экспорта');
      downloadCSV(`attendance_${per}.csv`, [['Ученик', 'Группа', 'Пришёл', 'Опоздал', 'Не пришёл', 'Всего', 'Посещаемость %']].concat(rows.map(r => [r.s.full_name, r.g.name, r.st.present, r.st.late, r.st.absent, r.st.total, r.st.pct])));
    } else {
      const pays = reportPayData(); if (!pays.length) return err('Нет данных для экспорта');
      downloadCSV(`payments_${per}.csv`, [['Дата', 'Ученик', 'Группа', 'Период', 'Способ', 'Сумма (сум)', 'Комментарий']].concat(pays.map(p => { const s = S(p.student_id), g = G(p.group_id); return [fmtDate(p.paid_at), s ? s.full_name : '', g ? g.name : '', monthLabel(p.period_month), METHODS[p.method] || '', p.amount, p.comment || '']; })));
    }
    toast('Файл CSV скачан');
  },

  'data-export': () => { download(`edupanel-export-${todayStr()}.json`, JSON.stringify(db, null, 2), 'application/json'); toast('Выгрузка скачана'); },
};

/* CSV / скачивание */
function csvCell(c) {
  c = String(c ?? '');
  if (/^[=@]/.test(c) || /^[+\-][^\d\s]/.test(c)) c = "'" + c;
  return /[";\n\r]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c;
}
function downloadCSV(name, rows) { download(name, '\ufeff' + rows.map(r => r.map(csvCell).join(';')).join('\r\n'), 'text/csv;charset=utf-8'); }
function download(name, content, type) {
  const blob = new Blob([content], { type }), url = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = url; a.download = name; document.body.appendChild(a); a.click();
  setTimeout(() => { a.remove(); URL.revokeObjectURL(url); }, 100);
}

/* =====================================================================
   Делегирование событий
   ===================================================================== */
document.addEventListener('click', e => {
  const el = e.target.closest('[data-action]'); if (!el) return;
  const a = actions[el.dataset.action]; if (!a) return;
  const fail = ex => { if (!ex.expected) console.error(ex); toast(ex.message || 'Ошибка', 'error'); };
  try { const r = a(el, e); if (r && typeof r.catch === 'function') r.catch(fail); } catch (ex) { fail(ex); }
});
document.addEventListener('submit', e => {
  const f = e.target.closest('form[data-form]'); if (!f) return;
  e.preventDefault();
  const h = forms[f.dataset.form]; if (!h) return;
  if (f.dataset.busy) return;            // защита от двойной отправки
  f.dataset.busy = '1';
  const btns = [...f.querySelectorAll('button[type=submit]')]; btns.forEach(b => { b.disabled = true; });
  const done = () => { delete f.dataset.busy; btns.forEach(b => { b.disabled = false; }); };
  const fail = ex => { if (!ex.expected) console.error(ex); toast(ex.message || 'Ошибка', 'error'); };
  try { Promise.resolve(h(f, new FormData(f), f.dataset)).catch(fail).finally(done); } catch (ex) { fail(ex); done(); }
});
async function attFilter(key, value) {
  if (att.dirty && !(await confirmDialog('Есть несохранённые отметки. Перейти без сохранения?', { ok: 'Перейти' }))) { render(); return; }
  if (key === 'date') { if (!value) { render(); return; } att.date = value > todayStr() ? todayStr() : value; } else att.group = value;
  att.dirty = false; attInit(); render();
}
function onFilter(el) {
  const [page, key] = el.dataset.filter.split('.');
  if (page === 'att') return attFilter(key, el.value);
  const f = ui.filters[page]; if (!f || !(key in f)) return;
  if (f[key] === el.value) return;   // blur после ввода шлёт «change»: лишняя перерисовка съедала клик по кнопке
  f[key] = el.value; if (regions[page]) regions[page]();
}
document.addEventListener('input', e => {
  const el = e.target;
  if (el.dataset && el.dataset.filter && !el.dataset.filter.startsWith('att.') && (el.tagName === 'INPUT')) onFilter(el);
  if (el.dataset && el.dataset.att === 'comment') { const d = att.draft[el.dataset.sid]; if (d) { d.comment = el.value; att.dirty = true; } }
});
document.addEventListener('change', e => {
  const el = e.target;
  if (el.dataset && el.dataset.filter) onFilter(el);
  if (el.dataset && el.dataset.att === 'reason') { const d = att.draft[el.dataset.sid]; if (d) { d.reason = el.value; att.dirty = true; } }
  if (el.dataset && el.dataset.pay && el.form) payRecalc(el.form, el.dataset.pay);
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && $('#modal-root').firstChild && !$('#confirm-root').firstChild) closeModal();
});
window.addEventListener('hashchange', () => { closeModal(); render(); window.scrollTo(0, 0); });
window.addEventListener('beforeunload', e => { if (att.dirty && sessionOn) { e.preventDefault(); e.returnValue = ''; } });

async function init() {
  try { await reload(); sessionOn = true; } catch (e) { sessionOn = false; }
  render();
}
init();
})();
