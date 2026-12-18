#!/bin/bash

# runs the end-to-end tests (requires a build of common, server and webapp, see bin/test-e2e.sh)
# arguments are passed to playwright, e.g. "--project=firefox" or "tests/account.spec.ts"

cd "$(dirname "$0")/../"

# download the playwright browsers (only once)
npx playwright install chromium firefox || exit 1

npm run e2e -- "$@"
