@echo off
setlocal
set "NODE_EXE=%~dp0..\..\node\node.exe"
if not exist "%NODE_EXE%" set "NODE_EXE=node"
"%NODE_EXE%" "%~dp0serve-avos-tv.mjs"
