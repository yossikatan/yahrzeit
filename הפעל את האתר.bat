@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo ============================================
echo   אתר נר זיכרון - ימי אזכרה לנפטרים
echo   השרת רץ בכתובת: http://localhost:8642
echo   סגור את החלון הזה כדי לעצור את השרת
echo ============================================
start "" http://localhost:8642
node server.js
pause
