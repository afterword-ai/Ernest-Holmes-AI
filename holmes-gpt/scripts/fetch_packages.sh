#!/usr/bin/env bash
# Fetch the built author packages into the pack folders.
#
# The passage indexes live in afterword-ai/afterword-packs, which is private. The texts
# behind them are public domain; the cleaned and segmented index is the work, and it is
# large enough to make a public clone unpleasant. This repository ignores the files and
# pulls them in before a build, here and on production.
#
# Needs read access to that repository: the gh CLI signed in, or a deploy key, or
# AFTERWORD_PACKAGES_TOKEN in the environment for a CI or Docker build.
#
#   holmes-gpt/scripts/fetch_packages.sh
#
# Idempotent. Run it after a fresh clone and whenever the packages change.
set -euo pipefail

REPO="${AFTERWORD_PACKAGES_REPO:-afterword-ai/afterword-packs}"
REF="${AFTERWORD_PACKAGES_REF:-main}"
PACKS=(holmes hopkins eddy)

here="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
dest="$here/src/lib/server/packs"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT

if [[ -n "${AFTERWORD_PACKAGES_TOKEN:-}" ]]; then
  url="https://x-access-token:${AFTERWORD_PACKAGES_TOKEN}@github.com/${REPO}.git"
else
  url="git@github.com:${REPO}.git"
  if command -v gh >/dev/null 2>&1 && gh auth status >/dev/null 2>&1; then
    url="$(gh repo view "$REPO" --json url -q .url 2>/dev/null).git" || true
  fi
fi

echo "Fetching author packages from ${REPO}@${REF}"
git clone --quiet --depth 1 --branch "$REF" "$url" "$work/packages"

missing=0
for p in "${PACKS[@]}"; do
  src="$work/packages/$p/passages.jsonl"
  if [[ ! -f "$src" ]]; then
    echo "  missing: $p/passages.jsonl" >&2
    missing=1
    continue
  fi
  mkdir -p "$dest/$p"
  cp "$src" "$dest/$p/passages.jsonl"
  printf '  %-8s %s\n' "$p" "$(wc -l < "$dest/$p/passages.jsonl" | tr -d ' ') passages"
done

if [[ "$missing" -ne 0 ]]; then
  echo "One or more packages are missing. The build will fail rather than ship an empty pack." >&2
  exit 1
fi
