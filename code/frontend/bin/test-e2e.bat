@ECHO OFF
setlocal

REM runs the end-to-end tests (requires a build of common, server and webapp, see bin\test-e2e.bat)
REM arguments are passed to playwright, e.g. "--project=firefox" or "tests/account.spec.ts"

REM change to frontend directory
CD /D "%~dp0/../"

REM use the R installation of the electron app (see install-r.bat), if available
if exist "resources\R\bin\Rscript.exe" set "DSUI_R_SCRIPT_PATH=%CD%\resources\R\bin\Rscript.exe"

REM download the playwright browsers (only once)
call npx playwright install chromium firefox || exit /b 1

call npm run e2e -- %*

endlocal
