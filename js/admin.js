// ===== נר זיכרון — פאנל ניהול (מנהל = עריכה/מחיקה בלבד, משתמש = גם הוספה של שלו) =====
import {
  loadMemorials, getMemorials, addMemorial, updateMemorial, deleteMemorial,
  hebrewDateLabel, gregDateLabel, nextYahrzeit, parseISO, toISO
} from './core.js';
import { greg2abs } from './vendor/greg.js';
import {
  isAdmin, currentUser, canManage, logoutAll, changePassword, initNavAuth,
  listUsers, deleteUser, resetUserPassword
} from './auth.js';

const gate = document.getElementById('admin-gate');
const panel = document.getElementById('admin-panel');
const admin = isAdmin();
const user = currentUser();

initNavAuth();

if (!admin && !user) {
  gate.hidden = false;
} else {
  panel.hidden = false;
  initPanel();
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function visibleMemorials() {
  const list = getMemorials();
  return admin ? list : list.filter((m) => m.owner === user);
}

function initPanel() {
  loadMemorials();

  const listEl = document.getElementById('admin-list');
  const emptyEl = document.getElementById('admin-empty');
  const form = document.getElementById('admin-form');
  const formWrap = document.getElementById('edit-form-wrap');
  const formTitle = document.getElementById('admin-form-title');
  const submitBtn = document.getElementById('a-submit');
  const cancelBtn = document.getElementById('a-cancel');
  const idInput = document.getElementById('a-id');
  const todayISO = toISO(new Date());
  document.getElementById('a-date').max = todayISO;

  // Admin edits only; registered users may also add their own memorials here.
  const allowAdd = !admin;

  // Role-based labels
  panel.querySelector('.admin-head .page-title').textContent =
    admin ? 'אזור ניהול' : `האזור האישי — ${user}`;
  const memTitle = document.getElementById('memorials-title');
  if (memTitle) memTitle.textContent = admin ? 'ניהול אזכרות' : 'האזכרות שלי';
  document.getElementById('logout-btn').textContent = admin ? 'התנתקות' : 'יציאה';

  // Tabs (admin only)
  const tabs = document.getElementById('admin-tabs');
  if (tabs) {
    if (admin) {
      tabs.addEventListener('click', (e) => {
        const btn = e.target.closest('.admin-tab');
        if (!btn) return;
        tabs.querySelectorAll('.admin-tab').forEach((t) => t.classList.toggle('active', t === btn));
        ['memorials', 'users', 'security'].forEach((name) => {
          const pane = document.getElementById('pane-' + name);
          if (pane) pane.hidden = pane.id !== 'pane-' + btn.dataset.tab;
        });
      });
    } else {
      tabs.hidden = true;
    }
  }

  // Form visibility: users see it for add+edit; admin only when editing.
  if (formWrap && allowAdd) formWrap.hidden = false;

  function renderList() {
    const list = visibleMemorials();
    emptyEl.hidden = list.length !== 0;
    listEl.innerHTML = list.map((m) => {
      const deathAbs = greg2abs(parseISO(m.deathISO));
      const y = nextYahrzeit(deathAbs);
      const yText = y
        ? `${hebrewDateLabel(y.hebrew)} (${gregDateLabel(y.date)})`
        : '—';
      const ownerTag = admin && m.owner ? ` · בעלים: ${escapeHtml(m.owner)}` : '';
      return `<div class="admin-row" data-id="${m.id}">
        <div class="admin-row-info">
          <div class="admin-row-name">${escapeHtml(m.name)}</div>
          <div class="admin-row-meta">
            פטירה: ${gregDateLabel(parseISO(m.deathISO))} · אזכרה הבאה: ${yText}${ownerTag}
          </div>
          ${m.note ? `<div class="admin-row-note">${escapeHtml(m.note)}</div>` : ''}
        </div>
        <div class="admin-row-actions">
          <button class="btn-danger" data-edit="${m.id}">ערוך</button>
          <button class="btn-danger" data-del="${m.id}">מחק</button>
        </div>
      </div>`;
    }).join('');
  }

  function resetForm() {
    form.reset();
    idInput.value = '';
    formTitle.textContent = 'הוספת אזכרה חדשה';
    submitBtn.textContent = 'שמור';
    cancelBtn.textContent = 'ביטול';
    if (formWrap && !allowAdd) formWrap.hidden = true;
  }

  function startEdit(id) {
    const m = getMemorials().find((x) => x.id === id);
    if (!m || !canManage(m)) return;
    if (formWrap) formWrap.hidden = false;
    idInput.value = m.id;
    document.getElementById('a-name').value = m.name;
    document.getElementById('a-date').value = m.deathISO;
    document.getElementById('a-note').value = m.note || '';
    formTitle.textContent = 'עריכת אזכרה';
    submitBtn.textContent = 'שמור שינויים';
    cancelBtn.textContent = 'ביטול עריכה';
    form.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  listEl.addEventListener('click', (e) => {
    const editBtn = e.target.closest('[data-edit]');
    const delBtn = e.target.closest('[data-del]');
    if (editBtn) startEdit(editBtn.dataset.edit);
    if (delBtn) {
      const m = getMemorials().find((x) => x.id === delBtn.dataset.del);
      if (m && canManage(m) && confirm(`למחוק את האזכרה של ${m.name}?`)) {
        deleteMemorial(m.id);
        if (idInput.value === m.id) resetForm();
        renderList();
      }
    }
  });

  cancelBtn.addEventListener('click', resetForm);

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const errEl = document.getElementById('admin-form-error');
    const okEl = document.getElementById('admin-form-ok');
    errEl.textContent = '';
    okEl.textContent = '';

    const name = document.getElementById('a-name').value.trim();
    const deathISO = document.getElementById('a-date').value;
    const note = document.getElementById('a-note').value.trim();
    const editId = idInput.value;

    if (!editId && !allowAdd) return; // admin cannot add from the panel
    if (!name) { errEl.textContent = 'יש להזין שם.'; return; }
    if (!deathISO) { errEl.textContent = 'יש לבחור תאריך פטירה.'; return; }
    if (deathISO > todayISO) { errEl.textContent = 'תאריך הפטירה לא יכול להיות בעתיד.'; return; }

    if (editId) {
      updateMemorial(editId, { name, deathISO, note });
      okEl.textContent = 'האזכרה עודכנה.';
      resetForm();
    } else {
      addMemorial({ name, deathISO, note, owner: user });
      okEl.textContent = 'האזכרה נוספה.';
      form.reset();
    }
    renderList();
  });

  // ----- User management (admin only) -----
  function initUsersSection() {
    const usersListEl = document.getElementById('users-list');
    const usersEmptyEl = document.getElementById('users-empty');

    function renderUsers() {
      const users = listUsers();
      const memorials = getMemorials();
      usersEmptyEl.hidden = users.length !== 0;
      usersListEl.innerHTML = users.map((u) => {
        const count = memorials.filter((m) => m.owner === u.name).length;
        const joined = u.createdAt
          ? new Date(u.createdAt).toLocaleDateString('he-IL')
          : '—';
        return `<div class="admin-row" data-user="${escapeHtml(u.name)}">
          <div class="admin-row-info">
            <div class="admin-row-name">${escapeHtml(u.name)}</div>
            <div class="admin-row-meta">
              ${u.email ? escapeHtml(u.email) + ' · ' : ''}הצטרף: ${joined} · אזכרות: ${count}
            </div>
          </div>
          <div class="admin-row-actions">
            <button class="btn-danger" data-u-reset>איפוס סיסמה</button>
            <button class="btn-danger" data-u-del>מחק משתמש</button>
          </div>
        </div>`;
      }).join('');
    }

    usersListEl.addEventListener('click', (e) => {
      const row = e.target.closest('.admin-row');
      if (!row) return;
      const uname = row.dataset.user;
      if (e.target.closest('[data-u-reset]')) {
        const np = prompt(`סיסמה חדשה עבור ${uname} (מינימום 4 תווים):`);
        if (np === null) return;
        if (resetUserPassword(uname, np)) {
          alert('הסיסמה עודכנה.');
        } else {
          alert('הסיסמה חייבת להכיל לפחות 4 תווים.');
        }
      } else if (e.target.closest('[data-u-del]')) {
        const count = getMemorials().filter((m) => m.owner === uname).length;
        const extra = count ? ` שים לב: ${count} האזכרות שלו יישארו באתר.` : '';
        if (confirm(`למחוק את המשתמש ${uname}?${extra}`)) {
          deleteUser(uname);
          renderList();
          renderUsers();
        }
      }
    });

    renderUsers();
  }
  if (admin) initUsersSection();

  const passForm = document.getElementById('pass-form');
  if (passForm && admin) {
    passForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const errEl = document.getElementById('pass-error');
      const okEl = document.getElementById('pass-ok');
      errEl.textContent = '';
      okEl.textContent = '';
      const oldPass = document.getElementById('p-old').value;
      const newPass = document.getElementById('p-new').value;
      const res = changePassword(oldPass, newPass);
      if (res === 'ok') {
        okEl.textContent = 'הסיסמה עודכנה.';
        e.target.reset();
      } else if (res === 'wrong') {
        errEl.textContent = 'הסיסמה הנוכחית שגויה.';
      } else {
        errEl.textContent = 'הסיסמה החדשה חייבת להכיל לפחות 4 תווים.';
      }
    });
  }

  document.getElementById('logout-btn').addEventListener('click', () => {
    logoutAll();
    location.href = 'index.html';
  });

  const editParam = new URLSearchParams(location.search).get('edit');
  if (editParam) startEdit(editParam);

  if (allowAdd) resetForm();
  renderList();
}
