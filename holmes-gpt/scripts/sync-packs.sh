#!/usr/bin/env bash
# Fill packs/ from a local checkout of the private research repository.
#
# The indexes are not in this repository and never will be: they are the
# curation, and they belong with the corpora and the provenance records that
# justify them. This copies them in for development.
#
#   ./scripts/sync-packs.sh                      # from ~/Sites/new-thought-research
#   RESEARCH_REPO=/path/to/repo ./scripts/sync-packs.sh
#
# Production does not run this. It gets the packs at deploy; see docs/PACKS.md.

set -euo pipefail

RESEARCH_REPO="${RESEARCH_REPO:-$HOME/Sites/new-thought-research}"
APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PACKS_DIR="${PACKS_DIR:-$APP_DIR/packs}"

# Three packs, three paths in, because the pipelines grew at different times.
#
#   eddy     the research repo already writes this app's record shape, so copy it
#   hopkins  its index predates that shape; build_passages.py renames the fields
#   holmes   his corpus never moved into the research repo at all. It still sits
#            in the archive folder named by holmes/sources.json, and his index is
#            built here from the texts. Worth fixing: his texts belong beside the
#            others, under the same provenance records.
#
# pack id : person directory in the research repo, for the ones that are copied
COPY_PACKS=(
  "eddy:mary-baker-eddy"
)

HOLMES_CORPUS="${HOLMES_CORPUS:-/Volumes/Ziggy/Sites/_Archive/HolmesAI-training-corpus/layer1-public-domain}"

if [[ ! -d "$RESEARCH_REPO" ]]; then
  echo "No research repo at $RESEARCH_REPO." >&2
  echo "Clone afterword-ai/new-thought-research, or set RESEARCH_REPO." >&2
  exit 1
fi

copied=0
missing=()

for entry in "${COPY_PACKS[@]}"; do
  id="${entry%%:*}"
  person="${entry##*:}"
  src="$RESEARCH_REPO/people/$person/corpus/passages.jsonl"

  if [[ ! -f "$src" ]]; then
    missing+=("$id (no $src)")
    continue
  fi

  mkdir -p "$PACKS_DIR/$id"
  cp "$src" "$PACKS_DIR/$id/passages.jsonl"
  lines="$(wc -l < "$PACKS_DIR/$id/passages.jsonl" | tr -d ' ')"
  printf '%-10s %7s passages\n' "$id" "$lines"
  copied=$((copied + 1))
done

# Hopkins: converted, not copied — her index records work_key/date/pdf_page,
# which this app's reader does not know.
hopkins_index="$RESEARCH_REPO/people/emma-curtis-hopkins/corpus/passages.jsonl"
if [[ -f "$hopkins_index" ]]; then
  HOPKINS_INDEX="$hopkins_index" PACKS_DIR="$PACKS_DIR" \
    python3 "$APP_DIR/scripts/build_passages.py" hopkins
  copied=$((copied + 1))
else
  missing+=("hopkins (no $hopkins_index)")
fi

if [[ -f "$PACKS_DIR/holmes/passages.jsonl" ]]; then
  lines="$(wc -l < "$PACKS_DIR/holmes/passages.jsonl" | tr -d ' ')"
  printf '%-10s %7s passages (already here)\n' "holmes" "$lines"
  copied=$((copied + 1))
elif [[ -d "$HOLMES_CORPUS" ]]; then
  mkdir -p "$PACKS_DIR/holmes"
  HOLMES_CORPUS="$HOLMES_CORPUS" PACKS_DIR="$PACKS_DIR" \
    python3 "$APP_DIR/scripts/build_passages.py" holmes
  copied=$((copied + 1))
else
  missing+=("holmes (no corpus at $HOLMES_CORPUS)")
fi

if [[ ${#missing[@]} -gt 0 ]]; then
  echo
  echo "Not copied:" >&2
  printf '  %s\n' "${missing[@]}" >&2
  echo "Build them in the research repo first:" >&2
  echo "  PERSON=<person> python3 scripts/build_book_index.py" >&2
fi

echo
echo "$copied pack(s) in $PACKS_DIR"
