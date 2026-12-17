@echo off
rem Mise en ligne en un double-clic : enregistre les changements et les envoie sur GitHub.
rem GitHub publie la version de test (GitHub Pages) puis copie le depot sur La Forge (groupe N EPS).
rem Penser avant a augmenter « version » (activite.js). Le cache hors ligne (sw-commun.js) se met a jour tout seul.
cd /d "%~dp0"
if not exist ".github\workflows" mkdir ".github\workflows"
copy /Y "deploiement\forge.yml" ".github\workflows\forge.yml" >nul
copy /Y "deploiement\pages.yml" ".github\workflows\pages.yml" >nul
copy /Y "deploiement\modules.yml" ".github\workflows\modules.yml" >nul
where node >nul 2>nul && node outils\synchro-modules.js --sans-telechargement
for /f "tokens=2 delims='" %%v in ('findstr /r /c:"version: '" activite.js') do set VER=%%v
git add -A
git commit -m "v%VER%"
git push
pause
