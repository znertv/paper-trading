#!/usr/bin/env bash
# Rebuild data.json from the trader dashboard script and push to GitHub Pages
# only when the numbers changed. Safe to run unattended.
set -euo pipefail

REPO_DIR="$(cd "$(dirname "$0")" && pwd)"
DATA_SCRIPT="/workspace/trader/paper/build_dashboard_data.py"
DATA_OUT="$REPO_DIR/data.json"
LOCK="$REPO_DIR/.publish.lock"
BRANCH="main"

exec 9>"$LOCK"
if ! flock -n 9; then
  echo "publish.sh is already running; exiting."
  exit 0
fi

if [[ ! -f "$DATA_SCRIPT" ]]; then
  echo "error: missing data script: $DATA_SCRIPT" >&2
  exit 1
fi

if [[ ! -d "$REPO_DIR/.git" ]]; then
  echo "error: $REPO_DIR is not a git repository" >&2
  exit 1
fi

cd "$REPO_DIR"

other_dirty="$(git status --porcelain --untracked-files=normal | awk '{print $NF}' | grep -vx 'data.json' || true)"
if [[ -n "$other_dirty" ]]; then
  echo "error: working tree has changes besides data.json; aborting so they are not overwritten:" >&2
  echo "$other_dirty" >&2
  exit 1
fi

# Leave data.json clean so a fast-forward pull can succeed; we replace it next.
if git ls-files --error-unmatch data.json >/dev/null 2>&1; then
  git checkout -- data.json
fi

git fetch origin
if git rev-parse --verify "origin/${BRANCH}" >/dev/null 2>&1; then
  git pull --ff-only origin "$BRANCH"
fi

tmp="$(mktemp)"
trap 'rm -f "$tmp"' EXIT

python3 "$DATA_SCRIPT" >"$tmp"

status="$(python3 - "$tmp" "$DATA_OUT" << 'PY'
import json, sys
from pathlib import Path

src, dest = Path(sys.argv[1]), Path(sys.argv[2])
try:
    data = json.loads(src.read_text())
except json.JSONDecodeError as exc:
    sys.stderr.write(f"error: data script did not print valid JSON: {exc}\n")
    sys.exit(1)

for key in ("headlines", "dailyRows", "trades"):
    if key not in data:
        sys.stderr.write(f"error: JSON is missing {key}\n")
        sys.exit(1)

formatted = json.dumps(data, indent=2, ensure_ascii=False) + "\n"
as_of = str(data.get("headlines", {}).get("asOf", "unknown"))

if dest.exists():
    try:
        old = json.loads(dest.read_text())
    except json.JSONDecodeError:
        old = object()
    if old == data:
        if dest.read_text() != formatted:
            dest.write_text(formatted)
            print("rewritten-same")
        else:
            print("unchanged")
        sys.exit(0)

dest.write_text(formatted)
print(f"updated:{as_of}")
PY
)"

echo "data.json ${status}"

if [[ "$status" == "unchanged" ]]; then
  echo "No data change; nothing to publish."
  exit 0
fi

# rewritten-same is formatting only; still commit if git sees a diff.
# updated:* is a real numbers change.

git add -- data.json
if git diff --cached --quiet; then
  echo "No staged change; nothing to publish."
  exit 0
fi

as_of="${status#updated:}"
if [[ "$status" == rewritten-same ]]; then
  message="Normalize paper-trading data.json formatting"
elif [[ "$status" == updated:* ]]; then
  message="Update paper-trading data (as of ${as_of})"
else
  message="Update paper-trading data"
fi

git -c user.name="Grok Bot" -c user.email="grok-bot@users.noreply.github.com" \
  commit -m "$message"

git push origin "HEAD:${BRANCH}"
echo "Published: $message"
