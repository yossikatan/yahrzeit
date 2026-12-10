// ===== נר זיכרון — אימות (צד לקוח) =====
const SESSION_KEY = 'nz-admin-session';
const USER_SESSION_KEY = 'nz-user-session';
const PASS_KEY = 'nz-admin-pass';
const USERS_KEY = 'nz-users';
const ADMIN_USER = 'admin';
const DEFAULT_PASS = 'admin123';

function hash(s) {
  let h = 5381;
  const str = String(s);
  for (let i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) >>> 0;
  return 'h' + h.toString(36);
}

// ---------- Admin ----------
export function getPassHash() {
  let h = localStorage.getItem(PASS_KEY);
  if (!h) {
    h = hash(DEFAULT_PASS);
    localStorage.setItem(PASS_KEY, h);
  }
  return h;
}

export function isAdmin() {
  return localStorage.getItem(SESSION_KEY) === '1';
}

export function tryAdminLogin(username, password) {
  if (String(username).trim().toLowerCase() !== ADMIN_USER) return false;
  if (hash(password) !== getPassHash()) return false;
  localStorage.setItem(SESSION_KEY, '1');
  return true;
}

export function logoutAdmin() {
  localStorage.removeItem(SESSION_KEY);
}

export function changePassword(oldPass, newPass) {
  if (hash(oldPass) !== getPassHash()) return 'wrong';
  if (!newPass || String(newPass).length < 4) return 'short';
  localStorage.setItem(PASS_KEY, hash(newPass));
  return 'ok';
}

// ---------- Registered users ----------
function loadUsers() {
  try {
    const raw = localStorage.getItem(USERS_KEY);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr : [];
  } catch { return []; }
}
function saveUsers(users) {
  localStorage.setItem(USERS_KEY, JSON.stringify(users));
}

export function registerUser({ name, email, password }) {
  const users = loadUsers();
  const uname = String(name).trim();
  const uemail = String(email || '').trim().toLowerCase();
  if (!uname) return 'noname';
  if (String(password).length < 4) return 'short';
  const exists = users.some((u) =>
    u.name === uname || (uemail && u.email === uemail));
  if (exists) return 'exists';
  users.push({ name: uname, email: uemail, passHash: hash(password), createdAt: Date.now() });
  saveUsers(users);
  return 'ok';
}

export function tryUserLogin(loginId, password) {
  const users = loadUsers();
  const id = String(loginId).trim().toLowerCase();
  const u = users.find((x) =>
    x.name.toLowerCase() === id || (x.email && x.email === id));
  if (!u || u.passHash !== hash(password)) return null;
  localStorage.setItem(USER_SESSION_KEY, u.name);
  return u;
}

export function currentUser() {
  return localStorage.getItem(USER_SESSION_KEY) || null;
}

export function isUser() {
  return currentUser() !== null;
}

export function logoutUser() {
  localStorage.removeItem(USER_SESSION_KEY);
}

// ---------- Admin: user management ----------
export function listUsers() {
  return loadUsers().map((u) => ({ name: u.name, email: u.email, createdAt: u.createdAt }));
}

export function deleteUser(name) {
  const users = loadUsers();
  const i = users.findIndex((u) => u.name === name);
  if (i === -1) return false;
  users.splice(i, 1);
  saveUsers(users);
  if (currentUser() === name) logoutUser();
  return true;
}

export function resetUserPassword(name, newPass) {
  const users = loadUsers();
  const u = users.find((x) => x.name === name);
  if (!u || String(newPass).length < 4) return false;
  u.passHash = hash(newPass);
  saveUsers(users);
  return true;
}

export function logoutAll() {
  logoutAdmin();
  logoutUser();
}

// Admin can manage everything; a registered user only memorials they own.
export function canManage(memorial) {
  if (isAdmin()) return true;
  const u = currentUser();
  return !!u && memorial.owner === u;
}

// ---------- Nav ----------
export function initNavAuth() {
  document.querySelectorAll('.nav-auth').forEach((a) => {
    if (isAdmin()) {
      a.href = 'admin.html';
      a.textContent = 'אזור ניהול';
    } else if (currentUser()) {
      a.href = 'account.html';
      a.textContent = 'האזור האישי';
    } else {
      a.href = 'login.html';
      a.textContent = 'התחברות';
    }
  });
  document.querySelectorAll('.nav-register').forEach((a) => {
    a.hidden = isAdmin() || isUser();
  });
  document.querySelectorAll('.nav-add').forEach((a) => {
    a.hidden = !(isAdmin() || isUser());
  });
  document.querySelectorAll('.nav-mine').forEach((a) => {
    a.hidden = !(isAdmin() || isUser());
  });
}
