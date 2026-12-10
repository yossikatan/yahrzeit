// ===== נר זיכרון — הרשמה =====
import { registerUser, tryUserLogin, isAdmin, currentUser, initNavAuth } from './auth.js';

const form = document.getElementById('register-form');
const errEl = document.getElementById('register-error');
const okEl = document.getElementById('register-ok');

initNavAuth();

// Already logged in — send to personal area
if (isAdmin()) {
  window.location.replace('admin.html');
} else if (currentUser()) {
  window.location.replace('account.html');
}

form.addEventListener('submit', (e) => {
  e.preventDefault();
  errEl.textContent = '';
  okEl.textContent = '';

  const name = document.getElementById('r-name').value;
  const email = document.getElementById('r-email').value;
  const pass = document.getElementById('r-pass').value;
  const pass2 = document.getElementById('r-pass2').value;

  if (pass !== pass2) { errEl.textContent = 'הסיסמאות אינן תואמות.'; return; }

  const res = registerUser({ name, email, password: pass });
  if (res === 'ok') {
    // auto-login with name (or email) — tryUserLogin matches either
    tryUserLogin(name.trim(), pass);
    okEl.textContent = 'נרשמת בהצלחה! מעביר לאזור האישי…';
    setTimeout(() => { window.location.href = 'account.html'; }, 900);
  } else if (res === 'exists') {
    errEl.textContent = 'שם או אימייל כבר רשומים במערכת.';
  } else if (res === 'short') {
    errEl.textContent = 'יש למלא שם ולבחור סיסמה של 4 תווים לפחות.';
  } else {
    errEl.textContent = 'יש להזין שם.';
  }
});
