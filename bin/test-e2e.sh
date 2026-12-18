#!/bin/bash

# builds the app and runs the end-to-end tests in Chromium and Firefox
# arguments are passed to playwright, e.g. "--project=firefox" or "tests/account.spec.ts"

cd "$(dirname "$0")/../"

bash bin/build.sh || exit 1
bash code/frontend/bin/test-e2e.sh "$@"
