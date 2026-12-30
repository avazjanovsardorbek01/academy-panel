/* NextCode LMS: кабинет ученика (светлая тема): курсы, плеер уроков, редактор кода, тесты с сердечками, рейтинг, CoinShop.
   Подключается из lms.js через window.NC_STUDENT(X). Весь пользовательский текст проходит через esc(). */
window.NC_STUDENT = function (X) {
  'use strict';
  const { $, api, esc, enc, toast, modal, closeModal, confirmBox, fmt, videoBlock, plural, pct, fmtDate, fmtDT, dparse, daysText, P, DAYS } = X;

  /* ---------- иконки ---------- */
  const svg = (body, s = 20, extra = '') => `<svg class="ico" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${body}</svg>`;
  const I = {
    bolt: (s = 20) => `<svg class="ico" width="${s}" height="${s}" viewBox="0 0 24 24" aria-hidden="true"><path d="M13.5 1.5 4 13.4h6.3L9 22.5l10.5-12.6h-6.6z" fill="#2347d9" stroke="#2347d9" stroke-width="1.2" stroke-linejoin="round"/></svg>`,
    coin: (s = 20) => `<svg class="ico" width="${s}" height="${s}" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10.2" fill="#f5a623"/><circle cx="12" cy="12" r="7.4" fill="#ffd25e" stroke="#e08a00" stroke-width="1.2"/><path d="M12 7.6v8.8M9.6 10.2c0-1 1-1.6 2.4-1.6s2.4.6 2.4 1.5c0 2.2-4.8 1-4.8 3.4 0 .9 1 1.5 2.4 1.5s2.4-.6 2.4-1.6" fill="none" stroke="#b86e00" stroke-width="1.3" stroke-linecap="round"/></svg>`,
    heart: (s = 24, cls = '') => `<svg class="${cls}" width="${s}" height="${s}" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-8.5-5.2-9.6-11A5.4 5.4 0 0 1 12 6.6 5.4 5.4 0 0 1 21.6 10C20.5 15.8 12 21 12 21z" fill="#ef2b3d"/></svg>`,
    cart: svg('<circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M2 3h3l2.7 12.4a2 2 0 0 0 2 1.6h7.7a2 2 0 0 0 2-1.5L21 8H6"/>', 22),
    hist: svg('<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5M12 7v5l3 2"/>', 22),
    user: svg('<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>', 22),
    back: svg('<path d="m15 18-6-6 6-6"/>', 20), next: svg('<path d="m9 18 6-6-6-6"/>', 22), prev: svg('<path d="m15 18-6-6 6-6"/>', 22),
    check: svg('<path d="M20 6 9 17l-5-5"/>', 18), book: svg('<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z"/><path d="M4 19.5V22h16"/>', 20),
    pencil: svg('<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>', 14), test: svg('<circle cx="12" cy="12" r="10"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01"/>', 14),
    play: svg('<polygon points="6 3 20 12 6 21 6 3"/>', 14), code: svg('<path d="m16 18 6-6-6-6M8 6l-6 6 6 6"/>', 20), refresh: svg('<path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/>', 18),
    desktop: svg('<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>', 20), tablet: svg('<rect x="5" y="2" width="14" height="20" rx="2"/><path d="M12 18h.01"/>', 20), phone: svg('<rect x="7" y="2" width="10" height="20" rx="2.5"/><path d="M12 18h.01"/>', 20),
    undo: svg('<path d="M3 7v6h6"/><path d="M21 17a9 9 0 0 0-15-6.7L3 13"/>', 18), globe: svg('<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>', 18),
    crown: '<svg width="34" height="26" viewBox="0 0 34 26" aria-hidden="true"><path d="M3 22 1 6l9 7 7-11 7 11 9-7-2 16z" fill="#ffc21a" stroke="#e59400" stroke-width="1.5" stroke-linejoin="round"/></svg>',
    trophy: svg('<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/>', 20),
    bag: svg('<path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><path d="M3 6h18M16 10a4 4 0 0 1-8 0"/>', 20),
    clock: svg('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', 16), cal: svg('<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>', 18), file: svg('<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M16 13H8M16 17H8"/>', 18),
    link: svg('<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>', 16),
  };

  /* ---------- талисман Нэкси (оригинальный персонаж NextCode) ---------- */
  let mid = 0;
  const mascot = (cls = 'mascot', mood = 'happy') => {
    const id = 'mg' + (++mid);
    const mouth = mood === 'sad' ? '<path d="M68 96q12-9 24 0" stroke="#5ff0ff" stroke-width="4" fill="none" stroke-linecap="round"/>'
      : mood === 'wow' ? '<ellipse cx="80" cy="92" rx="8" ry="9" fill="#5ff0ff"/>' : '<path d="M66 86q14 14 28 0" stroke="#5ff0ff" stroke-width="4.5" fill="none" stroke-linecap="round"/>';
    return `<svg class="${cls}" viewBox="0 0 160 170" role="img" aria-label="Нэкси"><defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5b97ff"/><stop offset="1" stop-color="#19c8ff"/></linearGradient></defs>
      <path d="M80 24v12" stroke="#fff" stroke-width="5" stroke-linecap="round"/><circle cx="80" cy="18" r="8" fill="#ffd34d" stroke="#fff" stroke-width="3"/>
      <rect x="20" y="68" width="14" height="30" rx="7" fill="#2f6bff"/><rect x="126" y="68" width="14" height="30" rx="7" fill="#2f6bff"/>
      <rect x="30" y="36" width="100" height="90" rx="30" fill="url(#${id})" stroke="#fff" stroke-width="4"/>
      <rect x="42" y="50" width="76" height="62" rx="20" fill="#0b1636"/>
      <circle cx="63" cy="73" r="8" fill="#5ff0ff"/><circle cx="97" cy="73" r="8" fill="#5ff0ff"/><circle cx="66" cy="70" r="2.8" fill="#fff"/><circle cx="100" cy="70" r="2.8" fill="#fff"/>${mouth}
      <rect x="52" y="124" width="56" height="30" rx="12" fill="#fff"/><text x="80" y="145" text-anchor="middle" font-family="ui-monospace,Menlo,Consolas,monospace" font-weight="800" font-size="17" fill="#2f6bff">&lt;/&gt;</text>
      <rect x="44" y="150" width="16" height="12" rx="6" fill="#2f6bff"/><rect x="100" y="150" width="16" height="12" rx="6" fill="#2f6bff"/></svg>`;
  };

  /* ---------- состояние ---------- */
  let stats = { points: 0, coins: 0, history: [] };
  let cur = null; // данные открытого курса
  let shop = null; // данные магазина (для корзины)
  let after = null; // что сделать после вставки страницы
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* без хранилища */ } },
    del(k) { try { localStorage.removeItem(k); } catch (e) { /* ok */ } },
  };
  let cart = new Map();
  try { JSON.parse(store.get('nc_cart') || '[]').forEach(([id, n]) => { if (typeof id === 'string' && n > 0) cart.set(id, Math.min(20, n | 0)); }); } catch (e) { cart = new Map(); }
  const saveCart = () => { store.set('nc_cart', JSON.stringify([...cart])); const n = [...cart.values()].reduce((a, b) => a + b, 0), el = $('#cart-n'); if (el) { el.textContent = n; el.hidden = !n; } };
  const initials = n => (String(n).trim().split(/\s+/).map(w => w[0]).slice(0, 2).join('') || '?').toUpperCase();
  const num = n => Number(n || 0).toLocaleString('ru-RU').replace(/ /g, ' ');
  const stPts = (n, c = '') => `<span class="pt ${c}">${c === 'c' ? I.coin(15) : I.bolt(15)}${n}</span>`;

  async function refreshStats() {
    try { stats = await api('GET', P + 'student/stats'); } catch (e) { return; }
    const a = $('#st-pts'), b = $('#st-coins'), c = $('#hero-pts'), d = $('#hero-coins');
    if (a) a.textContent = num(stats.points); if (b) b.textContent = num(stats.coins);
    if (c) c.textContent = num(stats.points); if (d) d.textContent = num(stats.coins);
    document.querySelectorAll('[data-live=pts]').forEach(x => { x.textContent = num(stats.points); });
    document.querySelectorAll('[data-live=coins]').forEach(x => { x.textContent = num(stats.coins); });
  }

  /* ---------- каркас ---------- */
  const NAV = [['#/', 'Курсы'], ['#/rating', 'Рейтинг'], ['#/shop', 'CoinShop'], ['#/grades', 'Оценки']];
  function shell(me) {
    const n = [...cart.values()].reduce((a, b) => a + b, 0);
    return `<header class="sh"><div class="sh-in"><a class="sh-logo" href="#/" aria-label="NextCode"><img src="/nextcode-logo.png" alt="NextCode"></a>
      <nav class="sh-nav" id="nav">${NAV.map(([h, l]) => `<a href="${h}" data-nav="${h}">${l}</a>`).join('')}</nav>
      <div class="sh-right"><div class="pill" title="Баллы">${I.bolt(20)}<b id="st-pts">${num(stats.points)}</b></div><div class="pill" title="Коины">${I.coin(20)}<b id="st-coins">${num(stats.coins)}</b></div>
      <button class="round" data-action="cart" title="Корзина" aria-label="Корзина">${I.cart}<i id="cart-n" ${n ? '' : 'hidden'}>${n}</i></button>
      <button class="round" data-action="history" title="История начислений" aria-label="История начислений">${I.hist}</button>
      <button class="round" data-action="menu" title="${esc(me.name)}" aria-label="Профиль">${I.user}</button></div></div></header>
      <main class="spage" id="view"></main>`;
  }
  const navActive = r => (r[0] === 'rating' ? '#/rating' : r[0] === 'shop' ? '#/shop' : r[0] === 'grades' ? '#/grades' : '#/');

  async function view(r, me) {
    after = null;
    document.body.classList.remove('fsl');
    if (!r.length) return home(me);
    if (r[0] === 'rating') return rating();
    if (r[0] === 'shop') return shopPage();
    if (r[0] === 'grades') return grades();
    if (r[0] === 'play') return playground();
    if (r[0] === 'c' && r[1]) {
      if (r[2] === 'lesson' && r[3]) return lesson(r[1], r[3]);
      if (r[2] === 'task' && r[3]) return task(r[1], r[3]);
      if (r[2] === 'quiz' && r[3]) return quiz(r[1], r[3]);
      return course(r[1], r[2] === 'm' ? Number(r[3]) : null);
    }
    location.hash = '#/'; return '';
  }
  const runAfter = () => { if (after) after(); refreshStats(); };
  const empty = (t, s, extra = '') => `<div class="empty"><b>${esc(t)}</b>${esc(s)}${extra ? '<div style="margin-top:16px">' + extra + '</div>' : ''}</div>`;
  const dueInfo = (due, today) => {
    if (!due) return null;
    const diff = Math.round((dparse(due) - dparse(today)) / 86400000);
    if (diff < 0) return ['bad', 'Просрочено · ' + fmtDate(due)];
    if (diff === 0) return ['warn', 'Сдать сегодня'];
    if (diff === 1) return ['warn', 'Сдать завтра'];
    return ['info', 'До ' + fmtDate(due)];
  };

  /* =====================================================================
     ГЛАВНАЯ
     ===================================================================== */
  async function home(me) {
    const [d, lb] = await Promise.all([api('GET', P + 'student/home'), api('GET', P + 'student/leaderboard?scope=all').catch(() => null), refreshStats()]);
    const first = me.name.trim().split(/\s+/)[0];
    const lessons = [];
    for (let k = 0; k < 7; k++) {
      const day = new Date(dparse(d.today).getTime() + k * 86400000), wd = day.getDay();
      d.groups.forEach(g => { if ((g.days || []).includes(wd)) lessons.push({ k, day, g }); });
    }
    lessons.sort((a, b) => a.k - b.k || a.g.time_start.localeCompare(b.g.time_start));
    const when = (k, day) => (k === 0 ? 'Сегодня' : k === 1 ? 'Завтра' : DAYS[day.getDay()] + ', ' + String(day.getDate()).padStart(2, '0') + '.' + String(day.getMonth() + 1).padStart(2, '0'));
    const todo = d.groups.flatMap(g => g.pending.map(p => ({ ...p, g })));
    todo.sort((a, b) => (a.due_date ? 0 : 1) - (b.due_date ? 0 : 1) || a.due_date.localeCompare(b.due_date));
    const cards = d.groups.map((g, i) => `<a class="cc" href="#/c/${esc(g.id)}"><div class="top c${i % 4}"><b>${esc(g.course || 'Курс')}</b>${I.book.replace('width="20" height="20"', 'width="34" height="34"')}</div>
      <div class="bd"><h3>${esc(g.course || g.name)}</h3><div class="meta"><span>${esc(g.name)}</span><span>${I.cal.replace('width="18" height="18"', 'width="14" height="14"')}${esc(daysText(g))} · ${esc(g.time_start)}</span></div>
      <div class="bar-row"><div class="bar"><i style="width:${pct(g.lessons_done, g.lessons_total)}%"></i></div><span><b style="color:var(--text)">${pct(g.lessons_done, g.lessons_total)}%</b></span></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap"><span class="st-pill">${g.lessons_done} из ${g.lessons_total} ${plural(g.lessons_total, 'урока', 'уроков', 'уроков')}</span>${g.pending.length ? `<span class="st-pill warn">Заданий: ${g.pending.length}</span>` : ''}</div></div></a>`).join('');
    after = () => { refreshStats(); };
    return `<section class="hero"><div class="tx"><h1>Привет, ${esc(first)}!</h1><p>Готов к новым урокам? Проходи уроки, сдавай задания и копи баллы — лучшие попадают в рейтинг.</p>
      <div class="chips"><div class="chip">${I.bolt(22)}<span id="hero-pts">${num(stats.points)}</span><small>баллов</small></div><div class="chip">${I.coin(22)}<span id="hero-coins">${num(stats.coins)}</span><small>коинов</small></div>
      ${lb && lb.me ? `<div class="chip">${I.trophy}<span>#${lb.me.rank}</span><small>в рейтинге</small></div>` : ''}</div></div>${mascot('mascot')}</section>
      ${d.groups.length ? `<h2 class="sec2">Мои курсы</h2><div class="cgrid">${cards}</div>
      <div class="two"><div><h2 class="sec2">${I.cal} Расписание на неделю</h2><div class="rows">${lessons.length ? lessons.map(x => `<div class="item"><div class="num" style="width:auto;padding:0 12px;font-size:13px;${x.k === 0 ? 'color:#fff;background:var(--grad)' : ''}">${when(x.k, x.day)}</div><div class="body"><div class="t">${esc(x.g.course || x.g.name)}</div><div class="s">${esc(x.g.time_start)}–${esc(x.g.time_end)} · ${esc(x.g.name)}</div></div></div>`).join('') : empty('На этой неделе занятий нет', '')}</div></div>
      <div><h2 class="sec2">${I.file} Нужно сдать</h2><div class="rows">${todo.length ? todo.slice(0, 8).map(p => { const di = dueInfo(p.due_date, d.today); return `<a class="item" href="#/c/${esc(p.g.id)}/task/${esc(p.id)}"><div class="body"><div class="t">${esc(p.title)}</div><div class="s">${esc(p.g.name)}${p.status === 'returned' ? ' · вернули на доработку' : ''}</div></div>${di ? `<span class="st-pill ${di[0]}">${esc(di[1])}</span>` : ''}</a>`; }).join('') : empty('Всё сдано', 'Новых заданий нет — отличная работа!')}</div></div></div>`
      : `<div class="card" style="margin-top:20px">${empty('Пока нет курсов', 'Когда администратор зачислит вас в группу, курс появится здесь.')}</div>`}
      <p style="margin-top:26px"><a class="big soft" style="display:inline-flex;width:auto;padding:12px 22px" href="#/play">${I.code} Свободный редактор кода</a></p>`;
  }

  /* =====================================================================
     КУРС: модули и лента уроков
     ===================================================================== */
  function buildModules(d) {
    const mods = [], map = new Map();
    d.lessons.forEach((l, i) => {
      const k = l.module || 'Уроки';
      if (!map.has(k)) { const m = { name: k, lessons: [], tasks: [], quizzes: [] }; map.set(k, m); mods.push(m); }
      map.get(k).lessons.push({ ...l, n: i + 1 });
    });
    const owner = new Map(); mods.forEach(m => m.lessons.forEach(l => owner.set(l.id, m)));
    const free = [];
    d.assignments.slice().reverse().forEach(a => { const m = a.lesson_id && owner.get(a.lesson_id); if (m) m.tasks.push(a); else free.push(a); });
    if (free.length) mods.push({ name: 'Задания', lessons: [], tasks: free, quizzes: [] });
    if (d.quizzes.length) mods.push({ name: 'Тесты', lessons: [], tasks: [], quizzes: d.quizzes.slice().reverse() });
    return mods;
  }
  const modDone = m => m.lessons.filter(l => l.done).length;
  const taskPill = a => {
    const s = a.sub_status;
    return !s ? '<span class="st-pill">Не сдано</span>' : s === 'graded' ? `<span class="st-pill ok">Оценка ${a.score}/${a.max_score}</span>` : s === 'returned' ? '<span class="st-pill warn">Доработать</span>' : '<span class="st-pill info">На проверке</span>';
  };

  async function course(gid, mi) {
    const d = await api('GET', P + 'student/groups/' + enc(gid));
    cur = d;
    const g = d.group, R = d.rules, mods = buildModules(d), base = '#/c/' + esc(gid);
    const done = d.lessons.filter(l => l.done).length;
    if (mi === null || !mods[mi]) {
      const k = mods.findIndex(m => m.lessons.some(l => !l.done));
      mi = k >= 0 ? k : 0;
    }
    const m = mods[mi];
    const cards = mods.map((x, i) => `<a class="mod ${i === mi ? 'on' : ''}" href="${base}/m/${i}"><b>${esc(x.name)}</b><small>${x.lessons.length ? x.lessons.length + ' ' + plural(x.lessons.length, 'урок', 'урока', 'уроков') : ''}${x.lessons.length && (x.tasks.length || x.quizzes.length) ? ' · ' : ''}${x.tasks.length ? x.tasks.length + ' ' + plural(x.tasks.length, 'задание', 'задания', 'заданий') : ''}${x.quizzes.length ? x.quizzes.length + ' ' + plural(x.quizzes.length, 'тест', 'теста', 'тестов') : ''}</small></a>`).join('');
    let tl = '';
    if (m) {
      const firstUndone = m.lessons.find(l => !l.done);
      m.lessons.forEach(l => {
        const mine = m.tasks.filter(a => a.lesson_id === l.id);
        const lp = R.lesson_points + mine.reduce((s, a) => s + a.max_score, 0), lc = R.lesson_coins + mine.reduce((s, a) => s + Math.floor(a.max_score / 10) * R.task_coins_per_10, 0);
        const ep = (l.done ? R.lesson_points : 0) + mine.reduce((s, a) => s + (a.sub_status === 'graded' ? a.score : 0), 0), ec = (l.done ? R.lesson_coins : 0) + mine.reduce((s, a) => s + (a.sub_status === 'graded' ? Math.floor(a.score / 10) * R.task_coins_per_10 : 0), 0);
        const isCur = firstUndone && firstUndone.id === l.id;
        tl += `<${isCur ? 'div' : 'a href="' + base + '/lesson/' + esc(l.id) + '"'} class="ti ${l.done ? 'done' : ''} ${isCur ? 'cur' : ''}"><span class="tn">${l.done ? I.check : l.n}</span>
          <div class="bd"><div class="kind">${l.n} Урок ${l.video_url ? I.play : ''}</div><div class="tt">${esc(l.title)}</div></div>
          <div class="pts"><span class="pt">${I.bolt(14)}${ep} / ${lp}</span><span class="pt c">${I.coin(14)}${ec} / ${lc}</span></div>
          ${isCur ? `<a class="big go" href="${base}/lesson/${esc(l.id)}">${I.play} ${l.done ? 'Повторить' : 'Продолжить'}</a>` : ''}</${isCur ? 'div' : 'a'}>`;
        mine.forEach(a => {
          tl += `<a class="ti" href="${base}/task/${esc(a.id)}"><span class="tn">${I.pencil}</span><div class="bd"><div class="kind">${a.kind === 'code' ? 'Практика · код' : 'Практика'}</div><div class="tt">${esc(a.title)}</div></div>${taskPill(a)}<div class="pts"><span class="pt">${I.bolt(14)}${a.sub_status === 'graded' ? a.score : 0} / ${a.max_score}</span></div></a>`;
        });
      });
      if (!m.lessons.length) m.tasks.forEach(a => {
        const di = a.sub_status && a.sub_status !== 'returned' ? null : dueInfo(a.due_date, d.today);
        tl += `<a class="ti" href="${base}/task/${esc(a.id)}"><span class="tn">${I.pencil}</span><div class="bd"><div class="kind">${a.kind === 'code' ? 'Практика · код' : 'Практика'}</div><div class="tt">${esc(a.title)}</div></div>${di ? `<span class="st-pill ${di[0]}">${esc(di[1])}</span>` : ''}${taskPill(a)}<div class="pts"><span class="pt">${I.bolt(14)}${a.sub_status === 'graded' ? a.score : 0} / ${a.max_score}</span></div></a>`;
      });
      m.quizzes.forEach(q => {
        tl += `<a class="ti" href="${base}/quiz/${esc(q.id)}"><span class="tn">${I.test}</span><div class="bd"><div class="kind">Тест</div><div class="tt">${esc(q.title)}</div></div>${q.attempts ? `<span class="st-pill ok">Лучший: ${q.best}/${q.total}</span>` : '<span class="st-pill">Не проходили</span>'}<div class="pts"><span class="pt">${I.bolt(14)}${(q.best || 0) * R.quiz_points} / ${q.questions * R.quiz_points}</span></div></a>`;
      });
    }
    return `<div class="mods">${cards || ''}</div>
      <div class="cw"><div><div class="pc"><h4>Прогресс курса</h4><div class="bar-row"><div class="bar"><i style="width:${pct(done, d.lessons.length)}%"></i></div><span>${pct(done, d.lessons.length)}%</span></div>
        <h4>Прогресс модуля</h4><div class="bar-row"><div class="bar"><i style="width:${m ? pct(modDone(m), m.lessons.length) : 0}%"></i></div><span>${m ? pct(modDone(m), m.lessons.length) : 0}%</span></div>
        <a class="big" href="#/play">${I.code} Редактор кода</a></div>
        <div class="pc" style="margin-top:16px"><h4>${esc(g.course || g.name)}</h4><div class="meta" style="flex-direction:column;gap:6px"><span>${esc(g.name)}</span><span>${esc(g.teachers.join(', ') || '—')}</span><span>${esc(daysText(g))} · ${esc(g.time_start)}–${esc(g.time_end)}</span></div></div></div>
        <div class="tl">${tl || empty('Здесь пока пусто', 'Преподаватель скоро добавит материалы.')}</div></div>`;
  }

  /* =====================================================================
     ПЛЕЕР УРОКА (слайды)
     ===================================================================== */
  let ps = null;
  function buildSlides(l) {
    const out = [];
    if (l.video_url) out.push({ t: 'video' });
    const body = String(l.body || '').trim();
    let parts = [];
    if (/^\s*---\s*$/m.test(body)) parts = body.split(/^\s*---\s*$/m);
    else if ((body.match(/^##\s/gm) || []).length >= 2) parts = body.split(/^(?=##\s)/m);
    else if (body) parts = [body];
    parts.map(p => p.trim()).filter(Boolean).forEach(p => out.push({ t: 'text', md: p }));
    if (l.links && l.links.length) out.push({ t: 'links' });
    if (!out.length) out.push({ t: 'text', md: 'В этом уроке пока нет материалов.' });
    return out;
  }
  const slideHtml = (s, l) => s.t === 'video' ? videoBlock(l.video_url)
    : s.t === 'links' ? `<h2 class="big-t">Полезные ссылки</h2><div class="links">${l.links.map(x => `<a href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">${I.link} ${esc(x.title || x.url)}</a>`).join('')}</div>`
      : `<div class="prose">${fmt(s.md)}</div>`;

  async function lesson(gid, lid) {
    const d = await api('GET', P + 'student/groups/' + enc(gid)); cur = d;
    const i = d.lessons.findIndex(l => l.id === lid);
    if (i < 0) return empty('Урок не найден', 'Возможно, преподаватель скрыл его.', `<a class="btn" href="#/c/${esc(gid)}">К курсу</a>`);
    const l = d.lessons[i];
    ps = { gid, l, i, slides: buildSlides(l), k: 0, next: d.lessons[i + 1] || null, rules: d.rules };
    after = () => { document.body.classList.add('fsl'); };
    return `<div class="fs" id="player">${playerInner()}</div>`;
  }
  function playerInner() {
    const { l, slides, k, gid } = ps, last = k === slides.length - 1;
    return `<div class="fs-top"><a class="back" href="#/c/${esc(gid)}">${I.back} Назад</a><div class="mid"></div><div class="right"><span>${I.bolt(22)}<b data-live="pts">${num(stats.points)}</b></span><span>${I.coin(22)}<b data-live="coins">${num(stats.coins)}</b></span></div></div>
      <div class="fs-bar"><i style="width:${Math.round(((k + 1) / slides.length) * 100)}%"></i></div>
      <div class="fs-title">${esc(l.title)}</div>
      <div class="fs-body"><button class="arr" data-action="sl-prev" aria-label="Назад" ${k === 0 ? 'disabled' : ''}>${I.prev}</button><div class="slide">${slideHtml(slides[k], l)}</div><button class="arr" data-action="sl-next" aria-label="Вперёд" ${last ? 'disabled' : ''}>${I.next}</button></div>
      <div class="fs-foot"><button class="big cont" data-action="${last ? 'lesson-finish' : 'sl-next'}">${last ? (l.done ? 'Завершить повторение' : 'Завершить урок') : 'Продолжить'}</button></div>`;
  }
  const repaintPlayer = () => { const el = $('#player'); if (el) { el.innerHTML = playerInner(); el.scrollTop = 0; } };
  function rewardHtml({ title, sub, points, coins, mood = 'happy', links }) {
    return `<div class="fs"><div class="fs-top"><span></span></div><div class="reward">${mascot('mascot', mood)}<h2>${esc(title)}</h2><p style="color:var(--muted)">${esc(sub || '')}</p>
      <div class="got">${points ? `<span class="pt">${I.bolt(24)}+${points}</span>` : ''}${coins ? `<span class="pt c">${I.coin(24)}+${coins}</span>` : ''}</div><div class="acts">${links}</div></div></div>`;
  }

  /* =====================================================================
     ТЕСТ С СЕРДЕЧКАМИ
     ===================================================================== */
  let qs = null;
  async function quiz(gid, qid) {
    const d = await api('GET', P + 'student/quizzes/' + enc(qid));
    qs = { gid, qid, quiz: d.quiz, questions: d.questions, i: 0, hearts: 3, chosen: [], sel: null, checked: null, over: false };
    after = () => { document.body.classList.add('fsl'); };
    return `<div class="fs" id="qp">${quizInner()}</div>`;
  }
  function heartsHtml() { return `<div class="hearts" aria-label="Сердечки: ${qs.hearts}">${[0, 1, 2].map(n => I.heart(26, n < qs.hearts ? '' : 'lost')).join('')}</div>`; }
  function quizInner() {
    const { questions: Q, i, gid } = qs;
    const top = `<div class="fs-top"><a class="back" href="#/c/${esc(gid)}">${I.back} Выйти</a><div class="mid">${heartsHtml()}</div><div class="right"><span>${I.bolt(22)}<b data-live="pts">${num(stats.points)}</b></span></div></div>
      <div class="fs-bar"><i style="width:${Math.round((i / Q.length) * 100)}%"></i></div>`;
    if (qs.over) return top + `<div class="over">${mascot('mascot', 'sad')}<h2>Сердечки закончились</h2><p style="color:var(--muted);margin-bottom:22px">Ничего страшного: повтори материал и попробуй ещё раз. Баллы за тест начисляются только после его завершения.</p><div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap"><button class="big" style="width:auto;padding:14px 28px" data-action="q-restart">Начать заново</button><a class="big soft" style="width:auto;padding:14px 28px" href="#/c/${esc(gid)}">К курсу</a></div></div>`;
    const q = Q[i], c = qs.checked;
    return top + `<div class="qwrap"><div style="color:var(--muted);font-weight:700">Вопрос ${i + 1} из ${Q.length}</div><h2>${esc(q.text)}</h2>
      ${q.options.map((o, k) => `<button class="qopt ${c ? (k === c.right ? 'right' : k === qs.sel ? 'wrong' : '') : (k === qs.sel ? 'sel' : '')}" data-action="q-pick" data-k="${k}" ${c ? 'disabled' : ''}><span class="k">${k + 1}</span><span>${esc(o)}</span></button>`).join('')}
      ${c ? `<div class="verdict ${c.correct ? 'ok' : 'no'}">${c.correct ? 'Верно! Так держать.' : 'Неверно. Правильный ответ: ' + esc(q.options[c.right])}</div>` : ''}</div>
      <div class="fs-foot"><button class="big cont" data-action="${c ? 'q-next' : 'q-check'}" ${!c && qs.sel === null ? 'disabled' : ''}>${c ? (i === Q.length - 1 ? 'Завершить тест' : 'Продолжить') : 'Проверить'}</button></div>`;
  }
  const repaintQuiz = () => { const el = $('#qp'); if (el) el.innerHTML = quizInner(); };

  /* =====================================================================
     РЕДАКТОР КОДА И ЗАДАНИЯ
     ===================================================================== */
  const FILES = ['index.html', 'style.css', 'script.js'];
  const LANG = { 'index.html': 'HTML', 'style.css': 'CSS', 'script.js': 'JavaScript' };
  const RE_JS = /(\/\/[^\n]*|\/\*[\s\S]*?\*\/)|("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\.|[^`\\])*`)|\b(const|let|var|function|return|if|else|for|while|do|true|false|null|undefined|new|class|extends|import|from|export|async|await|of|in|typeof|switch|case|break|continue|try|catch|throw|this)\b|\b(document|window|console|Math|JSON|Array|Object|String|Number|setTimeout|setInterval|alert|prompt)\b|\b(\d+(?:\.\d+)?)\b/g;
  const RE_CSS = /(\/\*[\s\S]*?\*\/)|("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*')|(#[0-9a-fA-F]{3,8}\b)|(\b\d+(?:\.\d+)?(?:px|em|rem|%|vh|vw|s|ms|deg|fr)?(?![\w-]))|([a-zA-Z-]+)(?=\s*:)/g;
  const RE_TAG = /(<!--[\s\S]*?-->)|(<\/?)([a-zA-Z][\w-]*)((?:"[^"]*"|'[^']*'|[^'">])*)(\/?>)/g;
  const span = (c, s) => `<span class="${c}">${esc(s)}</span>`;
  function hlWrap(text, re, fn) {
    let out = '', last = 0, m; re.lastIndex = 0;
    while ((m = re.exec(text))) { out += esc(text.slice(last, m.index)) + fn(m); last = m.index + m[0].length; if (m[0] === '') re.lastIndex++; }
    return out + esc(text.slice(last));
  }
  const hlCss = t => hlWrap(t, RE_CSS, m => span(m[1] ? 't-com' : m[2] ? 't-str' : m[3] || m[4] ? 't-num' : 't-prop', m[0]));
  const hlHtml = t => hlWrap(t, RE_TAG, m => {
    if (m[1]) return span('t-com', m[1]);
    const attrs = hlWrap(m[4], /("[^"]*"|'[^']*')|([\w:-]+)(?==)/g, a => span(a[1] ? 't-str' : 't-attr', a[0]));
    return span('t-tag', m[2] + m[3]) + attrs + span('t-tag', m[5]);
  });
  // JS: переписываем через тот же обход, чтобы текст между токенами тоже экранировался
  const hlJs = t => hlWrap(t, RE_JS, m => span(m[1] ? 't-com' : m[2] ? 't-str' : m[3] ? 't-kw' : m[4] ? 't-prop' : 't-num', m[0]));
  const hl = (name, text) => (name === 'script.js' ? hlJs(text) : name === 'style.css' ? hlCss(text) : hlHtml(text));

  function compose(f) {
    const safe = s => String(s).replace(/<\/(script|style)/gi, '<\\/$1');
    let h = f['index.html'] || '';
    h = h.replace(/<link\b[^>]*href=["']\.?\/?style\.css["'][^>]*>/gi, () => '<style>' + safe(f['style.css'] || '') + '</style>');
    h = h.replace(/<script\b[^>]*src=["']\.?\/?script\.js["'][^>]*>\s*<\/script>/gi, () => '<script>' + safe(f['script.js'] || '') + '<\/script>');
    return h;
  }

  let ed = null;
  const draftKey = id => 'nc_draft_' + id;
  function edState(opts) {
    const files = {};
    FILES.forEach(n => { if (opts.files[n] !== undefined) files[n] = opts.files[n]; });
    if (!files['index.html'] && files['index.html'] !== '') files['index.html'] = '';
    return { ...opts, files, names: Object.keys(files), active: opts.start || 'task', device: 'desktop', timer: 0, saveTimer: 0 };
  }
  function editorHtml() {
    const e = ed, backHref = e.back, task = e.task;
    const tabs = (task ? `<button class="ftab task ${e.active === 'task' ? 'on' : ''}" data-action="tab-file" data-f="task">Показать задание</button>` : '')
      + e.names.map(n => `<button class="ftab ${e.active === n ? 'on' : ''}" data-action="tab-file" data-f="${n}">${n}</button>`).join('');
    return `<div class="fs" id="editor"><div class="ed-top"><a class="back" href="${backHref}">${I.back} Назад</a><div class="right"><span>${I.bolt(22)}<b data-live="pts">${num(stats.points)}</b></span><span>${I.coin(22)}<b data-live="coins">${num(stats.coins)}</b></span></div></div>
      <div class="fs-bar"></div>
      <div class="ed-bar">${tabs}<div class="ed-tools"><button class="tb on" data-action="dev" data-d="desktop" title="Компьютер" aria-label="Компьютер">${I.desktop}</button><button class="tb" data-action="dev" data-d="tablet" title="Планшет" aria-label="Планшет">${I.tablet}</button><button class="tb" data-action="dev" data-d="phone" title="Телефон" aria-label="Телефон">${I.phone}</button>
        ${e.submit ? `<button class="btn primary" style="margin-left:10px" data-action="submit-code" ${e.locked ? 'disabled' : ''}>Отправить</button>` : ''}</div></div>
      <div class="ed-main"><div class="pane" id="left">${task ? `<div class="taskv" id="taskv" ${e.active === 'task' ? '' : 'hidden'}>${taskBody()}</div>` : ''}
        <div id="codepane" style="display:${e.active === 'task' ? 'none' : 'flex'};flex-direction:column;flex:1;min-height:0"><div class="pane-h"><b id="fname"></b><span class="lang-tag" id="flang"></span><button class="tb" style="margin-left:auto" data-action="reset-file" title="Вернуть исходный код файла" aria-label="Вернуть исходный код">${I.undo}</button><button class="run" data-action="run">${I.play} Запустить</button></div>
          <div class="code"><div class="gut" id="gut"></div><div class="cwrap"><pre aria-hidden="true"><code id="hl"></code></pre><textarea id="ta" spellcheck="false" autocapitalize="off" autocomplete="off" autocorrect="off" aria-label="Код" ${e.locked ? 'readonly' : ''}></textarea></div></div></div></div>
        <div class="pane"><div class="pane-h">${I.globe}<b>Браузер</b><button class="tb" style="margin-left:auto" data-action="run" title="Обновить" aria-label="Обновить">${I.refresh}</button></div><div class="prev" id="prev"><iframe id="pv" title="Результат" sandbox="allow-scripts allow-modals"></iframe></div></div></div></div>`;
  }
  // Строгий дедлайн (Senior-группы): после срока приём закрыт, пока преподаватель не продлит
  const deadlineNote = a => a.sub_status === 'graded' ? '' : a.closed
    ? `<div class="banner warn"><b>Срок сдачи прошёл (${esc(fmtDate(a.due_date))})</b>Приём работы закрыт. Если нужно сдать позже, напиши преподавателю.</div>`
    : a.due_date && a.strict ? `<div class="banner info"><b>Сдать до ${esc(fmtDate(a.due_date))} включительно</b>После срока отправить работу будет нельзя.</div>` : '';
  function taskBody() {
    const e = ed, a = e.task; if (!a) return '';
    const s = a.sub_status;
    const note = s === 'graded' ? `<div class="banner ok"><b>Оценка: ${a.score} из ${a.max_score}</b>${a.feedback ? esc(a.feedback) : 'Работа проверена. Изменить её уже нельзя.'}</div>`
      : s === 'returned' ? `<div class="banner warn"><b>Нужно доработать</b>${esc(a.feedback || '')}</div>`
        : s === 'submitted' ? '<div class="banner info"><b>Работа на проверке</b>Можно изменить код и отправить ещё раз.</div>' : '';
    const dl = deadlineNote(a);
    return `${dl}${note}<h3>${esc(a.title)}</h3>${a.description ? `<div class="prose">${fmt(a.description)}</div>` : ''}<p class="hint" style="margin-top:18px">Пиши код во вкладках слева, результат появится справа. Когда всё готово, нажми «Отправить».${a.max_score ? ' Максимум за задание: ' + a.max_score + ' баллов.' : ''}</p>`;
  }
  function openFile(name) {
    const e = ed; e.active = name;
    document.querySelectorAll('#editor .ftab').forEach(b => b.classList.toggle('on', b.dataset.f === name));
    const tv = $('#taskv'), cp = $('#codepane');
    if (name === 'task') { if (tv) tv.hidden = false; cp.style.display = 'none'; return; }
    if (tv) tv.hidden = true; cp.style.display = 'flex';
    $('#fname').textContent = name; $('#flang').textContent = LANG[name];
    const ta = $('#ta'); ta.value = e.files[name] || ''; paint();
    ta.scrollTop = 0; ta.scrollLeft = 0; syncScroll();
  }
  function paint() {
    const ta = $('#ta'), name = ed.active; if (!ta || name === 'task') return;
    $('#hl').innerHTML = hl(name, ta.value) + '\n';
    const n = ta.value.split('\n').length, g = $('#gut');
    if (g.childElementCount !== n) g.innerHTML = Array.from({ length: n }, (_, i) => `<div>${i + 1}</div>`).join('');
  }
  function syncScroll() { const ta = $('#ta'); if (!ta) return; $('#hl').parentElement.scrollTop = ta.scrollTop; $('#hl').parentElement.scrollLeft = ta.scrollLeft; $('#gut').scrollTop = ta.scrollTop; }
  let frameHtml = '';
  function runPreview() {
    const f = $('#pv'); if (!f || !ed) return;
    frameHtml = compose(ed.files);
    f.src = '/api/sandbox?' + Date.now(); // страница-песочница сообщит «sandbox-ready», тогда отправим код
  }
  window.addEventListener('message', e => {
    const f = $('#pv');
    if (f && e.source === f.contentWindow && e.data === 'sandbox-ready') f.contentWindow.postMessage(frameHtml, '*');
  });
  function onType() {
    const ta = $('#ta'); if (!ta || !ed || ed.active === 'task') return;
    ed.files[ed.active] = ta.value; paint();
    clearTimeout(ed.timer); ed.timer = setTimeout(runPreview, 700);
    clearTimeout(ed.saveTimer); ed.saveTimer = setTimeout(() => store.set(draftKey(ed.key), JSON.stringify(ed.files)), 400);
  }
  function mountEditor() {
    document.body.classList.add('fsl');
    const ta = $('#ta'); if (!ta) return;
    ta.addEventListener('input', onType);
    ta.addEventListener('scroll', syncScroll);
    ta.addEventListener('keydown', e => {
      if (ta.readOnly) return;
      if (e.key === 'Tab') {
        e.preventDefault();
        const s = ta.selectionStart, en = ta.selectionEnd;
        ta.setRangeText('  ', s, en, 'end'); onType();
      } else if (e.key === 'Enter') {
        const s = ta.selectionStart, before = ta.value.slice(0, s), line = before.slice(before.lastIndexOf('\n') + 1);
        const ind = (line.match(/^\s*/) || [''])[0], extra = /[{(\[>]$/.test(line.trimEnd()) && !/<\/?(br|hr|img|meta|link|input)\b/i.test(line) && !/^\s*<\//.test(line) ? '  ' : '';
        e.preventDefault(); ta.setRangeText('\n' + ind + extra, s, ta.selectionEnd, 'end'); onType();
      }
    });
    if (ed.active !== 'task') openFile(ed.active); else { $('#fname').textContent = ''; }
    runPreview();
  }

  async function task(gid, aid) {
    const d = await api('GET', P + 'student/groups/' + enc(gid)); cur = d;
    const a = d.assignments.find(x => x.id === aid);
    if (!a) return empty('Задание не найдено', 'Возможно, преподаватель скрыл его.', `<a class="btn" href="#/c/${esc(gid)}">К курсу</a>`);
    if (a.kind !== 'code') return textTask(gid, a, d);
    let files = { ...a.starter };
    if (a.sub_files && Object.keys(a.sub_files).length) files = { ...files, ...a.sub_files };
    const draft = a.sub_status === 'graded' ? null : store.get(draftKey(aid));
    if (draft) { try { const o = JSON.parse(draft); FILES.forEach(n => { if (typeof o[n] === 'string') files[n] = o[n]; }); } catch (e) { /* битый черновик */ } }
    if (!files['index.html']) files['index.html'] = '<!DOCTYPE html>\n<html>\n<head>\n  <meta charset="utf-8">\n</head>\n<body>\n\n</body>\n</html>';
    ed = edState({ key: aid, files, task: a, submit: true, locked: a.sub_status === 'graded' || !!a.closed, back: '#/c/' + esc(gid), gid, start: 'task', starter: a.starter });
    after = mountEditor;
    return editorHtml();
  }
  function playground() {
    let files = { 'index.html': '<!DOCTYPE html>\n<html>\n<head>\n  <meta charset="utf-8">\n  <link rel="stylesheet" href="style.css">\n</head>\n<body>\n  <h1>Привет, мир!</h1>\n  <button id="btn">Нажми</button>\n  <script src="script.js"></script>\n</body>\n</html>', 'style.css': 'h1 {\n  color: #2f6bff;\n}', 'script.js': "document.getElementById('btn').onclick = () => alert('Привет!');" };
    const draft = store.get(draftKey('play')); if (draft) { try { const o = JSON.parse(draft); FILES.forEach(n => { if (typeof o[n] === 'string') files[n] = o[n]; }); } catch (e) { /* ok */ } }
    ed = edState({ key: 'play', files, task: null, submit: false, locked: false, back: '#/', start: 'index.html', starter: null });
    after = mountEditor;
    return editorHtml();
  }

  /* ---------- текстовое задание (без кода) ---------- */
  function textTask(gid, a, d) {
    const s = a.sub_status, di = !s || s === 'returned' ? dueInfo(a.due_date, d.today) : null;
    const note = s === 'graded' ? `<div class="banner ok"><b>Оценка: ${a.score} из ${a.max_score}</b>${a.feedback ? esc(a.feedback) : ''}</div>` : s === 'returned' ? `<div class="banner warn"><b>Нужно доработать</b>${esc(a.feedback || '')}</div>` : s === 'submitted' ? '<div class="banner info"><b>Работа на проверке</b>Можно изменить ответ и отправить ещё раз.</div>' : '';
    return `<div class="crumbs"><a href="#/">Курсы</a><span>/</span><a href="#/c/${esc(gid)}">${esc(d.group.course || d.group.name)}</a><span>/</span><span>Практика</span></div>
      <div class="card pad" style="max-width:820px"><div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap"><h1 style="font-size:26px;font-weight:800;flex:1;min-width:200px">${esc(a.title)}</h1>${di ? `<span class="st-pill ${di[0]}">${esc(di[1])}</span>` : ''}<span class="pt">${I.bolt(14)}до ${a.max_score}</span></div>
      ${a.description ? `<div class="prose" style="margin-top:14px">${fmt(a.description)}</div>` : ''}<div style="margin-top:18px">${deadlineNote(a)}${note}</div>
      ${s === 'graded' || a.closed ? (a.sub_text || a.sub_link ? `<div class="answer">${esc(a.sub_text)}${a.sub_link ? `<div><a href="${esc(a.sub_link)}" target="_blank" rel="noopener noreferrer">${esc(a.sub_link)}</a></div>` : ''}</div>` : '')
        : `<form data-form="submit" data-id="${esc(a.id)}" data-gid="${esc(gid)}"><div class="field"><label>Ответ</label><textarea class="input" name="text" rows="7" maxlength="5000" placeholder="Опиши, что сделал, или вставь код">${esc(a.sub_text || '')}</textarea></div>
        <div class="field"><label>Ссылка на работу (необязательно)</label><input class="input" name="link" maxlength="500" value="${esc(a.sub_link || '')}" placeholder="GitHub, CodePen, Google Drive…"></div>
        <button class="btn primary" type="submit">${!s ? 'Сдать работу' : s === 'returned' ? 'Отправить исправленную работу' : 'Отправить ещё раз'}</button></form>`}</div>`;
  }

  /* =====================================================================
     РЕЙТИНГ
     ===================================================================== */
  let lbScope = 'group', lbGroup = '';
  async function rating() {
    const d = await api('GET', P + 'student/leaderboard?scope=' + lbScope + (lbGroup ? '&group=' + enc(lbGroup) : ''));
    lbGroup = d.group;
    const top = d.rows.slice(0, 3), rest = d.rows.slice(3, 50);
    const pod = (r, p) => r ? `<div class="pod p${p} ${r.me ? 'me' : ''}"><div class="av">${p === 1 ? `<span class="crown">${I.crown}</span>` : ''}${esc(initials(r.name))}</div><b>${esc(r.name)}${r.me ? ' (ты)' : ''}</b><span class="pp">${I.bolt(16)}${num(r.points)}</span><div class="step">${r.rank}</div></div>` : '<div></div>';
    const scopes = [['group', 'Группа'], ['branch', 'Филиал'], ['all', 'Все']];
    after = refreshStats;
    return `<div class="head" style="margin-bottom:10px"><div class="grow"><h1>Рейтинг</h1><p class="sub">Чем больше баллов за уроки, задания и тесты, тем выше место${d.scope === 'branch' && d.branch ? ' · филиал ' + esc(d.branch) : ''}</p></div>
      ${d.groups.length > 1 && d.scope !== 'all' ? `<select class="input" style="max-width:260px" data-change="lb-group" aria-label="Группа">${d.groups.map(g => `<option value="${esc(g.id)}" ${g.id === d.group ? 'selected' : ''}>${esc(g.name)}</option>`).join('')}</select>` : ''}</div>
      <div class="seg" role="tablist">${scopes.map(([k, l]) => `<button role="tab" class="${lbScope === k ? 'on' : ''}" data-action="lb-scope" data-s="${k}">${l}</button>`).join('')}</div>
      ${d.rows.length ? `<div class="podium">${pod(top[1], 2)}${pod(top[0], 1)}${pod(top[2], 3)}</div>
      ${rest.length ? `<div class="rows" style="max-width:760px;margin:0 auto">${rest.map(r => `<div class="lrow ${r.me ? 'me' : ''}"><span class="rk">${r.rank}</span><span class="av">${esc(initials(r.name))}</span><span class="nm">${esc(r.name)}${r.me ? ' (ты)' : ''}</span><span class="sc">${I.bolt(16)}${num(r.points)}</span></div>`).join('')}</div>` : ''}
      ${d.me && !d.rows.some(r => r.me) ? `<p class="hint" style="text-align:center;margin-top:14px">Твоё место: #${d.me.rank} · ${num(d.me.points)} баллов</p>` : ''}`
      : `<div class="card" style="margin-top:22px">${empty('Пока никого', 'Рейтинг появится, когда в группе будут ученики.')}</div>`}`;
  }

  /* =====================================================================
     COINSHOP
     ===================================================================== */
  async function shopPage() {
    const d = await api('GET', P + 'student/shop'); shop = d;
    stats.coins = d.coins;
    for (const id of [...cart.keys()]) if (!d.products.some(p => p.id === id)) cart.delete(id);
    saveCart();
    const st = { new: ['info', 'Ждёт выдачи'], done: ['ok', 'Выдан'], cancelled: ['bad', 'Отменён'] };
    after = refreshStats;
    return `<div class="head" style="margin-bottom:6px"><div class="grow"><h1>CoinShop</h1><p class="sub">Меняй заработанные коины на призы. Заказ выдают в академии.</p></div><div class="pill" style="font-size:18px">${I.coin(24)}<b data-live="coins">${num(d.coins)}</b></div></div>
      ${d.products.length ? `<div class="pgrid">${d.products.map((p, i) => prodCard(p, i, d.coins)).join('')}</div>` : `<div class="card" style="margin-top:20px">${empty('Магазин пока пуст', 'Скоро здесь появятся призы.')}</div>`}
      ${d.orders.length ? `<h2 class="sec2">Мои заказы</h2><div class="rows">${d.orders.map(o => `<div class="item"><div class="body"><div class="t">${o.items.map(x => esc(x.icon) + ' ' + esc(x.title) + (x.qty > 1 ? ' × ' + x.qty : '')).join(', ')}</div><div class="s">${fmtDT(o.created_at)}</div></div><span class="price">${I.coin(18)}${o.total}</span><span class="st-pill ${st[o.status][0]}">${st[o.status][1]}</span></div>`).join('')}</div>` : ''}`;
  }
  function prodCard(p, i, coins) {
    const n = cart.get(p.id) || 0, can = p.price <= coins;
    return `<div class="prod"><div class="pic c${i % 4}"><span>${esc(p.icon)}</span>${p.left !== null ? `<em>Осталось: ${p.left}</em>` : ''}</div><h4>${esc(p.title)}</h4><p>${esc(p.description)}</p>
      <div class="pr"><span class="price">${I.coin(20)}${num(p.price)}</span>${n ? `<span class="stepper"><button data-action="cart-dec" data-id="${esc(p.id)}" aria-label="Меньше">−</button><b>${n}</b><button data-action="cart-inc" data-id="${esc(p.id)}" aria-label="Больше">+</button></span>` : `<button class="add" data-action="cart-add" data-id="${esc(p.id)}">В корзину</button>`}</div>
      ${can ? '' : `<small style="color:var(--dim);font-weight:600">Нужно ещё ${num(p.price - coins)} коинов</small>`}</div>`;
  }
  const cartTotal = () => { let t = 0; (shop ? shop.products : []).forEach(p => { t += p.price * (cart.get(p.id) || 0); }); return t; };
  function cartModal() {
    const items = (shop ? shop.products : []).filter(p => cart.has(p.id)), total = cartTotal(), coins = stats.coins;
    modal('Корзина', items.length ? `${items.map(p => `<div class="cartrow"><span class="ic">${esc(p.icon)}</span><div class="nm">${esc(p.title)}<small>${I.coin(14)} ${num(p.price)} за шт.</small></div><span class="stepper"><button data-action="cart-dec" data-id="${esc(p.id)}" data-m="1" aria-label="Меньше">−</button><b>${cart.get(p.id)}</b><button data-action="cart-inc" data-id="${esc(p.id)}" data-m="1" aria-label="Больше">+</button></span></div>`).join('')}
      <div class="tot"><span>Итого</span><span class="price">${I.coin(22)}${num(total)}</span></div><p class="hint">Твой баланс: ${num(coins)} коинов${total > coins ? ' — не хватает ' + num(total - coins) : ''}</p>
      <div class="foot"><button class="btn" data-action="close">Закрыть</button><button class="btn primary" data-action="order" ${total > coins ? 'disabled' : ''}>Оформить заказ</button></div>`
      : `<div class="empty"><b>Корзина пуста</b>Добавь призы в CoinShop.</div><div class="foot"><button class="btn" data-action="close">Закрыть</button><a class="btn primary" href="#/shop" data-action="close">В магазин</a></div>`);
  }

  /* =====================================================================
     ОЦЕНКИ
     ===================================================================== */
  const tone = (s, m) => { const p = m ? s / m : 0; return p >= 0.7 ? 'ok' : p >= 0.5 ? 'warn' : 'bad'; };
  async function grades() {
    const d = await api('GET', P + 'student/grades');
    after = refreshStats;
    if (!d.courses.length) return `<div class="head"><div class="grow"><h1>Оценки</h1></div></div><div class="card">${empty('Пока нет курсов', '')}</div>`;
    return `<div class="head"><div class="grow"><h1>Оценки</h1><p class="sub">Все проверенные работы, тесты и посещаемость</p></div></div>` + d.courses.map(c => {
      const a = c.attendance, tot = a.present + a.late + a.absent;
      const graded = c.assignments.filter(x => x.status === 'graded'), sum = graded.reduce((s, x) => s + x.score, 0), max = graded.reduce((s, x) => s + x.max_score, 0);
      return `<h2 class="sec2">${esc(c.course || c.name)} <span class="st-pill">${esc(c.name)}</span></h2>
        <div class="stat"><div class="card"><b>${max ? pct(sum, max) + '%' : '—'}</b><small>средний балл за задания</small></div><div class="card"><b>${graded.length}<span style="color:var(--dim);font-size:16px"> / ${c.assignments.length}</span></b><small>заданий оценено</small></div><div class="card"><b>${tot ? pct(a.present + a.late, tot) + '%' : '—'}</b><small>посещаемость (${a.absent} ${plural(a.absent, 'пропуск', 'пропуска', 'пропусков')})</small></div></div>
        <div class="card tbl-wrap"><table class="tbl"><thead><tr><th>Задание или тест</th><th class="c">Статус</th><th class="c">Результат</th><th>Комментарий</th></tr></thead><tbody>
        ${c.assignments.map(x => `<tr><td>${esc(x.title)}</td><td class="c">${!x.status ? '<span class="badge">Не сдано</span>' : x.status === 'graded' ? '<span class="badge ok">Оценено</span>' : x.status === 'returned' ? '<span class="badge warn">Доработать</span>' : '<span class="badge info">На проверке</span>'}</td>
          <td class="c ${x.status === 'graded' ? 'cell-' + tone(x.score, x.max_score) : 'cell-no'}">${x.status === 'graded' ? x.score + '/' + x.max_score : '—'}</td><td style="white-space:normal;color:var(--muted);min-width:180px">${esc(x.feedback || '')}</td></tr>`).join('')}
        ${c.quizzes.map(x => `<tr><td>Тест: ${esc(x.title)}</td><td class="c">${x.attempts ? '<span class="badge ok">Пройден</span>' : '<span class="badge">Не проходили</span>'}</td><td class="c ${x.attempts ? 'cell-' + tone(x.best, x.total) : 'cell-no'}">${x.attempts ? x.best + '/' + x.total : '—'}</td><td style="color:var(--muted)">${x.attempts ? 'попыток: ' + x.attempts : ''}</td></tr>`).join('')}
        ${!c.assignments.length && !c.quizzes.length ? '<tr><td colspan="4" style="color:var(--muted)">Заданий и тестов пока нет</td></tr>' : ''}</tbody></table></div>`;
    }).join('');
  }

  /* =====================================================================
     ДЕЙСТВИЯ
     ===================================================================== */
  const reward = r => (r && (r.points || r.coins) ? r : null);
  const actions = {
    // плеер урока
    'sl-prev': () => { if (ps && ps.k > 0) { ps.k--; repaintPlayer(); } },
    'sl-next': () => { if (ps && ps.k < ps.slides.length - 1) { ps.k++; repaintPlayer(); } },
    'lesson-finish': async el => {
      if (!ps) return; el.disabled = true;
      try {
        const r = await api('POST', P + 'student/lessons/' + enc(ps.l.id) + '/done', { done: true });
        const gain = reward(r.reward), nx = ps.next, base = '#/c/' + esc(ps.gid);
        $('#player').outerHTML = rewardHtml({ title: gain ? 'Урок пройден!' : 'Урок повторён', sub: gain ? 'Отличная работа! Баллы и коины уже на твоём счёте.' : 'Баллы за этот урок ты уже получал.', points: gain ? gain.points : 0, coins: gain ? gain.coins : 0, mood: 'wow',
          links: `${nx ? `<a class="big" href="${base}/lesson/${esc(nx.id)}">Следующий урок</a>` : ''}<a class="big ${nx ? 'soft' : ''}" href="${base}">К курсу</a>` });
        refreshStats();
      } finally { el.disabled = false; }
    },
    // тест
    'q-pick': el => { if (qs && !qs.checked) { qs.sel = Number(el.dataset.k); repaintQuiz(); } },
    'q-check': async el => {
      if (!qs || qs.sel === null) return; el.disabled = true;
      try {
        const q = qs.questions[qs.i], r = await api('POST', P + 'student/quizzes/' + enc(qs.qid) + '/check', { question_id: q.id, choice: qs.sel });
        qs.checked = r; qs.chosen[qs.i] = qs.sel;
        if (!r.correct) { qs.hearts--; }
        repaintQuiz();
        if (!r.correct && qs.hearts <= 0) setTimeout(() => { if (qs && qs.hearts <= 0) { qs.over = true; repaintQuiz(); } }, 1400);
      } finally { el.disabled = false; }
    },
    'q-next': async el => {
      if (!qs || !qs.checked) return;
      if (qs.i < qs.questions.length - 1) { qs.i++; qs.sel = null; qs.checked = null; repaintQuiz(); return; }
      el.disabled = true;
      try {
        const r = await api('POST', P + 'student/quizzes/' + enc(qs.qid) + '/attempt', { answers: qs.chosen });
        const p = pct(r.score, r.total), base = '#/c/' + esc(qs.gid), gain = reward(r.reward);
        $('#qp').outerHTML = rewardHtml({ title: p >= 80 ? 'Отличный результат!' : p >= 50 ? 'Неплохо!' : 'Попробуй ещё раз', sub: `Правильных ответов: ${r.score} из ${r.total} (${p}%)`, points: gain ? gain.points : 0, coins: gain ? gain.coins : 0, mood: p >= 50 ? 'happy' : 'sad',
          links: `<a class="big" href="${base}/quiz/${esc(qs.qid)}" data-retry="1">Пройти ещё раз</a><a class="big soft" href="${base}">К курсу</a>` });
        refreshStats();
      } finally { el.disabled = false; }
    },
    'q-restart': () => { if (qs) { Object.assign(qs, { i: 0, hearts: 3, chosen: [], sel: null, checked: null, over: false }); repaintQuiz(); } },
    // редактор
    'tab-file': el => { if (ed) { if (ed.active !== 'task' && $('#ta')) ed.files[ed.active] = $('#ta').value; openFile(el.dataset.f); } },
    run: () => { if (ed) { if (ed.active !== 'task' && $('#ta')) ed.files[ed.active] = $('#ta').value; runPreview(); } },
    dev: el => { $('#prev').className = 'prev ' + (el.dataset.d === 'desktop' ? '' : el.dataset.d); document.querySelectorAll('#editor [data-action=dev]').forEach(b => b.classList.toggle('on', b === el)); },
    'reset-file': async () => {
      if (!ed || ed.active === 'task' || ed.locked) return;
      const src = ed.starter ? ed.starter[ed.active] : null;
      if (!(await confirmBox('Вернуть исходный код?', src === null || src === undefined ? 'Файл станет пустым.' : 'Файл вернётся к заготовке от преподавателя, твои изменения в нём пропадут.', 'Вернуть'))) return;
      ed.files[ed.active] = src || ''; $('#ta').value = ed.files[ed.active]; paint(); onType();
    },
    'submit-code': async el => {
      if (!ed || !ed.submit) return;
      if (ed.active !== 'task' && $('#ta')) ed.files[ed.active] = $('#ta').value;
      el.disabled = true;
      try {
        await api('POST', P + 'student/assignments/' + enc(ed.key) + '/submit', { files: ed.files });
        store.del(draftKey(ed.key)); toast('Работа отправлена на проверку');
        location.hash = '#/c/' + ed.gid;
      } finally { el.disabled = false; }
    },
    // рейтинг и магазин
    'lb-scope': el => { lbScope = el.dataset.s; X.render(); },
    'cart-add': el => { cart.set(el.dataset.id, 1); saveCart(); afterCart(el); },
    'cart-inc': el => { const p = shop && shop.products.find(x => x.id === el.dataset.id), n = cart.get(el.dataset.id) || 0; if (p && p.left !== null && n >= p.left) return toast('Больше нет в наличии', 'error'); if (n < 20) cart.set(el.dataset.id, n + 1); saveCart(); afterCart(el); },
    'cart-dec': el => { const n = (cart.get(el.dataset.id) || 0) - 1; if (n > 0) cart.set(el.dataset.id, n); else cart.delete(el.dataset.id); saveCart(); afterCart(el); },
    cart: async () => { if (!shop) { try { shop = await api('GET', P + 'student/shop'); } catch (e) { throw e; } } await refreshStats(); cartModal(); },
    order: async el => {
      el.disabled = true;
      try {
        const r = await api('POST', P + 'student/shop/order', { items: [...cart].map(([product_id, qty]) => ({ product_id, qty })) });
        cart.clear(); saveCart(); shop = null; closeModal(); await refreshStats();
        modal('Заказ оформлен!', `<div class="reward" style="padding:0">${mascot('mascot', 'wow')}<p style="color:var(--muted)">Списано ${num(r.total)} коинов. Заказ можно забрать в академии.</p></div><div class="foot"><button class="btn primary" data-action="close">Отлично</button></div>`);
        if (location.hash.startsWith('#/shop')) X.render();
      } catch (e) { if (/товар|закончил|наличи/i.test(e.message)) { shop = null; } throw e; } finally { el.disabled = false; }
    },
    history: async () => {
      await refreshStats();
      modal('История начислений', stats.history.length ? `<div class="hist">${stats.history.map(h => `<div class="hrow"><div class="tx"><b>${esc(h.reason || 'Начисление')}</b><small>${fmtDT(h.created_at)}</small></div>
        ${h.points ? `<span class="${h.points > 0 ? 'plus' : 'minus'}">${h.points > 0 ? '+' : ''}${h.points} ${I.bolt(15)}</span>` : ''}${h.coins ? `<span class="${h.coins > 0 ? 'plus' : 'minus'}">${h.coins > 0 ? '+' : ''}${h.coins} ${I.coin(15)}</span>` : ''}</div>`).join('')}</div><div class="foot"><button class="btn" data-action="close">Закрыть</button></div>`
        : `<div class="empty"><b>Пока пусто</b>Проходи уроки и тесты — баллы и коины появятся здесь.</div><div class="foot"><button class="btn" data-action="close">Закрыть</button></div>`);
    },
    menu: () => modal('Профиль', `<div style="display:flex;align-items:center;gap:14px;margin-bottom:18px"><div class="av" style="width:52px;height:52px;border-radius:16px;background:var(--grad);display:grid;place-items:center;color:#fff;font-weight:800;font-size:19px">${esc(initials(X.me().name))}</div><div><b style="font-size:17px">${esc(X.me().name)}</b><div style="color:var(--muted)">Ученик</div></div></div>
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px"><span style="font-weight:700">Язык</span>${NC.switcher()}</div>
      <div style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn" data-action="pw">Сменить пароль</button><button class="btn danger" data-action="logout">Выйти</button></div><div class="foot"><button class="btn" data-action="close">Закрыть</button></div>`),
  };
  function afterCart(el) {
    if (el.dataset.m) cartModal();
    if (location.hash.startsWith('#/shop') && shop) {
      const g = $('.pgrid'); if (g) g.innerHTML = shop.products.map((p, i) => prodCard(p, i, stats.coins)).join('');
    }
  }

  const forms = {
    submit: async f => {
      const d = Object.fromEntries(new FormData(f).entries());
      await api('POST', P + 'student/assignments/' + enc(f.dataset.id) + '/submit', { text: d.text, link: d.link });
      toast('Работа отправлена на проверку'); location.hash = '#/c/' + f.dataset.gid;
    },
  };
  const changes = {
    'lb-group': el => { lbGroup = el.value; X.render(); },
  };
  document.addEventListener('change', e => { const t = e.target.closest && e.target.closest('[data-change]'); if (t && changes[t.dataset.change]) changes[t.dataset.change](t); });
  // стрелки клавиатуры в плеере урока
  document.addEventListener('keydown', e => {
    if (!$('#player') || $('#modal-root').firstChild || /INPUT|TEXTAREA|SELECT/.test((e.target || {}).tagName || '')) return;
    if (e.key === 'ArrowRight') actions['sl-next'](); else if (e.key === 'ArrowLeft') actions['sl-prev']();
  });

  return { shell, view, navActive, actions, forms, runAfter, refreshStats, saveCart, compose };
};
