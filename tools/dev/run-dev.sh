#!/bin/bash
# Start the app in dev mode with an isolated data folder (never touches ~/Documents).
# usage: tools/dev/run-dev.sh [--fresh]   (--fresh wipes the isolated data = first-run state)
# ELECTRON_EXTRA_ARGS="--use-fake-device-for-media-stream --use-fake-ui-for-media-stream" gives a fake camera (dev only).
# Then drive it with: node tools/dev/cdp.mjs '<js expression>' [screenshot.png]
set -e
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"; cd "$ROOT"
DEV="${OLLIM_DEV_DIR:-/tmp/ollim-dev}"
APP="$ROOT/node_modules/electron/dist/Electron.app/Contents/MacOS/Electron"
pkill -f "$APP" 2>/dev/null || true
# wait until the old app has really exited: it saves on quit and would rewrite the data we are about to wipe
for i in $(seq 1 20); do pgrep -f "$APP" > /dev/null || break; sleep 0.5; done
pkill -9 -f "$APP" 2>/dev/null || true
[ "$1" = "--fresh" ] && rm -rf "$DEV/store" "$DEV/data"
mkdir -p "$DEV/store" "$DEV/data"
[ -f "$DEV/store/config.json" ] || echo "{\"dataPath\":\"$DEV/data\"}" > "$DEV/store/config.json"
export NODE_ENV=development
if ! curl -s -o /dev/null -m 2 http://localhost:3000/; then
    node scripts/preBuild.js
    (npx vite > "$DEV/vite.log" 2>&1 &)
    (node scripts/vite/watchServers.js > "$DEV/servers.log" 2>&1 &)
    sleep 8
fi
npx tsc --p config/typescript/tsconfig.electron.json
node scripts/electronDevPostBuild.js
(FS_MOCK_STORE_PATH="$DEV/store" nohup npx electron . --remote-debugging-port=9333 ${ELECTRON_EXTRA_ARGS:-} > "$DEV/electron.log" 2>&1 &)
for i in $(seq 1 30); do curl -s -m 2 http://127.0.0.1:9333/json/list | grep -q localhost:3000 && break; sleep 1; done
sleep 6
echo "app running; logs in $DEV"
