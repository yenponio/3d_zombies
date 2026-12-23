@echo off
rem Builds the game if needed, starts the local server and opens the browser.
cd /d "%~dp0"
if not exist node_modules ( call npm install )
if not exist dist\index.html ( call npm run build )
start "" http://localhost:8080
node serve.js 8080
