#!/bin/bash

cd "$(dirname "$0")/../"

# options of electron-vite
VITE_ARGS=()
# chromium refuses to run as root with sandbox (e.g. in the development container)
[ "$(id -u)" = "0" ] && VITE_ARGS+=(--noSandbox)

# options of electron
ELECTRON_ARGS=()
# show the window on the wayland desktop if available (electron defaults to X11)
[ -n "$WAYLAND_DISPLAY" ] && ELECTRON_ARGS+=(--ozone-platform=wayland)

npm run watch:electron -- "${VITE_ARGS[@]}" -- "${ELECTRON_ARGS[@]}"
