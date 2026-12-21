#!/bin/bash
# Type gate: electron tsc must be clean; svelte-check must add no new errors vs the upstream baseline.
# "declared but never read" errors are reported separately (allowed while UI-only removals are pending code deletion).
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"; cd "$ROOT"
export LC_ALL=C
TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
BASE=tools/dev/svelte-baseline.txt
fail=0
npx tsc --noEmit --p config/typescript/tsconfig.electron.json || fail=1
# keep only the first line of each message: svelte-check sometimes appends an explanation line, sometimes not
norm() { grep " ERROR " | sed -E 's/^[0-9]+ ERROR //; s/" [0-9]+:[0-9]+ "/" "/; s/\\n.*"$/"/' | sort -u; }
npx svelte-check --threshold error --output machine > "$TMP/raw.txt" 2>/dev/null
# svelte-check must have run to completion (machine format ends with a COMPLETED line), otherwise fail
if ! grep -q " COMPLETED " "$TMP/raw.txt"; then echo "svelte-check did not complete (no COMPLETED line)"; echo "CHECK FAIL"; exit 1; fi
norm < "$TMP/raw.txt" > "$TMP/now.txt"
if [ "$1" = "--update-baseline" ]; then cp "$TMP/now.txt" "$BASE"; echo "baseline updated"; exit 0; fi
if [ ! -r "$BASE" ]; then echo "baseline file missing or unreadable: $BASE"; echo "CHECK FAIL"; exit 1; fi
new=$(comm -13 "$BASE" "$TMP/now.txt"); if [ $? -ne 0 ]; then echo "comm failed"; echo "CHECK FAIL"; exit 1; fi
real=$(echo "$new" | grep -v "is declared but its value is never read" | grep -v '^$')
unused=$(echo "$new" | grep -c "is declared but its value is never read")
echo "new unused-symbol errors: $unused"
if [ -n "$real" ]; then echo "NEW svelte-check errors:"; echo "$real"; fail=1; fi
[ $fail = 0 ] && echo "CHECK PASS" || echo "CHECK FAIL"
exit $fail
