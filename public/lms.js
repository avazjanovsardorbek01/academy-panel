/* NextCode LMS: кабинет преподавателя и ученика. Весь пользовательский текст проходит через esc(), скриптов-вставок нет (CSP script-src 'self'). */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const app = $('#app');
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const enc = encodeURIComponent;

  /* ---------- иконки ---------- */
  const IC = {
    plus: '<path d="M12 5v14M5 12h14"/>', edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
    trash: '<path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/>', up: '<path d="m18 15-6-6-6 6"/>', down: '<path d="m6 9 6 6 6-6"/>',
    check: '<path d="M20 6 9 17l-5-5"/>', logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', cal: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
    users: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/>',
    link: '<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>',
    back: '<path d="M19 12H5M12 19l-7-7 7-7"/>', file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M16 13H8M16 17H8"/>',
    book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z"/><path d="M4 19.5V22h16"/>', help: '<circle cx="12" cy="12" r="10"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01"/>',
    chart: '<path d="M18 20V10M12 20V4M6 20v-6"/>', key: '<circle cx="7.5" cy="15.5" r="4.5"/><path d="m21 2-9.6 9.6M15.5 7.5l3 3"/>', eye: '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>', play: '<polygon points="6 3 20 12 6 21 6 3"/>',
  };
  const ico = (n, s = 18) => `<svg class="ico" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[n] || ''}</svg>`;

  /* ---------- утилиты ---------- */
  const DAYS = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'], DORDER = [1, 2, 3, 4, 5, 6, 0];
  const dparse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const fmtDate = iso => (iso ? iso.split('-').reverse().join('.') : '');
  const fmtDT = ts => (ts ? new Date(ts).toLocaleString((window.NC && NC.locale) || 'ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '');
  const daysText = g => DORDER.filter(d => (g.days || []).includes(d)).map(d => DAYS[d]).join(' · ');
  const plural = (n, a, b, c) => { const m = Math.abs(n) % 100, k = m % 10; return m > 10 && m < 20 ? c : k > 1 && k < 5 ? b : k === 1 ? a : c; };
  const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
  const initials = n => (String(n).trim().split(/\s+/).map(w => w[0]).slice(0, 2).join('') || '?').toUpperCase();
  const tone = (score, max) => { const p = max ? score / max : 0; return p >= 0.7 ? 'ok' : p >= 0.5 ? 'warn' : 'bad'; };

  // Текст урока: **жирный**, `код`, ```блок кода```, «- » списки, «## » заголовки, ссылки http(s). Всё экранируется до разметки.
  function inline(t) {
    return esc(t)
      .replace(/`([^`\n]+)`/g, '<code>$1</code>')
      .replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>')
      .replace(/(https?:\/\/[^\s<]+?)([.,;:!?)]*)(?=\s|<|$)/g, '<a href="$1" target="_blank" rel="noopener noreferrer">$1</a>$2');
  }
  function fmt(src) {
    return String(src || '').split('```').map((part, i) => {
      if (i % 2) return `<pre><code>${esc(part.replace(/^[\w+-]*\n/, '').replace(/\n$/, ''))}</code></pre>`;
      const out = []; let list = [], para = [];
      const flushP = () => { if (para.length) { out.push(`<p>${para.map(inline).join('<br>')}</p>`); para = []; } };
      const flushL = () => { if (list.length) { out.push(`<ul>${list.map(x => `<li>${inline(x)}</li>`).join('')}</ul>`); list = []; } };
      part.split('\n').forEach(line => {
        if (/^\s*-\s+/.test(line)) { flushP(); list.push(line.replace(/^\s*-\s+/, '')); }
        else if (/^##\s+/.test(line)) { flushP(); flushL(); out.push(`<h3>${inline(line.replace(/^##\s+/, ''))}</h3>`); }
        else if (!line.trim()) { flushP(); flushL(); }
        else { flushL(); para.push(line); }
      });
      flushP(); flushL();
      return out.join('');
    }).join('');
  }
  function ytId(u) {
    try {
      const x = new URL(u), h = x.hostname.replace(/^www\.|^m\./, '');
      let id = '';
      if (h === 'youtu.be') id = x.pathname.slice(1);
      else if (h === 'youtube.com') id = x.searchParams.get('v') || (x.pathname.match(/^\/(?:embed|shorts|live)\/([^/?]+)/) || [])[1] || '';
      return /^[\w-]{6,20}$/.test(id) ? id : '';
    } catch (e) { return ''; }
  }
  const videoBlock = u => {
    if (!u) return '';
    const id = ytId(u);
    return id ? `<div class="video"><iframe src="https://www.youtube-nocookie.com/embed/${id}" title="Видео к уроку" allowfullscreen loading="lazy" referrerpolicy="strict-origin-when-cross-origin"></iframe></div>`
      : `<div class="links"><a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${ico('play')} Смотреть видео</a></div>`;
  };

  /* ---------- уведомления и окна ---------- */
  function toast(msg, kind = 'success') {
    const root = $('#toast-root'), el = document.createElement('div');
    el.className = 'toast ' + kind; el.textContent = msg; root.appendChild(el);
    while (root.children.length > 3) root.firstChild.remove();
    setTimeout(() => el.remove(), kind === 'error' ? 5000 : 3000);
  }
  const modal = (title, body, { wide = false } = {}) => {
    $('#modal-root').innerHTML = `<div class="backdrop" data-action="backdrop"><div class="modal${wide ? ' wide' : ''}" role="dialog" aria-modal="true" aria-label="${esc(title)}"><h3>${esc(title)}</h3>${body}</div></div>`;
    document.body.classList.add('lock');
    const f = $('#modal-root input:not([type=hidden]):not([type=checkbox]), #modal-root textarea'); if (f) f.focus();
  };
  const closeModal = () => { $('#modal-root').innerHTML = ''; document.body.classList.remove('lock'); };
  const confirmBox = (title, text, okText = 'Удалить') => new Promise(res => {
    modal(title, `<p style="color:var(--muted)">${esc(text)}</p><div class="foot"><button class="btn" data-action="c-no">Отмена</button><button class="btn danger" data-action="c-yes">${esc(okText)}</button></div>`);
    const h = e => { const a = e.target.closest('[data-action]'); const v = a && a.dataset.action; if (v === 'c-yes' || v === 'c-no' || v === 'backdrop') { document.removeEventListener('click', h, true); e.stopPropagation(); closeModal(); res(v === 'c-yes'); } };
    document.addEventListener('click', h, true);
  });
  const formErr = (f, msg) => { let b = f.querySelector('.form-err'); if (!b) { b = document.createElement('div'); b.className = 'form-err'; f.prepend(b); } b.textContent = msg; };

  /* ---------- сеть ---------- */
  let me = null, shellRole = null;
  async function api(method, url, body) {
    let r;
    try { r = await fetch(url, { method, headers: body ? { 'Content-Type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined }); }
    catch (e) { throw Object.assign(new Error('Нет связи с сервером. Проверьте интернет'), { expected: true }); }
    let d = null; try { d = await r.json(); } catch (e) { /* пусто */ }
    if (r.status === 401 && me && !url.endsWith('/login')) { me = null; shellRole = null; closeModal(); render(); throw Object.assign(new Error((d && d.error) || 'Сессия истекла. Войдите снова'), { expected: true, silent: true }); }
    if (!r.ok) throw Object.assign(new Error((d && d.error) || 'Ошибка запроса'), { expected: true });
    return d;
  }
  const P = '/api/lms/';

  /* ---------- кабинет ученика живёт в student.js ---------- */
  let studentApi = null;
  const S = () => studentApi || (studentApi = window.NC_STUDENT({ $, api, esc, enc, toast, modal, closeModal, confirmBox, fmt, videoBlock, plural, pct, fmtDate, fmtDT, dparse, daysText, P, DAYS, render: () => render(), me: () => me }));

  /* ---------- каркас ---------- */
  function loginView() {
    return `<div class="login"><div class="login-art"><img src="/nextcode-logo.png" alt="NextCode">
      <h1>Учись, делай проекты, расти вместе с NextCode</h1>
      <p>Уроки, домашние задания и тесты в одном месте: преподаватель выкладывает материалы, ты сдаёшь работы и видишь свой прогресс.</p>
      <ul><li><span>1</span>Уроки и видео от преподавателя</li><li><span>2</span>Домашние задания с комментариями</li><li><span>3</span>Тесты и оценки в личном кабинете</li></ul></div>
      <div class="login-box"><form class="login-card" data-form="login" autocomplete="on"><img class="mlogo" src="/nextcode-logo.png" alt="NextCode">
        <h2>Вход</h2><p class="sub">Логин и пароль выдаёт администратор академии</p>
        <div class="field"><label for="lg">Логин</label><input class="input" id="lg" name="login" autocomplete="username" autocapitalize="none" required></div>
        <div class="field"><label for="pw">Пароль</label><input class="input" id="pw" name="password" type="password" autocomplete="current-password" required></div>
        <button class="btn primary" type="submit">Войти</button>
        <div class="lang-row">${NC.switcher()}</div>
        <p class="foot">Вы администратор? <a href="/">Войти в панель управления</a></p></form></div></div>`;
  }
  function shell() {
    const t = me.role === 'teacher';
    const nav = t ? [['#/', 'Мои группы']] : [['#/', 'Мои курсы'], ['#/grades', 'Оценки']];
    return `<header class="top"><div class="top-in"><a href="#/" aria-label="NextCode"><img class="logo" src="/nextcode-logo.png" alt="NextCode"></a>
      <nav id="nav">${nav.map(([h, l]) => `<a href="${h}" data-nav="${h}">${l}</a>`).join('')}</nav>
      <div class="who">${NC.switcher()}<div class="av">${esc(initials(me.name))}</div><div class="nm"><b>${esc(me.name)}</b><small>${t ? 'Преподаватель' : 'Ученик'}</small></div>
      <button class="icon-btn" data-action="pw" title="Сменить пароль" aria-label="Сменить пароль">${ico('key')}</button>
      <button class="icon-btn" data-action="logout" title="Выйти" aria-label="Выйти">${ico('logout')}</button></div></div></header>
      <main class="page" id="view"></main>`;
  }
  const route = () => location.hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
  let token = 0;
  async function render() {
    const my = ++token;
    if (!me) { shellRole = null; document.body.classList.remove('st', 'fsl'); app.innerHTML = loginView(); document.title = 'Вход — NextCode'; return; }
    const isS = me.role === 'student';
    document.body.classList.toggle('st', isS);
    if (shellRole !== me.role || !$('#view')) { app.innerHTML = isS ? S().shell(me) : shell(); shellRole = me.role; }
    const r = route();
    const top = isS ? S().navActive(r) : '#/';
    document.querySelectorAll('#nav a').forEach(a => a.classList.toggle('on', a.dataset.nav === top));
    const view = $('#view');
    view.innerHTML = '<div class="sk"></div><div class="sk" style="margin-top:14px"></div>';
    try {
      const html = await (isS ? S().view(r, me) : teacherView(r));
      if (my !== token) return;
      view.innerHTML = html;
      if (isS) S().runAfter();
      document.title = (($('h1', view) || {}).textContent || 'Кабинет') + ' — NextCode';
    } catch (e) {
      if (my !== token || !me) return;
      view.innerHTML = `<div class="empty"><b>Не удалось загрузить</b>${esc(e.message)}<br><br><button class="btn" data-action="reload">Повторить</button> <a class="btn ghost" href="#/">На главную</a></div>`;
    }
  }
  const empty = (t, s, extra = '') => `<div class="empty"><b>${esc(t)}</b>${esc(s)}${extra ? '<div style="margin-top:16px">' + extra + '</div>' : ''}</div>`;
  const crumbs = (...c) => `<div class="crumbs">${c.map(([h, l]) => (h ? `<a href="${h}">${esc(l)}</a>` : `<span>${esc(l)}</span>`)).join('<span>/</span>')}</div>`;
  const tabsHtml = (base, cur, items) => `<div class="tabs">${items.map(([k, l, n, hot]) => `<a href="${base}/${k}" class="${cur === k ? 'on' : ''}">${l}${n !== undefined ? `<span class="n${hot ? ' hot' : ''}">${n}</span>` : ''}</a>`).join('')}</div>`;

  /* =====================================================================
     ПРЕПОДАВАТЕЛЬ
     ===================================================================== */
  let tg = null; // данные открытой группы (для окон редактирования)
  let qz = null; // редактируемый тест

  async function teacherView(r) {
    if (!r.length) return teacherGroups();
    if (r[0] === 'g' && r[1]) {
      const tab = r[2] || 'lessons';
      if (tab === 'task' && r[3]) return teacherSubmissions(r[1], r[3]);
      if (tab === 'quiz' && r[3]) return teacherQuizEditor(r[1], r[3]);
      if (tab === 'results' && r[3]) return teacherQuizResults(r[1], r[3]);
      return teacherGroup(r[1], tab);
    }
    location.hash = '#/'; return '';
  }

  async function teacherGroups() {
    const d = await api('GET', P + 'teacher/groups');
    const cards = d.groups.map(g => `<a class="card course" href="#/g/${esc(g.id)}/lessons">
      <div style="display:flex;gap:8px;align-items:center"><span class="badge info">${esc(g.course || 'Курс')}</span>${g.status === 'closed' ? '<span class="badge">Закрыта</span>' : ''}${g.to_check ? `<span class="badge warn">Проверить: ${g.to_check}</span>` : ''}</div>
      <h3>${esc(g.name)}</h3>
      <div class="meta"><span>${ico('cal', 15)}${esc(daysText(g))}</span><span>${ico('clock', 15)}${esc(g.time_start)}–${esc(g.time_end)}</span><span>${ico('users', 15)}${g.students} ${plural(g.students, 'ученик', 'ученика', 'учеников')}</span><span>${ico('book', 15)}${g.lessons} ${plural(g.lessons, 'урок', 'урока', 'уроков')}</span></div></a>`).join('');
    return `<div class="head"><div class="grow"><h1>Мои группы</h1><p class="sub">Выберите группу, чтобы добавить уроки, задания и тесты</p></div></div>
      ${cards ? `<div class="grid">${cards}</div>` : empty('Групп пока нет', 'Администратор назначит вас преподавателем группы. После этого она появится здесь.')}`;
  }

  async function teacherGroup(gid, tab) {
    const d = await api('GET', P + 'teacher/groups/' + enc(gid));
    tg = d;
    const g = d.group, pub = d.lessons.filter(l => l.published).length, toCheck = d.assignments.reduce((s, a) => s + a.to_check, 0);
    const tabs = [['lessons', 'Уроки', d.lessons.length], ['tasks', 'Задания', d.assignments.length], ['quizzes', 'Тесты', d.quizzes.length], ['journal', 'Журнал']];
    if (toCheck) tabs[1][3] = false;
    const head = `${crumbs(['#/', 'Мои группы'], [null, g.name])}
      <div class="head"><div class="grow"><h1>${esc(g.name)}</h1><p class="sub">${esc(g.course)} · ${esc(daysText(g))} ${esc(g.time_start)}–${esc(g.time_end)}</p></div></div>
      <div class="stat"><div class="card"><b>${d.students.length}</b><small>${plural(d.students.length, 'ученик', 'ученика', 'учеников')}</small></div>
        <div class="card"><b>${pub}<span style="color:var(--dim);font-size:16px"> / ${d.lessons.length}</span></b><small>уроков опубликовано</small></div>
        <div class="card"><b style="${toCheck ? 'color:var(--warn)' : ''}">${toCheck}</b><small>работ ждут проверки</small></div></div>`;
    const base = '#/g/' + esc(gid);
    const t = tabsHtml(base, tab, tabs.map(([k, l, n]) => [k, l, n, k === 'tasks' && toCheck]));
    let body = '';
    if (tab === 'lessons') {
      body = `<div style="display:flex;justify-content:flex-end;margin-bottom:14px"><button class="btn primary" data-action="lesson-new">${ico('plus')} Новый урок</button></div>`
        + (d.lessons.length ? `<div class="card list">${d.lessons.map((l, i) => `<div class="item ${l.published ? '' : 'draft'}"><div class="num">${i + 1}</div>
          <div class="body"><div class="t">${esc(l.title)} ${l.published ? '<span class="badge ok">Опубликован</span>' : '<span class="badge">Черновик</span>'}</div>
          <div class="s">${l.video_url ? 'Видео · ' : ''}${l.links.length ? l.links.length + ' ' + plural(l.links.length, 'ссылка', 'ссылки', 'ссылок') + ' · ' : ''}${(l.body || '').length ? 'текст ' + (l.body.length > 1000 ? Math.round(l.body.length / 1000) + ' тыс.' : l.body.length) + ' симв.' : 'без текста'}</div></div>
          <div class="acts"><button class="icon-btn" data-action="lesson-move" data-id="${esc(l.id)}" data-dir="-1" title="Выше" aria-label="Выше" ${i === 0 ? 'disabled' : ''}>${ico('up')}</button>
          <button class="icon-btn" data-action="lesson-move" data-id="${esc(l.id)}" data-dir="1" title="Ниже" aria-label="Ниже" ${i === d.lessons.length - 1 ? 'disabled' : ''}>${ico('down')}</button>
          <button class="btn sm ${l.published ? 'ghost' : 'ok'}" data-action="lesson-pub" data-id="${esc(l.id)}">${l.published ? 'Скрыть' : 'Опубликовать'}</button>
          <button class="icon-btn" data-action="lesson-edit" data-id="${esc(l.id)}" title="Изменить" aria-label="Изменить урок">${ico('edit')}</button>
          <button class="icon-btn danger" data-action="lesson-del" data-id="${esc(l.id)}" title="Удалить" aria-label="Удалить урок">${ico('trash')}</button></div></div>`).join('')}</div>`
          : `<div class="card">${empty('Уроков пока нет', 'Добавьте первый урок: текст, видео с YouTube и полезные ссылки. Ученики увидят его после публикации.')}</div>`);
    } else if (tab === 'tasks') {
      body = `<div style="display:flex;justify-content:flex-end;margin-bottom:14px"><button class="btn primary" data-action="task-new">${ico('plus')} Новое задание</button></div>`
        + (d.assignments.length ? `<div class="card list">${d.assignments.map(a => `<div class="item ${a.published ? '' : 'draft'}"><div class="num">${ico('file', 18)}</div>
          <a class="body" href="${base}/task/${esc(a.id)}" style="text-decoration:none;color:inherit"><div class="t">${esc(a.title)} ${a.published ? '' : '<span class="badge">Черновик</span>'}${a.to_check ? `<span class="badge warn">Проверить: ${a.to_check}</span>` : ''}</div>
          <div class="s">Сдали ${a.submitted} из ${d.students.length} · оценено ${a.graded} · максимум ${a.max_score}${a.due_date ? ' · срок ' + fmtDate(a.due_date) : ''}</div></a>
          <div class="acts"><a class="btn sm" href="${base}/task/${esc(a.id)}">Работы</a>
          <button class="icon-btn" data-action="task-edit" data-id="${esc(a.id)}" title="Изменить" aria-label="Изменить задание">${ico('edit')}</button>
          <button class="icon-btn danger" data-action="task-del" data-id="${esc(a.id)}" title="Удалить" aria-label="Удалить задание">${ico('trash')}</button></div></div>`).join('')}</div>`
          : `<div class="card">${empty('Заданий пока нет', 'Создайте домашнее задание: ученики сдадут ответ или ссылку на работу, а вы поставите оценку.')}</div>`);
    } else if (tab === 'quizzes') {
      body = `<div style="display:flex;justify-content:flex-end;margin-bottom:14px"><a class="btn primary" href="${base}/quiz/new">${ico('plus')} Новый тест</a></div>`
        + (d.quizzes.length ? `<div class="card list">${d.quizzes.map(q => `<div class="item ${q.published ? '' : 'draft'}"><div class="num">${ico('help', 18)}</div>
          <a class="body" href="${base}/results/${esc(q.id)}" style="text-decoration:none;color:inherit"><div class="t">${esc(q.title)} ${q.published ? '<span class="badge ok">Опубликован</span>' : '<span class="badge">Черновик</span>'}</div>
          <div class="s">${q.questions} ${plural(q.questions, 'вопрос', 'вопроса', 'вопросов')} · прошли ${q.takers} из ${d.students.length}</div></a>
          <div class="acts"><a class="btn sm" href="${base}/results/${esc(q.id)}">Результаты</a>
          <a class="icon-btn" href="${base}/quiz/${esc(q.id)}" title="Изменить" aria-label="Изменить тест">${ico('edit')}</a>
          <button class="icon-btn danger" data-action="quiz-del" data-id="${esc(q.id)}" title="Удалить" aria-label="Удалить тест">${ico('trash')}</button></div></div>`).join('')}</div>`
          : `<div class="card">${empty('Тестов пока нет', 'Тест с вариантами ответов проверяется автоматически, ученик сразу видит результат.')}</div>`);
    } else if (tab === 'journal') {
      body = await journalHtml(gid);
    } else { location.hash = base + '/lessons'; return ''; }
    return head + t + body;
  }

  async function journalHtml(gid) {
    const j = await api('GET', P + 'teacher/groups/' + enc(gid) + '/journal');
    if (!j.students.length) return `<div class="card">${empty('В группе нет учеников', 'Ученики появятся здесь после зачисления администратором.')}</div>`;
    const sub = (sid, aid) => j.submissions.find(x => x.student_id === sid && x.assignment_id === aid);
    const qb = (sid, qid) => j.quiz_best.find(x => x.student_id === sid && x.quiz_id === qid);
    const done = sid => (j.lessons_done.find(x => x.student_id === sid) || { n: 0 }).n;
    const att = sid => { const o = { present: 0, late: 0, absent: 0 }; j.attendance.filter(x => x.student_id === sid).forEach(x => { o[x.status] = x.n; }); return o; };
    const rows = j.students.map(s => {
      const a = att(s.id), tot = a.present + a.late + a.absent;
      const cells = j.assignments.map(as => {
        const x = sub(s.id, as.id);
        if (!x) return '<td class="c cell-no">—</td>';
        if (x.status === 'graded') return `<td class="c cell-${tone(x.score, as.max_score)}">${x.score}<span style="color:var(--dim);font-weight:500">/${as.max_score}</span></td>`;
        return `<td class="c cell-warn" title="${x.status === 'returned' ? 'Возвращено на доработку' : 'Ждёт проверки'}">${x.status === 'returned' ? '↩' : '●'}</td>`;
      }).join('');
      const qcells = j.quizzes.map(q => { const x = qb(s.id, q.id); return x ? `<td class="c cell-${tone(x.score, x.total)}">${x.score}<span style="color:var(--dim);font-weight:500">/${x.total}</span></td>` : '<td class="c cell-no">—</td>'; }).join('');
      return `<tr><td>${esc(s.full_name)}</td><td class="c">${pct(done(s.id), j.lessons_total)}%</td><td class="c" title="Был ${a.present}, опоздал ${a.late}, не был ${a.absent}">${tot ? pct(a.present + a.late, tot) + '%' : '—'}</td>${cells}${qcells}</tr>`;
    }).join('');
    return `<div class="card tbl-wrap"><table class="tbl"><thead><tr><th>Ученик</th><th class="c" title="Пройдено уроков">Уроки</th><th class="c" title="Посещаемость">Посещ.</th>
      ${j.assignments.map(a => `<th class="c" title="${esc(a.title)}">${esc(a.title)}</th>`).join('')}${j.quizzes.map(q => `<th class="c" title="Тест: ${esc(q.title)}">Тест: ${esc(q.title)}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table></div>
      <p class="hint" style="margin-top:12px">● — работа ждёт проверки, ↩ — возвращена на доработку. Уроки считаются от опубликованных (${j.lessons_total}).</p>`;
  }

  async function teacherSubmissions(gid, aid) {
    const d = await api('GET', P + 'teacher/assignments/' + enc(aid) + '/submissions');
    lastSubs = d;
    const a = d.assignment, base = '#/g/' + esc(gid);
    const row = r => {
      const st = r.status;
      const badge = !st ? '<span class="badge">Не сдал</span>' : st === 'graded' ? `<span class="badge ok">Оценено</span>` : st === 'returned' ? '<span class="badge warn">На доработке</span>' : '<span class="badge info">Ждёт проверки</span>';
      let inner = '';
      if (st) {
        const fl = Object.entries(r.files || {}).filter(([, t]) => t && t.trim());
        inner = `${fl.length ? `<div class="answer"><button class="btn sm" type="button" data-action="code-run" data-sid="${esc(r.id)}">${ico('play', 15)} Запустить код</button>${fl.map(([n, t]) => `<details style="margin-top:8px"><summary style="cursor:pointer;color:var(--muted)">${esc(n)}</summary><pre class="codeblock"><code>${esc(t)}</code></pre></details>`).join('')}</div>` : ''}
          ${r.text ? `<div class="answer">${esc(r.text)}</div>` : ''}${r.link ? `<div class="answer"><a href="${esc(r.link)}" target="_blank" rel="noopener noreferrer">${esc(r.link)}</a></div>` : ''}
          <form class="grade-form" data-form="grade" data-id="${esc(r.id)}"><div class="field" style="margin:0"><label>Оценка (0–${a.max_score})</label><input class="input" name="score" type="number" min="0" max="${a.max_score}" value="${st === 'graded' ? r.score : ''}" inputmode="numeric"></div>
          <div class="field" style="margin:0"><label>Комментарий ученику</label><textarea class="input" name="feedback" rows="2" maxlength="2000" style="min-height:44px">${esc(r.feedback || '')}</textarea></div>
          <div class="btns"><button class="btn primary sm" type="submit" data-status="graded">${ico('check', 16)} ${st === 'graded' ? 'Изменить оценку' : 'Поставить оценку'}</button><button class="btn sm" type="submit" data-status="returned">Вернуть на доработку</button></div></form>`;
      }
      return `<div class="sub"><div class="sub-top"><div class="nm">${esc(r.full_name)}</div>${badge}${r.submitted_at ? `<span class="hint" style="margin:0">сдано ${fmtDT(r.submitted_at)}</span>` : ''}${st === 'graded' ? `<span class="score">${r.score}<small>/${a.max_score}</small></span>` : ''}</div>${inner}</div>`;
    };
    const order = { submitted: 0, returned: 1, graded: 2 };
    const rows = d.rows.slice().sort((x, y) => (x.status ? order[x.status] : 3) - (y.status ? order[y.status] : 3) || x.full_name.localeCompare(y.full_name, 'ru'));
    return `${crumbs(['#/', 'Мои группы'], [base + '/tasks', (tg && tg.group && tg.group.id === gid ? tg.group.name : 'Группа')], [null, a.title])}
      <div class="head"><div class="grow"><h1>${esc(a.title)}</h1><p class="sub">Максимум ${a.max_score} ${plural(a.max_score, 'балл', 'балла', 'баллов')}${a.due_date ? ' · срок сдачи ' + fmtDate(a.due_date) : ''}${a.published ? '' : ' · черновик, ученикам не виден'}</p></div></div>
      ${a.description ? `<div class="card pad prose" style="margin-bottom:18px">${fmt(a.description)}</div>` : ''}
      <div class="card">${rows.length ? rows.map(row).join('') : empty('В группе нет учеников', '')}</div>`;
  }

  async function teacherQuizResults(gid, qid) {
    const d = await api('GET', P + 'teacher/quizzes/' + enc(qid) + '/results'), base = '#/g/' + esc(gid);
    return `${crumbs(['#/', 'Мои группы'], [base + '/quizzes', (tg && tg.group && tg.group.id === gid ? tg.group.name : 'Группа')], [null, d.quiz.title])}
      <div class="head"><div class="grow"><h1>${esc(d.quiz.title)}</h1><p class="sub">Лучший результат каждого ученика</p></div><a class="btn" href="${base}/quiz/${esc(qid)}">${ico('edit', 16)} Изменить тест</a></div>
      <div class="card tbl-wrap"><table class="tbl"><thead><tr><th>Ученик</th><th class="c">Лучший результат</th><th class="c">Попыток</th><th>Последняя попытка</th></tr></thead><tbody>
      ${d.rows.map(r => `<tr><td>${esc(r.full_name)}</td><td class="c ${r.attempts ? 'cell-' + tone(r.best, r.total) : 'cell-no'}">${r.attempts ? `${r.best}/${r.total} (${pct(r.best, r.total)}%)` : 'не проходил'}</td><td class="c">${r.attempts}</td><td>${r.last_at ? fmtDT(r.last_at) : '—'}</td></tr>`).join('')}</tbody></table></div>`;
  }

  /* --- редактор теста --- */
  const blankQ = () => ({ text: '', options: ['', ''], correct: 0 });
  async function teacherQuizEditor(gid, qid) {
    if (qid === 'new') qz = { id: null, gid, title: '', description: '', published: 0, questions: [blankQ()] };
    else {
      const d = await api('GET', P + 'teacher/quizzes/' + enc(qid));
      qz = { id: d.quiz.id, gid, title: d.quiz.title, description: d.quiz.description, published: d.quiz.published, questions: d.questions.map(q => ({ text: q.text, options: q.options.slice(), correct: q.correct })) };
    }
    if (!tg || tg.group.id !== gid) { try { tg = await api('GET', P + 'teacher/groups/' + enc(gid)); } catch (e) { /* хлебные крошки не критичны */ } }
    return quizEditorHtml();
  }
  function quizEditorHtml() {
    const base = '#/g/' + esc(qz.gid);
    return `${crumbs(['#/', 'Мои группы'], [base + '/quizzes', (tg && tg.group ? tg.group.name : 'Группа')], [null, qz.id ? 'Редактирование теста' : 'Новый тест'])}
      <div class="head"><div class="grow"><h1>${qz.id ? 'Редактирование теста' : 'Новый тест'}</h1><p class="sub">Один правильный ответ в каждом вопросе. Отметьте его кружком слева.</p></div>
      <button class="btn primary" data-action="qe-save">${ico('check', 16)} Сохранить тест</button></div>
      <div class="card pad" style="margin-bottom:16px"><div class="field"><label>Название теста</label><input class="input" data-qf="title" maxlength="150" value="${esc(qz.title)}" placeholder="Например: Основы Arduino"></div>
        <div class="field"><label>Описание (необязательно)</label><input class="input" data-qf="description" maxlength="1000" value="${esc(qz.description)}"></div>
        <label class="check"><input type="checkbox" data-qf="published" ${qz.published ? 'checked' : ''}> Опубликовать (ученики увидят тест)</label></div>
      ${qz.questions.map((q, i) => `<div class="card qe"><div class="qe-top"><b>Вопрос ${i + 1}</b><span style="flex:1"></span><button class="icon-btn danger" data-action="qe-del" data-i="${i}" title="Удалить вопрос" aria-label="Удалить вопрос" ${qz.questions.length < 2 ? 'disabled' : ''}>${ico('trash')}</button></div>
        <div class="field"><textarea class="input" data-qt="${i}" rows="2" maxlength="500" placeholder="Текст вопроса">${esc(q.text)}</textarea></div>
        ${q.options.map((o, k) => `<div class="qe-opt"><input type="radio" name="c${i}" data-qc="${i}" value="${k}" ${q.correct === k ? 'checked' : ''} title="Правильный ответ" aria-label="Правильный ответ"><input class="input" data-qo="${i}:${k}" maxlength="200" value="${esc(o)}" placeholder="Вариант ${k + 1}"><button class="icon-btn danger" data-action="qe-opt-del" data-i="${i}" data-k="${k}" title="Убрать вариант" aria-label="Убрать вариант" ${q.options.length < 3 ? 'disabled' : ''}>${ico('x', 16)}</button></div>`).join('')}
        ${q.options.length < 6 ? `<button class="btn sm ghost" data-action="qe-opt-add" data-i="${i}">${ico('plus', 15)} Вариант ответа</button>` : ''}</div>`).join('')}
      <div style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn" data-action="qe-add" ${qz.questions.length >= 50 ? 'disabled' : ''}>${ico('plus', 16)} Добавить вопрос</button><button class="btn primary" data-action="qe-save">${ico('check', 16)} Сохранить тест</button></div>`;
  }
  const repaintQuiz = () => { const y = window.scrollY; $('#view').innerHTML = quizEditorHtml(); window.scrollTo(0, y); };

  /* --- окна: урок, задание --- */
  const linksToText = ls => (ls || []).map(l => `${l.title ? l.title + ' | ' : ''}${l.url}`).join('\n');
  function textToLinks(t) {
    return String(t || '').split('\n').map(s => s.trim()).filter(Boolean).map(s => {
      const i = s.lastIndexOf('|');
      if (i > 0) return { title: s.slice(0, i).trim(), url: s.slice(i + 1).trim() };
      return { title: '', url: s };
    });
  }
  function lessonModal(l) {
    modal(l ? 'Изменить урок' : 'Новый урок', `<form data-form="lesson" data-id="${l ? esc(l.id) : ''}">
      <div class="field"><label>Название урока</label><input class="input" name="title" maxlength="150" required value="${l ? esc(l.title) : ''}" placeholder="Например: Знакомство с Arduino"></div>
      <div class="field"><label>Модуль (необязательно)</label><input class="input" name="module" maxlength="60" list="mods" value="${l ? esc(l.module || '') : ''}" placeholder="Например: Основы HTML"><datalist id="mods">${[...new Set((tg ? tg.lessons : []).map(x => x.module).filter(Boolean))].map(m => `<option value="${esc(m)}">`).join('')}</datalist><div class="hint">Уроки с одним названием модуля ученик увидит в одной вкладке</div></div>
      <div class="field"><label>Текст урока</label><textarea class="input" name="body" rows="9" maxlength="20000" placeholder="Объясните тему…">${l ? esc(l.body) : ''}</textarea><div class="hint">Оформление: ## заголовок, **жирный**, \`код\`, «- » для списка, \`\`\` для блока кода. Строка из трёх дефисов (---) делит урок на слайды.</div></div>
      <div class="field"><label>Видео (ссылка на YouTube или другое)</label><input class="input" name="video_url" maxlength="500" value="${l ? esc(l.video_url) : ''}" placeholder="https://youtu.be/…"></div>
      <div class="field"><label>Полезные ссылки (по одной в строке)</label><textarea class="input" name="links" rows="3" placeholder="Название | https://…">${l ? esc(linksToText(l.links)) : ''}</textarea><div class="hint">Формат: «Название | ссылка» или просто ссылка</div></div>
      <label class="check"><input type="checkbox" name="published" ${l && l.published ? 'checked' : ''}> Опубликовать сразу (ученики увидят урок)</label>
      <div class="foot"><button class="btn" type="button" data-action="close">Отмена</button><button class="btn primary" type="submit">Сохранить</button></div></form>`, { wide: true });
  }
  function taskModal(a) {
    const lessons = tg ? tg.lessons : [];
    modal(a ? 'Изменить задание' : 'Новое задание', `<form data-form="task" data-id="${a ? esc(a.id) : ''}">
      <div class="field"><label>Название</label><input class="input" name="title" maxlength="150" required value="${a ? esc(a.title) : ''}" placeholder="Например: Мигающий светодиод"></div>
      <div class="field"><label>Описание задания</label><textarea class="input" name="description" rows="6" maxlength="5000" placeholder="Что нужно сделать, как сдавать">${a ? esc(a.description) : ''}</textarea></div>
      <div class="field"><label>Тип задания</label><select class="input" name="kind"><option value="text" ${!a || a.kind !== 'code' ? 'selected' : ''}>Ответ текстом или ссылкой</option><option value="code" ${a && a.kind === 'code' ? 'selected' : ''}>Код в редакторе (HTML, CSS, JS)</option></select></div>
      <div class="code-only" ${a && a.kind === 'code' ? '' : 'hidden'}><div class="hint" style="margin:-6px 0 10px">Заготовка, с которой ученик начнёт. Ученик пишет код в редакторе с живым просмотром и отправляет его на проверку.</div>
        ${['index.html', 'style.css', 'script.js'].map(n => `<div class="field"><label>${n}</label><textarea class="input mono" name="starter:${n}" rows="${n === 'index.html' ? 7 : 3}" maxlength="40000" spellcheck="false">${a && a.starter ? esc(a.starter[n] || '') : ''}</textarea></div>`).join('')}</div>
      <div class="row2"><div class="field"><label>Срок сдачи${tg.group.strict_deadline ? ' *' : ''}</label><input class="input" name="due_date" type="date" ${tg.group.strict_deadline ? 'required' : ''} value="${a ? esc(a.due_date) : ''}">${tg.group.strict_deadline ? '<div class="hint">Строгий дедлайн: после этой даты ученики не смогут сдать работу. Чтобы дать больше времени, продлите срок.</div>' : ''}</div>
      <div class="field"><label>Максимальный балл</label><input class="input" name="max_score" type="number" min="1" max="1000" value="${a ? a.max_score : 100}" inputmode="numeric"></div></div>
      <div class="field"><label>К уроку (необязательно)</label><select class="input" name="lesson_id"><option value="">— не привязано —</option>${lessons.map(l => `<option value="${esc(l.id)}" ${a && a.lesson_id === l.id ? 'selected' : ''}>${esc(l.title)}</option>`).join('')}</select></div>
      <label class="check"><input type="checkbox" name="published" ${!a || a.published ? 'checked' : ''}> Опубликовать (ученики увидят задание)</label>
      <div class="foot"><button class="btn" type="button" data-action="close">Отмена</button><button class="btn primary" type="submit">Сохранить</button></div></form>`, { wide: true });
  }

  /* =====================================================================
     ДЕЙСТВИЯ
     ===================================================================== */
  const refresh = () => render();
  let lastSubs = null;
  const lessonById = id => (tg ? tg.lessons.find(l => l.id === id) : null);
  const taskById = id => (tg ? tg.assignments.find(a => a.id === id) : null);

  const actions = {
    logout: async () => { try { await api('POST', P + 'logout'); } catch (e) { /* уже вышли */ } me = null; shellRole = null; studentApi && studentApi.actions && closeModal(); location.hash = ''; render(); },
    lang: el => NC.setLang(el.dataset.lang),
    reload: refresh, close: closeModal, backdrop: (el, e) => { if (e.target.classList.contains('backdrop')) closeModal(); },
    pw: () => modal('Смена пароля', `<form data-form="password"><div class="field"><label>Текущий пароль</label><input class="input" type="password" name="old_password" autocomplete="current-password" required></div>
      <div class="field"><label>Новый пароль</label><input class="input" type="password" name="new_password" autocomplete="new-password" minlength="6" required><div class="hint">Минимум 6 символов</div></div>
      <div class="foot"><button class="btn" type="button" data-action="close">Отмена</button><button class="btn primary" type="submit">Сменить пароль</button></div></form>`),

    // преподаватель: уроки
    'lesson-new': () => lessonModal(null),
    'lesson-edit': el => { const l = lessonById(el.dataset.id); if (l) lessonModal(l); },
    'lesson-del': async el => { const l = lessonById(el.dataset.id); if (!l || !(await confirmBox('Удалить урок?', `«${l.title}» и отметки учеников о прохождении будут удалены.`))) return; await api('DELETE', P + 'teacher/lessons/' + enc(l.id)); toast('Урок удалён'); refresh(); },
    'lesson-move': async el => { await api('POST', P + 'teacher/lessons/' + enc(el.dataset.id) + '/move', { dir: Number(el.dataset.dir) }); refresh(); },
    'lesson-pub': async el => { const l = lessonById(el.dataset.id); if (!l) return; await api('PUT', P + 'teacher/lessons/' + enc(l.id), { title: l.title, body: l.body, video_url: l.video_url, links: l.links, published: !l.published }); toast(l.published ? 'Урок скрыт от учеников' : 'Урок опубликован'); refresh(); },
    // преподаватель: задания
    'task-new': () => taskModal(null),
    'task-edit': el => { const a = taskById(el.dataset.id); if (a) taskModal(a); },
    'task-del': async el => { const a = taskById(el.dataset.id); if (!a || !(await confirmBox('Удалить задание?', `«${a.title}»: вместе с ним удалятся все сданные работы и оценки.`))) return; await api('DELETE', P + 'teacher/assignments/' + enc(a.id)); toast('Задание удалено'); refresh(); },
    'code-run': el => {
      const r = lastSubs && lastSubs.rows.find(x => x.id === el.dataset.sid); if (!r) return;
      tFrameHtml = S().compose(r.files || {});
      modal('Результат работы: ' + r.full_name, '<iframe id="tpv" class="tpv" title="Результат" sandbox="allow-scripts allow-modals" src="/api/sandbox?' + Date.now() + '"></iframe><div class="foot"><button class="btn" data-action="close">Закрыть</button></div>', { wide: true });
    },
    // преподаватель: тесты
    'quiz-del': async el => { const q = tg && tg.quizzes.find(x => x.id === el.dataset.id); if (!q || !(await confirmBox('Удалить тест?', `«${q.title}» и все результаты учеников будут удалены.`))) return; await api('DELETE', P + 'teacher/quizzes/' + enc(q.id)); toast('Тест удалён'); refresh(); },
    'qe-add': () => { qz.questions.push(blankQ()); repaintQuiz(); setTimeout(() => { const t = document.querySelectorAll('[data-qt]'); if (t.length) t[t.length - 1].focus(); }, 0); },
    'qe-del': el => { qz.questions.splice(Number(el.dataset.i), 1); repaintQuiz(); },
    'qe-opt-add': el => { const q = qz.questions[Number(el.dataset.i)]; if (q.options.length < 6) q.options.push(''); repaintQuiz(); },
    'qe-opt-del': el => { const q = qz.questions[Number(el.dataset.i)], k = Number(el.dataset.k); q.options.splice(k, 1); if (q.correct === k) q.correct = 0; else if (q.correct > k) q.correct--; repaintQuiz(); },
    'qe-save': async el => {
      el.disabled = true;
      try {
        const body = { title: qz.title, description: qz.description, published: !!qz.published, questions: qz.questions };
        if (qz.id) await api('PUT', P + 'teacher/quizzes/' + enc(qz.id), body); else await api('POST', P + 'teacher/groups/' + enc(qz.gid) + '/quizzes', body);
        toast('Тест сохранён'); location.hash = '#/g/' + qz.gid + '/quizzes';
      } finally { el.disabled = false; }
    },
  };
  document.addEventListener('click', e => {
    const a = e.target.closest('[data-action]'); if (!a) return;
    const fn = actions[a.dataset.action] || (studentApi && studentApi.actions[a.dataset.action]); if (!fn) return;
    const fail = ex => { if (!ex.silent) toast(ex.message || 'Ошибка', 'error'); if (!ex.expected) console.error(ex); };
    try { const r = fn(a, e); if (r && r.catch) r.catch(fail); } catch (ex) { fail(ex); }
  });

  let tFrameHtml = '';
  window.addEventListener('message', e => { const f = $('#tpv'); if (f && e.source === f.contentWindow && e.data === 'sandbox-ready') f.contentWindow.postMessage(tFrameHtml, '*'); });
  // тип задания: показываем поля заготовки кода только для «Код в редакторе»
  document.addEventListener('change', e => { const t = e.target; if (t && t.name === 'kind' && t.closest('form[data-form=task]')) t.closest('form').querySelector('.code-only').hidden = t.value !== 'code'; });
  const forms = {
    login: async (f, d) => { me = await api('POST', P + 'login', { login: d.login.trim(), password: d.password }); location.hash = ''; shellRole = null; render(); },
    password: async (f, d) => { await api('POST', P + 'password', { old_password: d.old_password, new_password: d.new_password }); closeModal(); toast('Пароль изменён'); },
    lesson: async (f, d) => {
      const body = { title: d.title, module: d.module, body: d.body, video_url: d.video_url, links: textToLinks(d.links), published: !!f.published.checked };
      if (f.dataset.id) await api('PUT', P + 'teacher/lessons/' + enc(f.dataset.id), body); else await api('POST', P + 'teacher/groups/' + enc(tg.group.id) + '/lessons', body);
      closeModal(); toast('Урок сохранён'); refresh();
    },
    task: async (f, d) => {
      const body = { title: d.title, description: d.description, due_date: d.due_date, max_score: d.max_score, lesson_id: d.lesson_id || null, published: !!f.published.checked, kind: d.kind };
      if (d.kind === 'code') { body.starter = {}; ['index.html', 'style.css', 'script.js'].forEach(n => { if ((d['starter:' + n] || '').trim()) body.starter[n] = d['starter:' + n]; }); }
      if (f.dataset.id) await api('PUT', P + 'teacher/assignments/' + enc(f.dataset.id), body); else await api('POST', P + 'teacher/groups/' + enc(tg.group.id) + '/assignments', body);
      closeModal(); toast('Задание сохранено'); refresh();
    },
    grade: async (f, d, submitter) => {
      const status = submitter && submitter.dataset.status;
      if (status === 'graded' && d.score === '') throw Object.assign(new Error('Введите оценку'), { expected: true });
      await api('PATCH', P + 'teacher/submissions/' + enc(f.dataset.id), { status, score: status === 'graded' ? Number(d.score) : undefined, feedback: d.feedback });
      toast(status === 'graded' ? 'Оценка сохранена' : 'Работа возвращена на доработку'); refresh();
    },
  };
  document.addEventListener('submit', async e => {
    const f = e.target.closest('form[data-form]'); if (!f) return;
    e.preventDefault();
    const h = forms[f.dataset.form] || (studentApi && studentApi.forms[f.dataset.form]); if (!h || f.dataset.busy) return;
    f.dataset.busy = '1';
    const btns = [...f.querySelectorAll('button[type=submit]')]; btns.forEach(b => { b.disabled = true; });
    const data = Object.fromEntries(new FormData(f).entries());
    try { await h(f, data, e.submitter); }
    catch (ex) { if (!ex.silent) { if (f.dataset.form === 'login' || f.closest('.modal')) formErr(f, ex.message); else toast(ex.message, 'error'); } if (!ex.expected) console.error(ex); }
    finally { delete f.dataset.busy; btns.forEach(b => { b.disabled = false; }); }
  });

  // редактор теста: поля пишутся прямо в состояние, без перерисовки (фокус не теряется)
  const syncQuiz = e => {
    const t = e.target; if (!qz || !t.dataset) return;
    if (t.dataset.qf) qz[t.dataset.qf] = t.type === 'checkbox' ? (t.checked ? 1 : 0) : t.value;
    else if (t.dataset.qt !== undefined) qz.questions[Number(t.dataset.qt)].text = t.value;
    else if (t.dataset.qo !== undefined) { const [i, k] = t.dataset.qo.split(':').map(Number); qz.questions[i].options[k] = t.value; }
    else if (t.dataset.qc !== undefined) qz.questions[Number(t.dataset.qc)].correct = Number(t.value);
  };
  document.addEventListener('input', syncQuiz);
  document.addEventListener('change', syncQuiz);
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('#modal-root').firstChild) closeModal(); });
  window.addEventListener('nc-lang', () => { closeModal(); render(); });
  window.addEventListener('hashchange', () => { closeModal(); render(); window.scrollTo(0, 0); });
  // «Пройти ещё раз» ведёт на тот же адрес, где hashchange не сработает
  document.addEventListener('click', e => { const a = e.target.closest('a[data-retry]'); if (a) { e.preventDefault(); render(); window.scrollTo(0, 0); } });

  (async () => {
    try { me = await api('GET', P + 'me'); } catch (e) { me = null; }
    render();
  })();
})();
