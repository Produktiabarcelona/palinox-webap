@echo off
chcp 65001 >nul
title Showroom PALINOX - servidor
cd /d "%~dp0"
echo.
echo  Showroom PALINOX
echo  ----------------
echo  En este PC:      http://localhost:8080
echo  Desde el movil (misma wifi): http://IP-DEL-PC:8080
echo  IP de este PC:
ipconfig | findstr /c:"IPv4"
echo.
echo  Deja esta ventana abierta mientras uses la web. Cierrala para apagarla.
echo.
start "" http://localhost:8080
python herramientas/servidor.py 8080
if errorlevel 1 (
  echo.
  echo  No se pudo iniciar. Comprueba que Python esta instalado o que el puerto 8080 no esta en uso.
  pause
)
