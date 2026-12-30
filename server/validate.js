'use strict';

class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
const bad = (msg, status = 400) => { throw new HttpError(status, msg); };

/** Сегодняшняя дата YYYY-MM-DD по часовому поясу академии (APP_TZ, по умолчанию Asia/Tashkent). offset — смещение в днях. */
function today(offset = 0) {
  const tz = process.env.APP_TZ || 'Asia/Tashkent';
  return new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' })
    .format(new Date(Date.now() + offset * 86400000));
}
const digits = s => String(s || '').replace(/\D/g, '');

const STUDENT_STATUS = ['active', 'frozen', 'left', 'archived'];
const GROUP_STATUS = ['active', 'closed'];
const ATT_STATUS = ['present', 'late', 'absent'];
const REASONS = ['sick', 'excused', 'no_reason', 'other'];
const METHODS = ['cash', 'card', 'transfer'];
const APP_STATUS = ['new', 'contacted', 'enrolled', 'rejected'];

const v = {
  text(x, label, { min = 0, max = 200, required = false } = {}) {
    if (x === undefined || x === null) x = '';
    if (typeof x !== 'string') bad(`${label}: неверный формат`);
    x = x.trim();
    if (required && !x) bad(`${label}: обязательное поле`);
    if (x && x.length < min) bad(`${label}: минимум ${min} символа(ов)`);
    if (x.length > max) bad(`${label}: максимум ${max} символов`);
    return x;
  },
  name(x, label, opts = {}) {
    return v.text(typeof x === 'string' ? x.replace(/\s+/g, ' ') : x, label, { min: 2, max: 120, required: true, ...opts });
  },
  phone(x, label, required) {
    const s = v.text(x, label, { max: 25, required });
    if (!s) return '';
    const d = digits(s);
    if (d.length < 9 || d.length > 13 || !/^[\d\s()+\-]+$/.test(s)) bad(`${label}: введите корректный номер`);
    return s;
  },
  date(x, label, { required = false, max } = {}) {
    if (x === undefined || x === null || x === '') { if (required) bad(`${label}: обязательное поле`); return ''; }
    if (typeof x !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(x) || new Date(x + 'T00:00:00Z').toISOString().slice(0, 10) !== x) bad(`${label}: неверная дата`);
    if (max && x > max) bad(`${label}: дата не может быть в будущем`);
    return x;
  },
  month(x, label) {
    if (typeof x !== 'string' || !/^\d{4}-(0[1-9]|1[0-2])$/.test(x)) bad(`${label}: формат ГГГГ-ММ`);
    return x;
  },
  time(x, label) {
    if (typeof x !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(x)) bad(`${label}: формат ЧЧ:ММ`);
    return x;
  },
  int(x, label, { min = 0, max = 1e10 } = {}) {
    const n = typeof x === 'string' && x.trim() !== '' ? Number(x) : x;
    if (typeof n !== 'number' || !Number.isFinite(n) || !Number.isInteger(Math.round(n))) bad(`${label}: введите число`);
    const r = Math.round(n);
    if (r < min || r > max) bad(`${label}: допустимо от ${min} до ${max}`);
    return r;
  },
  oneOf(x, list, label) {
    if (!list.includes(x)) bad(`${label}: недопустимое значение`);
    return x;
  },
  id(x, label = 'Идентификатор') {
    if (typeof x !== 'string' || !x || x.length > 64) bad(`${label}: не указан`);
    return x;
  },
};

module.exports = { HttpError, bad, v, today, digits, STUDENT_STATUS, GROUP_STATUS, ATT_STATUS, REASONS, METHODS, APP_STATUS };
