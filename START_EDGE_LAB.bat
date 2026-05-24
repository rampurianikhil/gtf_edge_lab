@echo off
title GTF Edge Lab
cd /d "%~dp0"
powershell -ExecutionPolicy Bypass -File "%~dp0start_edge_lab.ps1"
pause
