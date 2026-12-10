// ===== נר זיכרון — ליבה משותפת (נתונים + חישובי תאריכים) =====
import { greg2abs, abs2greg } from './vendor/greg.js';
import { abs2hebrew, hebrew2abs, months, isLeapYear } from './vendor/hdateBase.js';
import { getYahrzeitHD } from './vendor/anniversary.js';

export const STORE_KEY = 'ner-zikaron-memorials-v1';

// ---------- Hebrew formatting ----------
const HMONTH = {
  [months.NISAN]: 'ניסן',
  [months.IYYAR]: 'אייר',
  [months.SIVAN]: 'סיון',
  [months.TAMUZ]: 'תמוז',
  [months.AV]: 'אב',
  [months.ELUL]: 'אלול',
  [months.TISHREI]: 'תשרי',
  [months.CHESHVAN]: 'חשון',
  [months.KISLEV]: 'כסלו',
  [months.TEVET]: 'טבת',
  [months.SHVAT]: 'שבט',
};

export function monthName(mm, yy) {
  if (mm === months.ADAR_II) return 'אדר ב׳';
  if (mm === months.ADAR_I) return isLeapYear(yy) ? 'אדר א׳' : 'אדר';
  return HMONTH[mm] || '';
}

const ONES = ['', 'א', 'ב', 'ג', 'ד', 'ה', 'ו', 'ז', 'ח', 'ט', 'י', 'יא', 'יב', 'יג', 'יד', 'טו', 'טז', 'יז', 'יח', 'יט', 'כ'];
const TENS = { 20: 'כ', 30: 'ל', 40: 'מ', 50: 'נ', 60: 'ס', 70: 'ע', 80: 'פ', 90: 'צ' };
const HUNDS = { 100: 'ק', 200: 'ר', 300: 'ש', 400: 'ת' };

export function toHebrewLetters(n) {
  n = ((n % 1000) + 1000) % 1000;
  if (n === 0) n = 1000;
  let s = '';
  for (const v of [400, 300, 200, 100, 90, 80, 70, 60, 50, 40, 30, 20]) {
    while (n >= v) { s += v >= 100 ? HUNDS[v] : TENS[v]; n -= v; }
  }
  if (n > 0) s += ONES[n];
  if (s.length > 1) s = s.slice(0, -1) + '״' + s.slice(-1);
  return s;
}

export function hebrewDateLabel({ yy, mm, dd }) {
  return `${toHebrewLetters(dd)} ב${monthName(mm, yy)} ${toHebrewLetters(yy)}`;
}

export function gregDateLabel(date) {
  return date.toLocaleDateString('he-IL', { day: 'numeric', month: 'long', year: 'numeric' });
}

// ---------- Date helpers ----------
export function parseISO(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}
export function toISO(date) {
  const p = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}`;
}

// ---------- Yahrzeit calculation ----------
export function nextYahrzeit(deathAbs) {
  const todayAbs = greg2abs(new Date());
  const deathYear = abs2hebrew(deathAbs).yy;
  const curYear = abs2hebrew(todayAbs).yy;
  for (let hyear = Math.max(curYear, deathYear + 1); hyear <= curYear + 2; hyear++) {
    const hd = getYahrzeitHD(hyear, deathAbs);
    if (!hd) continue;
    const abs = hebrew2abs(hd.yy, hd.mm, hd.dd);
    if (abs >= todayAbs) {
      return { date: abs2greg(abs), hebrew: hd, abs, daysUntil: abs - todayAbs };
    }
  }
  return null;
}

export function upcomingItems(memorials) {
  return memorials
    .map((m) => {
      try {
        const y = nextYahrzeit(greg2abs(parseISO(m.deathISO)));
        return y ? { m, y } : null;
      } catch { return null; }
    })
    .filter(Boolean)
    .sort((a, b) => a.y.daysUntil - b.y.daysUntil);
}

// ---------- Data store ----------
function seedMemorials() {
  return [
    { id: 'seed-1', name: 'ר׳ משה בן אברהם', deathISO: '1998-03-12', note: 'יקירנו ואהובנו. ייזכר ברכתו לעיל.', custom: false, lit: false },
    { id: 'seed-2', name: 'מרת שרה בת יצחק', deathISO: '2015-08-02', note: '', custom: false, lit: false },
    { id: 'seed-3', name: 'ר׳ יוסף בן דוד', deathISO: '2005-09-21', note: 'זכרתו ברוך תישאר לעד.', custom: false, lit: false },
    { id: 'seed-4', name: 'מרת חנה בת רחל', deathISO: '2020-11-30', note: '', custom: false, lit: false },
  ];
}

let memorials = [];

export function loadMemorials() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    memorials = raw ? JSON.parse(raw) : seedMemorials();
    if (!Array.isArray(memorials)) memorials = seedMemorials();
  } catch {
    memorials = seedMemorials();
  }
  if (memorials.length === 0 && localStorage.getItem(STORE_KEY) === null) saveMemorials();
}
export function saveMemorials() {
  localStorage.setItem(STORE_KEY, JSON.stringify(memorials));
}
export function getMemorials() { return memorials; }

export function addMemorial(data) {
  const m = {
    id: 'm-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
    name: data.name, deathISO: data.deathISO, note: data.note || '',
    custom: true, lit: false,
    owner: data.owner || null,
  };
  memorials.push(m);
  saveMemorials();
  return m;
}

export function updateMemorial(id, data) {
  const m = memorials.find((x) => x.id === id);
  if (!m) return null;
  m.name = data.name;
  m.deathISO = data.deathISO;
  m.note = data.note || '';
  saveMemorials();
  return m;
}

export function deleteMemorial(id) {
  const i = memorials.findIndex((x) => x.id === id);
  if (i === -1) return false;
  memorials.splice(i, 1);
  saveMemorials();
  return true;
}
