// ===== נר זיכרון — לוגיקת עמודים =====
import {
  loadMemorials, getMemorials, addMemorial, deleteMemorial, saveMemorials,
  nextYahrzeit, upcomingItems, hebrewDateLabel, gregDateLabel,
  parseISO, toISO
} from './core.js';
import { greg2abs } from './vendor/greg.js';
import { abs2hebrew } from './vendor/hdateBase.js';
import { isAdmin, currentUser, canManage, initNavAuth } from './auth.js';

// ---------- Rendering helpers ----------
function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function candleSVG(lit) {
  return `<div class="mini-candle ${lit ? 'lit' : ''}" aria-hidden="true">
    <div class="flame"></div><div class="wick"></div><div class="body"></div>
  </div>`;
}

function daysLabel(daysUntil) {
  if (daysUntil === 0) return { text: 'היום!', cls: 'today' };
  if (daysUntil === 1) return { text: 'מחר', cls: '' };
  return { text: `בעוד ${daysUntil} ימים`, cls: '' };
}

function upcomingCardHTML({ m, y }) {
  const d = daysLabel(y.daysUntil);
  return `<article class="upcoming-card">
    <div class="upcoming-name">${escapeHtml(m.name)}</div>
    <div class="upcoming-date">${hebrewDateLabel(y.hebrew)}</div>
    <div class="upcoming-hebrew">יום אזכרה (${y.hebrew.yy})</div>
    <div class="upcoming-greg">${gregDateLabel(y.date)}</div>
    <span class="days-badge ${d.cls}">${d.text}</span>
  </article>`;
}

function renderUpcoming(container) {
  const limit = parseInt(container.dataset.limit || '0', 10);
  const days = parseInt(container.dataset.days || '0', 10);
  const onlyMine = container.hasAttribute('data-owner-only');

  // "My memorials" view: anonymous visitors get a login prompt instead.
  if (onlyMine && !isAdmin() && !currentUser()) {
    container.innerHTML = `<div class="upcoming-gate">
      <p class="empty">התחברו או הירשמו כדי לראות את ימי האזכרה שלכם.</p>
      <div class="hero-actions">
        <a class="btn btn-primary btn-small" href="login.html">התחברות</a>
        <a class="btn btn-ghost btn-small" href="register.html">הרשמה</a>
      </div>
    </div>`;
    return;
  }

  let mems = getMemorials();
  if (onlyMine && !isAdmin()) {
    const u = currentUser();
    mems = mems.filter((m) => m.owner === u);
  }
  let items = upcomingItems(mems);
  if (days > 0) items = items.filter((it) => it.y.daysUntil <= days);
  const shown = limit > 0 ? items.slice(0, limit) : items;

  if (!shown.length) {
    const msg = onlyMine
      ? (days > 0 ? 'אין לך אזכרות בשבוע הקרוב.' : 'אין לך אזכרות עדיין.')
      : 'אין עדיין אזכרות ברשימה.';
    container.innerHTML = `<p class="empty">${msg}</p>`;
    return;
  }
  container.innerHTML = shown.map(upcomingCardHTML).join('');
}

function renderMemorials(grid, search) {
  const q = (search.value || '').trim().toLowerCase();
  const onlyMine = grid.hasAttribute('data-owner-only');
  let list = getMemorials().filter((m) =>
    !q || m.name.toLowerCase().includes(q) || (m.note || '').toLowerCase().includes(q));
  if (onlyMine && !isAdmin()) {
    const u = currentUser();
    list = list.filter((m) => m.owner === u);
  }
  const empty = grid.parentElement.querySelector('.memorial-empty');

  if (empty) empty.hidden = list.length !== 0;

  grid.innerHTML = list.map((m) => {
    const deathAbs = greg2abs(parseISO(m.deathISO));
    const dh = abs2hebrew(deathAbs);
    const y = nextYahrzeit(deathAbs);
    const yText = y
      ? `${hebrewDateLabel(y.hebrew)} — ${gregDateLabel(y.date)} (${daysLabel(y.daysUntil).text})`
      : '—';
    const canEdit = canManage(m);
    const editPage = isAdmin() ? 'admin.html' : 'account.html';
    return `<article class="memorial-card ${m.lit ? 'lit' : ''}" data-id="${m.id}">
      <div class="memorial-top">
        <div>
          <h3 class="memorial-name">${escapeHtml(m.name)}</h3>
          <div class="memorial-death">
            נפטר/תה ${gregDateLabel(parseISO(m.deathISO))}
            <span class="hebrew">${hebrewDateLabel(dh)}</span>
            ${m.owner ? `<span class="memorial-owner">נוסף על ידי ${escapeHtml(m.owner)}</span>` : ''}
          </div>
        </div>
        <button class="candle-btn" data-action="candle" data-id="${m.id}" title="הדלקת נר נשמה">
          ${m.lit ? 'כבה נר' : 'הדלק נר'}
        </button>
      </div>
      ${m.note ? `<p class="memorial-note">${escapeHtml(m.note)}</p>` : ''}
      <div class="memorial-next">
        <span class="lbl">אזכרה הבאה:</span>
        ${yText}
      </div>
      <div class="memorial-actions">
        <div class="candle-wrap">${candleSVG(m.lit)}</div>
        ${canEdit ? `<a class="btn-danger" href="${editPage}?edit=${m.id}">ערוך</a>
        <button class="btn-danger" data-action="delete" data-id="${m.id}">הסר</button>` : ''}
      </div>
    </article>`;
  }).join('');
}

// ---------- Page init ----------
function init() {
  loadMemorials();
  initNavAuth();

  const upContainers = document.querySelectorAll('#upcoming-list');
  upContainers.forEach(renderUpcoming);

  const highlight = document.getElementById('next-highlight');
  if (highlight) {
    const first = upcomingItems(getMemorials())[0];
    highlight.innerHTML = first ? upcomingCardHTML(first) : '<p class="empty">אין עדיין אזכרות ברשימה.</p>';
  }

  const grid = document.getElementById('memorial-grid');
  const search = document.getElementById('memorial-search');
  if (grid && search) {
    const mineGate = document.getElementById('mine-gate');
    const mineContent = document.getElementById('mine-content');
    if (grid.hasAttribute('data-owner-only') && !isAdmin() && !currentUser()) {
      if (mineGate) mineGate.hidden = false;
      if (mineContent) mineContent.hidden = true;
      return;
    }
    if (mineContent) mineContent.hidden = false;
    renderMemorials(grid, search);
    search.addEventListener('input', () => renderMemorials(grid, search));

    grid.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-action="delete"]');
      if (!btn) return;
      const m = getMemorials().find((x) => x.id === btn.dataset.id);
      if (!m || !canManage(m)) return;
      if (confirm(`להסיר את האזכרה של ${m.name}?`)) {
        deleteMemorial(m.id);
        renderMemorials(grid, search);
        upContainers.forEach(renderUpcoming);
      }
    });

    // candle toggle (everyone)
    grid.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-action="candle"]');
      if (!btn) return;
      const m = getMemorials().find((x) => x.id === btn.dataset.id);
      if (!m) return;
      m.lit = !m.lit;
      saveMemorials();
      renderMemorials(grid, search);
    });
  }

  const form = document.getElementById('memorial-form');
  if (form) {
    const gate = document.getElementById('add-gate');
    if (!isAdmin() && !currentUser()) {
      if (gate) gate.hidden = false;
      return;
    }
    form.hidden = false;
    const formError = document.getElementById('form-error');
    const formOk = document.getElementById('form-ok');
    const todayISO = toISO(new Date());
    const dateInput = document.getElementById('f-date');
    if (dateInput) dateInput.max = todayISO;

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      formError.textContent = '';
      if (formOk) formOk.textContent = '';
      const name = document.getElementById('f-name').value.trim();
      const deathISO = document.getElementById('f-date').value;
      const note = document.getElementById('f-note').value.trim();

      if (!name) { formError.textContent = 'יש להזין שם.'; return; }
      if (!deathISO) { formError.textContent = 'יש לבחור תאריך פטירה.'; return; }
      if (deathISO > todayISO) { formError.textContent = 'תאריך הפטירה לא יכול להיות בעתיד.'; return; }

      addMemorial({ name, deathISO, note, owner: currentUser() });
      form.reset();
      if (formOk) {
        formOk.textContent = 'האזכרה נשמרה בהצלחה!';
        formOk.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    });
  }
}

init();
