@echo off
title Ruta Cliente - Servidor local
cd /d "%~dp0"
echo Iniciando Ruta Cliente...
echo Carpeta: %cd%
echo.
start "" "http://localhost:4173/index.html?v=13-cloud"
where py >nul 2>nul
if %errorlevel%==0 (
  py -m http.server 4173
  goto fin
)
where python >nul 2>nul
if %errorlevel%==0 (
  python -m http.server 4173
  goto fin
)
echo.
echo ERROR: No encontre Python instalado o disponible en PATH.
echo Instala Python o avisame para buscar otra forma de ejecutarla.
pause
:fin
