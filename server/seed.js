'use strict';
// Демо-данные: npm run seed            (только если база пуста)
//              npm run seed -- --force (очистить учеников/группы/оплаты и заполнить заново)
require('./env');
const crypto = require('crypto');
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
  const stmts = ['payments', 'attendance', 'enrollments', 'students', 'study_groups'].map(t => [`DELETE FROM ${t}`]);
  {
    const t = fmt(new Date()), cm = t.slice(0, 7), pm = prevMonth(cm), dow = new Date().getDay();
    const mkG = (name, course, teacher, days, ts, te, price, off) => ({ id: uid(), name, course, teacher, days, ts, te, price, start: addDays(t, off) });
    const groups = [
      mkG('Frontend-1', 'Frontend: HTML, CSS, JavaScript', 'Азиз Каримов', [1, 3, 5], '14:00', '16:00', 600000, -150),
      mkG('Python Start', 'Python для начинающих', 'Дилноза Юсупова', [2, 4, 6], '10:00', '12:00', 500000, -110),
      mkG('English B1', 'Английский язык, уровень B1', 'Мадина Рахимова', [...new Set([dow, (dow + 2) % 7, (dow + 4) % 7])].sort(), '17:00', '18:30', 400000, -90),
    ];
    const insG = 'INSERT INTO study_groups (id,name,course,teacher,days,time_start,time_end,price,start_date,status) VALUES (?,?,?,?,?,?,?,?,?,?)';
    groups.forEach(g => stmts.push([insG, g.id, g.name, g.course, g.teacher, JSON.stringify(g.days), g.ts, g.te, g.price, g.start, 'active']));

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
    console.log(done ? 'Демо-данные загружены.' : 'База не пуста — ничего не изменено. Используйте: npm run seed -- --force');
    db.close();
  })().catch(e => { console.error(e.message || e); process.exit(1); });
}
