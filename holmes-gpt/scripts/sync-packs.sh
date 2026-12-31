#!/usr/bin/env bash
# Put the teacher passage indexes where the app can read them.
#
# They are not in this repository. The texts behind them are public domain; the
# cleaning, page recovery, exclusions and provenance are the work, and they live
# in afterword-ai/new-thought-research (private). The built indexes are
# published to afterword-ai/afterword-packs (private), which is what production
# pulls.
#
#   ./scripts/sync-packs.sh            # fetch the published indexes (needs gh)
#   ./scripts/sync-packs.sh --build    # rebuild them from a local research checkout
#
# --build is for whoever is working on a corpus: it is the step that produces
# what the other mode downloads. Build, check the result, then publish.
#
# The app runs without any of this: a teacher with no index answers without
# quoting and says so in the boot log. See docs/PACKS.md.

set -euo pipefail

APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PACKS_DIR="${PACKS_DIR:-$APP_DIR/packs}"
PACKAGES_REPO="${AFTERWORD_PACKAGES_REPO:-afterword-ai/afterword-packs}"
PACKAGES_REF="${AFTERWORD_PACKAGES_REF:-main}"
RESEARCH_REPO="${RESEARCH_REPO:-$HOME/Sites/new-thought-research}"
HOLMES_CORPUS="${HOLMES_CORPUS:-$RESEARCH_REPO/people/ernest-holmes/sources/clean}"
EMERSON_CORPUS="${EMERSON_CORPUS:-$RESEARCH_REPO/people/ralph-waldo-emerson/sources}"
TROWARD_CORPUS="${TROWARD_CORPUS:-$RESEARCH_REPO/people/thomas-troward/sources}"

PACK_IDS=(holmes hopkins eddy emerson troward)

report() {
  local id path lines
  for id in "${PACK_IDS[@]}"; do
    path="$PACKS_DIR/$id/passages.jsonl"
    if [[ -f "$path" ]]; then
      lines="$(wc -l < "$path" | tr -d ' ')"
      printf '%-10s %7s passages  %s\n' "$id" "$lines" \
        "$(shasum -a 256 "$path" | cut -c1-12)"
    else
      printf '%-10s %7s\n' "$id" "missing"
    fi
  done
}

# ---------------------------------------------------------------- fetch mode

fetch_published() {
  command -v gh >/dev/null 2>&1 || {
    echo "gh is not installed, and $PACKAGES_REPO is private." >&2
    echo "Install the GitHub CLI and sign in, or use --build." >&2
    exit 1
  }

  local work
  work="$(mktemp -d)"
  trap 'rm -rf "$work"' RETURN

  echo "Fetching $PACKAGES_REPO@$PACKAGES_REF"
  if ! gh api "repos/$PACKAGES_REPO/tarball/$PACKAGES_REF" > "$work/packs.tar.gz" 2>"$work/err"; then
    echo "Could not fetch $PACKAGES_REPO:" >&2
    sed 's/^/  /' "$work/err" >&2
    echo "You need read access to it. Use --build if you have the corpora instead." >&2
    exit 1
  fi

  tar -xzf "$work/packs.tar.gz" -C "$work"
  local root
  root="$(find "$work" -maxdepth 1 -type d -name 'afterword-ai-*' | head -1)"
  [[ -n "$root" ]] || { echo "Unexpected archive layout from $PACKAGES_REPO" >&2; exit 1; }

  local id src
  for id in "${PACK_IDS[@]}"; do
    src="$root/$id/passages.jsonl"
    if [[ -f "$src" ]]; then
      mkdir -p "$PACKS_DIR/$id"
      cp "$src" "$PACKS_DIR/$id/passages.jsonl"
    else
      echo "  $id: not published yet" >&2
    fi
  done
}

# ---------------------------------------------------------------- build mode
#
# Three packs, three paths in, because the pipelines grew at different times:
#
#   eddy     the research repo already writes this app's record shape, so copy
#   hopkins  her index predates that shape; build_passages.py renames the fields
#   holmes   built here, because his index predates the research repo's builder.
#            His texts now live there like everyone else's.
#   emerson  built here from the research repo's cleaned volumes and manifest.
#   troward  the same, with his own walker: his scans carry no page numbers
#            and the verse in them is other people's.

build_local() {
  [[ -d "$RESEARCH_REPO" ]] || {
    echo "No research repo at $RESEARCH_REPO." >&2
    echo "Clone afterword-ai/new-thought-research, or set RESEARCH_REPO." >&2
    exit 1
  }

  local eddy_src="$RESEARCH_REPO/people/mary-baker-eddy/corpus/passages.jsonl"
  if [[ -f "$eddy_src" ]]; then
    mkdir -p "$PACKS_DIR/eddy"
    cp "$eddy_src" "$PACKS_DIR/eddy/passages.jsonl"
  else
    echo "  eddy: no $eddy_src — build it in the research repo first" >&2
  fi

  local hopkins_src="$RESEARCH_REPO/people/emma-curtis-hopkins/corpus/passages.jsonl"
  if [[ -f "$hopkins_src" ]]; then
    HOPKINS_INDEX="$hopkins_src" PACKS_DIR="$PACKS_DIR" \
      python3 "$APP_DIR/scripts/build_passages.py" hopkins >/dev/null
  else
    echo "  hopkins: no $hopkins_src" >&2
  fi

  if [[ -d "$TROWARD_CORPUS" ]]; then
    TROWARD_CORPUS="$TROWARD_CORPUS" PACKS_DIR="$PACKS_DIR" \
      python3 "$APP_DIR/scripts/build_passages.py" troward >/dev/null
  else
    echo "  troward: no corpus at $TROWARD_CORPUS" >&2
  fi

  if [[ -d "$EMERSON_CORPUS" ]]; then
    EMERSON_CORPUS="$EMERSON_CORPUS" PACKS_DIR="$PACKS_DIR" \
      python3 "$APP_DIR/scripts/build_passages.py" emerson >/dev/null
  else
    echo "  emerson: no corpus at $EMERSON_CORPUS" >&2
  fi

  if [[ -d "$HOLMES_CORPUS" ]]; then
    HOLMES_CORPUS="$HOLMES_CORPUS" PACKS_DIR="$PACKS_DIR" \
      python3 "$APP_DIR/scripts/build_passages.py" holmes >/dev/null
  elif [[ ! -f "$PACKS_DIR/holmes/passages.jsonl" ]]; then
    echo "  holmes: no corpus at $HOLMES_CORPUS" >&2
  fi
}

case "${1:-}" in
  --build) build_local ;;
  "") fetch_published ;;
  *) echo "usage: sync-packs.sh [--build]" >&2; exit 2 ;;
esac

echo
report
echo
echo "in $PACKS_DIR"
