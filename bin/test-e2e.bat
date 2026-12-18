@ECHO OFF
setlocal

REM builds the app and runs the end-to-end tests in Chromium and Firefox
REM arguments are passed to playwright, e.g. "--project=firefox" or "tests/account.spec.ts"

REM change to root directory
CD /D "%~dp0/../"

call bin\build.bat || exit /b 1
call code\frontend\bin\test-e2e.bat %*

endlocal
