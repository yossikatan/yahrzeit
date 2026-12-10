// ===== נר זיכרון — התחברות (מנהל או משתמש רשום) =====
import {
  tryAdminLogin, tryUserLogin, isAdmin, currentUser, initNavAuth
} from './auth.js';

const form = document.getElementById('login-form');
const errEl = document.getElementById('login-error');

initNavAuth();

if (isAdmin()) {
  window.location.replace('admin.html');
} else if (currentUser()) {
  window.location.replace('account.html');
}

form.addEventListener('submit', (e) => {
  e.preventDefault();
  errEl.textContent = '';
  const user = document.getElementById('l-user').value;
  const pass = document.getElementById('l-pass').value;

  if (tryAdminLogin(user, pass)) {
    window.location.href = 'admin.html';
  } else if (tryUserLogin(user, pass)) {
    window.location.href = 'account.html';
  } else {
    errEl.textContent = 'פרטי התחברות שגויים.';
  }
});
