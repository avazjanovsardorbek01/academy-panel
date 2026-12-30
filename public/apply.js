/* Публичная страница заявки: список курсов и отправка. Весь текст с сервера вставляется через textContent (без innerHTML). */
(() => {
  'use strict';
  const $ = s => document.querySelector(s);
  const DAYS = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'], ORDER = [1, 2, 3, 4, 5, 6, 0];
  const money = n => new Intl.NumberFormat('ru-RU').format(Math.round(Number(n) || 0)).replace(/ /g, ' ') + ' сум';
  const fmtDate = iso => String(iso || '').split('-').reverse().join('.');
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  const digits = s => String(s || '').replace(/\D/g, '');

  const form = $('#applyForm'), box = $('#courses'), errBox = $('#formError'), btn = $('#submitBtn'), done = $('#done');
  let courses = [];

  function option(value, title, meta, price) {
    const label = el('label', 'course');
    const input = document.createElement('input');
    input.type = 'radio'; input.name = 'group_id'; input.value = value;
    label.appendChild(input);
    label.appendChild(el('span', 'dot'));
    const body = el('span', 'body');
    body.appendChild(el('span', 't', title));
    if (meta) body.appendChild(el('span', 'm', meta));
    label.appendChild(body);
    if (price !== undefined) {
      const p = el('span', 'p', money(price)); p.appendChild(el('small', '', 'в месяц')); label.appendChild(p);
    }
    return label;
  }

  function renderCourses(preselect) {
    box.replaceChildren();
    courses.forEach(c => {
      const days = ORDER.filter(d => (c.days || []).includes(d)).map(d => DAYS[d]).join(' · ');
      const meta = [c.teacher, days + ' · ' + c.time_start + '–' + c.time_end, c.start_date ? 'старт ' + fmtDate(c.start_date) : ''].filter(Boolean).join(' · ');
      box.appendChild(option(c.id, c.course || c.name, meta, c.price));
    });
    box.appendChild(option('', courses.length ? 'Пока не знаю, нужна консультация' : 'Нужна консультация', 'Подскажем, какой курс подойдёт'));
    const want = courses.some(c => c.id === preselect) ? preselect : '';
    const target = [...box.querySelectorAll('input')].find(i => i.value === want);
    if (target) target.checked = true;
  }

  async function loadCourses() {
    const preselect = new URLSearchParams(location.search).get('course') || '';
    try {
      const r = await fetch('/api/public/courses', { headers: { Accept: 'application/json' } });
      if (!r.ok) throw new Error('bad status');
      const d = await r.json();
      courses = Array.isArray(d.courses) ? d.courses : [];
      if (d.academy) { $('#academyName').textContent = d.academy; document.title = 'Запись на курс — ' + d.academy; }
    } catch (e) { courses = []; }
    renderCourses(preselect);
  }

  const showError = msg => { errBox.textContent = msg; errBox.hidden = false; errBox.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); };
  const clearError = () => { errBox.hidden = true; errBox.textContent = ''; };

  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (btn.disabled) return;
    clearError();
    const full_name = form.full_name.value.trim().replace(/\s+/g, ' '), phone = form.phone.value.trim();
    if (full_name.length < 3) return showError('Введите имя и фамилию (минимум 3 символа)'), form.full_name.focus();
    const d = digits(phone);
    if (d.length < 9 || d.length > 13 || !/^[\d\s()+\-]+$/.test(phone)) return showError('Введите корректный номер телефона, например +998 90 123 45 67'), form.phone.focus();
    const checked = box.querySelector('input:checked');
    const body = { full_name, phone, group_id: checked && checked.value ? checked.value : undefined, message: form.message.value.trim(), website: form.website.value };
    btn.disabled = true; btn.textContent = 'Отправляю…';
    try {
      let r;
      try { r = await fetch('/api/public/applications', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); }
      catch (netErr) { throw new Error('Нет связи с сервером. Проверьте интернет и попробуйте ещё раз'); }
      let data = null; try { data = await r.json(); } catch (parseErr) { /* пустой ответ */ }
      if (!r.ok) throw new Error((data && data.error) || 'Не удалось отправить заявку. Попробуйте позже');
      $('#doneText').textContent = 'Мы свяжемся с вами по номеру ' + phone + ' в ближайшее время.';
      form.hidden = true; done.hidden = false; window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (ex) { showError(ex.message); }
    finally { btn.disabled = false; btn.textContent = 'Отправить заявку'; }
  });

  $('#againBtn').addEventListener('click', () => {
    form.reset(); renderCourses(''); clearError();
    done.hidden = true; form.hidden = false; form.full_name.focus();
  });

  loadCourses();
})();
