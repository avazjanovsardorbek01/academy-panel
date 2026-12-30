'use strict';
// Демо-данные: npm run seed            (только если база пуста)
//              npm run seed -- --force (очистить учеников/группы/оплаты и заполнить заново)
require('./env');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const { openConfiguredDb, ensureAdmin } = require('./boot');

const pad = n => String(n).padStart(2, '0');
const fmt = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (iso, n) => { const d = parse(iso); d.setDate(d.getDate() + n); return fmt(d); };
const prevMonth = m => { let [y, mo] = m.split('-').map(Number); mo--; if (!mo) { mo = 12; y--; } return `${y}-${pad(mo)}`; };
const uid = () => crypto.randomUUID();

async function seed(db, { force = false } = {}) {
  const n = (await db.one('SELECT COUNT(*) AS n FROM students')).n + (await db.one('SELECT COUNT(*) AS n FROM study_groups')).n;
  if (n > 0 && !force) return false;
  const stmts = ['orders', 'products', 'point_tx', 'quiz_attempts', 'quiz_questions', 'quizzes', 'submissions', 'assignments', 'lesson_progress', 'lessons', 'student_accounts', 'group_teachers', 'teachers', 'applications', 'payments', 'attendance', 'enrollments', 'students', 'study_groups'].map(t => [`DELETE FROM ${t}`]);
  {
    const t = fmt(new Date()), cm = t.slice(0, 7), pm = prevMonth(cm), dow = new Date().getDay();
    const mkG = (name, course, teacher, days, ts, te, price, off) => ({ id: uid(), name, course, teacher, days, ts, te, price, start: addDays(t, off) });
    const groups = [
      mkG('Frontend-1', 'Frontend: HTML, CSS, JavaScript', 'Азиз Каримов', [1, 3, 5], '14:00', '16:00', 600000, -150),
      mkG('Python Start', 'Python для начинающих', 'Дилноза Юсупова', [2, 4, 6], '10:00', '12:00', 500000, -110),
      mkG('English B1', 'Английский язык, уровень B1', 'Мадина Рахимова', [...new Set([dow, (dow + 2) % 7, (dow + 4) % 7])].sort(), '17:00', '18:30', 400000, -90),
    ];
    const insG = 'INSERT INTO study_groups (id,name,course,teacher,days,time_start,time_end,price,start_date,status,branch) VALUES (?,?,?,?,?,?,?,?,?,?,?)';
    groups.forEach((g, i) => stmts.push([insG, g.id, g.name, g.course, g.teacher, JSON.stringify(g.days), g.ts, g.te, g.price, g.start, 'active', i < 2 ? 'Sergeli' : 'Chilonzor']));

    const names = ['Жавохир Турсунов', 'Малика Абдуллаева', 'Бекзод Рахмонов', 'Севара Исмоилова', 'Шерзод Назаров', 'Нилуфар Хасанова', 'Отабек Юлдашев',
      'Зарина Мирзаева', 'Дилшод Саидов', 'Мадина Кодирова', 'Жасур Алиев', 'Гулнора Умарова', 'Рустам Собиров', 'Камола Абдурахмонова'];
    const insS = 'INSERT INTO students (id,full_name,phone,parent_phone,birth_date,status,note,created_at) VALUES (?,?,?,?,?,?,?,?)';
    const students = names.map((name, i) => {
      const s = {
        id: uid(), name, status: i === 13 ? 'frozen' : 'active',
        phone: `+998 9${i % 10} ${100 + i * 13} ${pad(10 + i * 3)} ${pad(20 + i * 5)}`,
        parent: i % 3 === 0 ? '' : `+998 9${(i + 3) % 10} ${200 + i * 11} ${pad(11 + i * 2)} ${pad(30 + i * 3)}`,
        birth: `${2006 + (i % 9)}-${pad(1 + (i * 5) % 12)}-${pad(1 + (i * 7) % 28)}`,
        note: i === 2 ? 'Просит занятия ближе к вечеру' : '',
      };
      stmts.push([insS, s.id, s.name, s.phone, s.parent, s.birth, s.status, s.note, addDays(t, -140 + i * 6)]);
      return s;
    });

    const insE = 'INSERT INTO enrollments (id,student_id,group_id,joined_at,left_at) VALUES (?,?,?,?,NULL)';
    const enr = [];
    const add = (si, g) => { const e = { student: students[si], group: g, joined: addDays(t, -100 + si * 3) }; enr.push(e); stmts.push([insE, uid(), e.student.id, g.id, e.joined]); };
    [0, 1, 2, 3, 4, 5].forEach(i => add(i, groups[0]));
    [6, 7, 8, 9, 10].forEach(i => add(i, groups[1]));
    [8, 11, 12, 13, 3].forEach(i => add(i, groups[2]));

    const insP = 'INSERT INTO payments (id,student_id,group_id,amount,method,paid_at,period_month,comment,created_at) VALUES (?,?,?,?,?,?,?,?,?)';
    const dayNow = Math.max(1, Number(t.slice(8)));
    enr.forEach((e, i) => {
      if (e.student.status !== 'active') return;
      stmts.push([insP, uid(), e.student.id, e.group.id, e.group.price, ['cash', 'card', 'transfer'][i % 3], `${pm}-${pad(3 + i % 12)}`, pm, '', Date.now() - 1e6 + i]);
      const k = i % 4;
      if (k === 0) return;
      stmts.push([insP, uid(), e.student.id, e.group.id, k === 1 ? Math.round(e.group.price / 2) : e.group.price, ['card', 'cash', 'transfer'][i % 3],
        `${cm}-${pad(Math.min(dayNow, 1 + i % 5))}`, cm, k === 1 ? 'Первая часть' : '', Date.now() - 1000 + i]);
    });

    // Заявки с публичной страницы: разные статусы, чтобы раздел сразу выглядел живым
    const insApp = 'INSERT INTO applications (id,full_name,phone,group_id,course_title,message,status,note,student_id,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,NULL,?,?)';
    const H = 3600 * 1000, now = Date.now();
    [
      ['Азиза Каримова', '+998 90 311 22 33', groups[0], 'Хочу узнать, можно ли заниматься по выходным', 'new', '', 2 * H],
      ['Темур Эргашев', '+998 93 455 10 20', groups[1], '', 'new', '', 5 * H],
      ['Лола Садикова', '+998 97 600 70 80', groups[2], 'Нужен вечерний курс после работы', 'contacted', 'Позвонили, придёт на пробное занятие в пятницу', 30 * H],
      ['Ойбек Раджабов', '+998 99 123 45 67', null, 'Интересует любой курс для школьника 14 лет', 'new', '', 50 * H],
      ['Мехрибон Ахмедова', '+998 91 888 00 11', groups[0], '', 'rejected', 'Передумала: дорого', 90 * H],
    ].forEach(([name, phone, g, msg, status, note, ago]) =>
      stmts.push([insApp, uid(), name, phone, g ? g.id : null, g ? (g.course || g.name) : '', msg, status, note, now - ago, now - ago]));

    // LMS: два преподавателя, три ученика с доступом, уроки, задания, тест (демо-логины печатаются после загрузки)
    const insT = 'INSERT INTO teachers (id,full_name,login,password_hash,token_version,status,created_at) VALUES (?,?,?,?,0,?,?)';
    const tAziz = uid(), tDil = uid(), tpw = bcrypt.hashSync('teacher123', 8);
    stmts.push([insT, tAziz, 'Азиз Каримов', 'aziz', tpw, 'active', Date.now()], [insT, tDil, 'Дилноза Юсупова', 'dilnoza', tpw, 'active', Date.now()]);
    stmts.push(['INSERT INTO group_teachers (group_id,teacher_id) VALUES (?,?)', groups[0].id, tAziz], ['INSERT INTO group_teachers (group_id,teacher_id) VALUES (?,?)', groups[1].id, tDil]);
    const spw = bcrypt.hashSync('student123', 8);
    [['javohir', 0], ['malika', 1], ['bekzod', 2]].forEach(([lg, i]) => stmts.push(['INSERT INTO student_accounts (student_id,login,password_hash,token_version,created_at) VALUES (?,?,?,0,?)', students[i].id, lg, spw, Date.now()]));
    const insL = 'INSERT INTO lessons (id,group_id,title,body,video_url,links,position,published,created_at,updated_at,module) VALUES (?,?,?,?,?,?,?,?,?,?,?)';
    const lessons = [
      ['Знакомство с HTML', '## Что такое HTML\nHTML — язык разметки: он описывает **структуру** страницы.\n\n---\n\n## Основные теги\n- заголовки `<h1>`–`<h6>`\n- абзацы `<p>`\n- ссылки `<a>`\n\n---\n\n## Пример\n```\n<h1>Привет, NextCode!</h1>\n<p>Моя первая страница.</p>\n```', 'https://www.youtube.com/watch?v=UB1O30fR-EE', '[{"title":"MDN: введение в HTML","url":"https://developer.mozilla.org/ru/docs/Learn/HTML/Introduction_to_HTML"}]', 1],
      ['Основы CSS', '## Стили\nCSS отвечает за внешний вид: цвета, отступы, шрифты.\n\n```\nh1 { color: #2563eb; }\n```\n\nПопробуйте поменять цвет заголовка и размер шрифта.', '', '[]', 1],
      ['Flexbox: раскладка элементов', '## Flexbox\nСвойство `display: flex` выстраивает элементы в ряд и помогает их выравнивать.\n\n- `justify-content` — по главной оси\n- `align-items` — по поперечной', 'https://youtu.be/K74l26pE4YA', '[]', 1],
      ['JavaScript: переменные (черновик)', 'Черновик урока: let, const, типы данных.', '', '[]', 0],
    ].map(([title, body, video, links, pub], i) => { const id = uid(); stmts.push([insL, id, groups[0].id, title, body, video, links, i + 1, pub, Date.now() - 1e7 + i, Date.now() - 1e7 + i, i < 2 ? 'Основы' : 'Раскладка и JavaScript']); return id; });
    const insProg = 'INSERT INTO lesson_progress (student_id,lesson_id,done_at) VALUES (?,?,?)';
    [[0, 0], [0, 1], [0, 2], [1, 0], [1, 1], [2, 0]].forEach(([si, li]) => stmts.push([insProg, students[si].id, lessons[li], Date.now() - 5e6]));
    const insAs = 'INSERT INTO assignments (id,group_id,lesson_id,title,description,due_date,max_score,published,created_at) VALUES (?,?,?,?,?,?,?,1,?)';
    const as1 = uid(), as2 = uid();
    stmts.push([insAs, as1, groups[0].id, lessons[0], 'Визитка на HTML', 'Сверстайте страницу-визитку: заголовок с вашим именем, абзац о себе и список увлечений.\n\nСдайте ссылку на работу (CodePen, GitHub Pages) или вставьте код.', addDays(t, -5), 100, Date.now() - 9e6]);
    stmts.push([insAs, as2, groups[0].id, lessons[2], 'Карточка товара на Flexbox', 'Сделайте карточку товара: картинка слева, описание и кнопка справа. Страница должна хорошо выглядеть на телефоне.', addDays(t, 5), 100, Date.now() - 4e6]);
    const as3 = uid();
    stmts.push(['INSERT INTO assignments (id,group_id,lesson_id,title,description,due_date,max_score,published,created_at,kind,starter) VALUES (?,?,?,?,?,?,?,1,?,?,?)', as3, groups[0].id, lessons[1],
      'Раскрась заголовок', 'Измени цвет заголовка на синий и добавь кнопку, которая по клику показывает сообщение «Привет!».\n\nНажми «Запустить», проверь результат справа, затем «Отправить».', addDays(t, 7), 100, Date.now() - 3e6, 'code',
      JSON.stringify({ 'index.html': '<!DOCTYPE html>\n<html>\n<head>\n  <meta charset="utf-8">\n  <link rel="stylesheet" href="style.css">\n</head>\n<body>\n  <h1>Привет, NextCode!</h1>\n  <button id="btn">Нажми меня</button>\n  <script src="script.js"></script>\n</body>\n</html>', 'style.css': 'h1 {\n  color: black;\n}', 'script.js': "// Твой код здесь\n" })]);
    const insSub = 'INSERT INTO submissions (id,assignment_id,student_id,text,link,status,score,feedback,submitted_at,graded_at) VALUES (?,?,?,?,?,?,?,?,?,?)';
    const sub0 = uid();
    stmts.push([insSub, sub0, as1, students[0].id, 'Готово, добавил список увлечений.', 'https://codepen.io/', 'graded', 92, 'Отличная работа! Добавь атрибут alt к картинке.', Date.now() - 8e6, Date.now() - 7e6]);
    stmts.push([insSub, uid(), as1, students[1].id, '<h1>Малика</h1><p>Мне 15 лет, учусь в 9 классе.</p>', '', 'submitted', null, '', Date.now() - 3e6, null]);
    stmts.push([insSub, uid(), as1, students[2].id, 'Не успел оформить список', '', 'returned', null, 'Добавь список увлечений и отправь снова.', Date.now() - 7e6, Date.now() - 6e6]);
    const qz = uid();
    stmts.push(['INSERT INTO quizzes (id,group_id,title,description,published,created_at) VALUES (?,?,?,?,1,?)', qz, groups[0].id, 'Основы HTML и CSS', 'Пять быстрых вопросов по первым урокам', Date.now() - 6e6]);
    const insQ = 'INSERT INTO quiz_questions (id,quiz_id,position,text,options,correct) VALUES (?,?,?,?,?,?)';
    [['Какой тег создаёт самый крупный заголовок?', ['<h6>', '<h1>', '<p>', '<head>'], 1], ['Какое свойство CSS меняет цвет текста?', ['background', 'font-size', 'color', 'margin'], 2], ['Что делает display: flex?', ['Скрывает элемент', 'Выстраивает дочерние элементы гибкой раскладкой', 'Добавляет рамку', 'Подключает шрифт'], 1], ['Каким тегом делается ссылка?', ['<link>', '<a>', '<href>', '<url>'], 1], ['HTML — это…', ['Язык программирования', 'Язык разметки', 'База данных', 'Браузер'], 1]]
      .forEach(([text, o, c], i) => stmts.push([insQ, uid(), qz, i + 1, text, JSON.stringify(o), c]));
    const insAt = 'INSERT INTO quiz_attempts (id,quiz_id,student_id,answers,score,total,created_at) VALUES (?,?,?,?,?,5,?)';
    stmts.push([insAt, uid(), qz, students[0].id, '[1,2,1,1,1]', 5, Date.now() - 5e6], [insAt, uid(), qz, students[1].id, '[1,0,1,1,1]', 4, Date.now() - 4e6]);

    // Баллы и коины: те же правила, что и в боевом коде (10 баллов + 5 коинов за урок, 5 баллов + 1 коин за верный ответ в тесте, оценка = баллы)
    const insTx = 'INSERT INTO point_tx (id,student_id,group_id,points,coins,reason,ref,created_at) VALUES (?,?,?,?,?,?,?,?)';
    [[0, 0], [0, 1], [0, 2], [1, 0], [1, 1], [2, 0]].forEach(([si, li]) => stmts.push([insTx, uid(), students[si].id, groups[0].id, 10, 5, 'Пройден урок', 'lesson:' + lessons[li], Date.now() - 5e6]));
    stmts.push([insTx, uid(), students[0].id, groups[0].id, 92, 9, 'Оценка за задание', 'asg:' + sub0 + ':seed', Date.now() - 7e6]);
    stmts.push([insTx, uid(), students[0].id, groups[0].id, 25, 5, 'Тест: Основы HTML и CSS', 'quiz:demo:1', Date.now() - 5e6]);
    stmts.push([insTx, uid(), students[1].id, groups[0].id, 20, 4, 'Тест: Основы HTML и CSS', 'quiz:demo:2', Date.now() - 4e6]);
    [[3, 120, 30], [4, 75, 22], [5, 40, 12], [6, 210, 60], [7, 160, 44], [8, 95, 25], [9, 30, 8], [10, 185, 52]].forEach(([si, p, c]) => stmts.push([insTx, uid(), students[si].id, null, p, c, 'Бонус от академии', null, Date.now() - 3e6]));
    const insPr = 'INSERT INTO products (id,title,description,icon,price,stock,active,created_at) VALUES (?,?,?,?,?,?,1,?)';
    [['Наклейки NextCode', 'Набор из 6 стикеров для ноутбука', '🏷️', 20, null], ['Кружка программиста', 'Керамическая кружка с логотипом', '☕', 60, 15], ['Футболка NextCode', 'Размеры S–XL, выдаём в академии', '👕', 150, 10], ['Мышка', 'Беспроводная мышка для ноутбука', '🖱️', 220, 5], ['Худи NextCode', 'Тёплое худи с логотипом', '🧥', 400, 3], ['Мастер-класс 1 на 1', '60 минут с наставником по твоему проекту', '🎓', 300, null]]
      .forEach(([title, d, icon, price, stock], i) => stmts.push([insPr, uid(), title, d, icon, price, stock, Date.now() - i]));

    const insA = 'INSERT OR IGNORE INTO attendance (id,student_id,group_id,date,status,reason,comment) VALUES (?,?,?,?,?,?,?)';
    let s = 11; const rnd = () => (s = (s * 9301 + 49297) % 233280) / 233280;
    const reasons = ['sick', 'excused', 'no_reason'];
    groups.forEach(g => {
      for (let k = 1; k <= 24; k++) {
        const date = addDays(t, -k);
        if (!g.days.includes(parse(date).getDay()) || date < g.start) continue;
        enr.filter(e => e.group === g).forEach(e => {
          if (e.student.status !== 'active' || e.joined > date) return;
          const r = rnd(); let status = 'present', reason = '', comment = '';
          if (r > 0.9) { status = 'absent'; reason = reasons[Math.floor(rnd() * 3)]; comment = reason === 'sick' ? 'Температура' : ''; }
          else if (r > 0.8) { status = 'late'; comment = '15 минут'; }
          stmts.push([insA, uid(), e.student.id, g.id, date, status, reason, comment]);
        });
      }
    });
  }
  await db.batch(stmts);
  return true;
}

module.exports = { seed };

if (require.main === module) {
  (async () => {
    const db = await openConfiguredDb();
    await ensureAdmin(db);
    const done = await seed(db, { force: process.argv.includes('--force') });
    console.log(done ? 'Демо-данные загружены.\nКабинет LMS: /lms — преподаватель aziz / teacher123, ученик javohir / student123' : 'База не пуста — ничего не изменено. Используйте: npm run seed -- --force');
    db.close();
  })().catch(e => { console.error(e.message || e); process.exit(1); });
}
