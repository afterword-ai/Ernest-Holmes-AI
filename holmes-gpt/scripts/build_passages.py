#!/usr/bin/env python3
"""Build a pack's passage index from a corpus held outside this repository.

The index is what ships: short passages of a teacher's own prose, each carrying
the work, year and printed page it came from, so the app can quote and cite
instead of paraphrasing. The scans and raw OCR stay out of git.

    HOLMES_CORPUS=/path/to/layer1-public-domain python3 scripts/build_passages.py holmes
    HOPKINS_INDEX=/path/to/passages.jsonl      python3 scripts/build_passages.py hopkins

Output: src/lib/server/packs/<pack>/passages.jsonl, one JSON record per line:

    id, work, year, section, page, attribution, text

`attribution` is "signed" for a teacher's own prose and "introduced" for a book
they introduced but did not write. Only "signed" passages may be quoted as
their words; the app enforces that, and this file records which is which.
"""

import json
import os
import re
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
# The indexes are data, not source: they live outside the repository, in the
# directory the app reads at runtime. See docs/PACKS.md.
PACKS = Path(os.environ.get("PACKS_DIR") or (HERE.parent / "packs")).resolve()

# Lines the scan's publisher inserted. They are not the author's text and must
# never reach a passage that the model may quote.
BOILERPLATE = re.compile(
    r"^\s*(classic new thought by old author"
    r"|need a daily spiritual boost\?"
    r"|try divinejournal\.com"
    r"|another free resource.*"
    r"|thinking of getting"
    r"|new thought degree\?"
    r"|don'?t get sharked!"
    r"|get the news about"
    r"|all the programs"
    r"|divinityschool\.net"
    r"|return to the top.*"
    r"|click on"
    r"|back of the original dust ?j?acket"
    r"|or scroll down the page\)"
    r"|www\..*|https?://.*)\s*$",
    re.I,
)

# A running head in the body: "Creative Mind - Part 1 - In the Beginning - p.l".
# Two or more " - " segments before the page. OCR renders 1 as "l" and 0 as "O"
# often enough to be worth handling.
HEADER = re.compile(
    r"^(?P<work>.+?)\s+-\s+(?P<section>.+?)\s+-\s+p\.\s*(?P<page>[0-9lIoO]{1,4})\s*$"
)

# A contents entry: "3. The Word Going Forth - p.5". One segment, and usually
# numbered. It is navigation, not prose, and must not be indexed as the
# author's words.
TOC_ENTRY = re.compile(r"^.{0,80}?\s+-\s*p\.\s*[0-9lIoO]{1,4}\s*$")

SENT_END = re.compile(r"(?<=[.!?])\s+")
TARGET_WORDS = 60


def page_number(raw: str):
    s = raw.replace("l", "1").replace("I", "1").replace("O", "0").replace("o", "0")
    try:
        n = int(s)
    except ValueError:
        return None
    return n if 0 < n < 2000 else None


def passages_from_text(text: str, work: str, year, attribution: str, prefix: str):
    """Walk the text, tracking the most recent running head, and emit passages.

    A page number is only recorded when the scan actually carries running heads
    through the body. Some of these scans have a contents list with page numbers
    but no heads in the text; there, one stray head would otherwise stamp its
    page onto every passage after it. A citation that is wrong is worse than a
    citation that is absent, so such a file is treated as unpaginated.
    """
    lines = [l.strip() for l in text.splitlines()]
    paginated = sum(1 for l in lines if HEADER.match(l)) >= 5

    section = None
    page = None
    buf: list[str] = []
    out = []

    def flush():
        nonlocal buf
        if not buf:
            return
        body = " ".join(buf).strip()
        buf = []
        if len(body.split()) < 12:  # too short to be worth quoting
            return
        out.append(
            {
                "id": f"{prefix}-{len(out):05d}",
                "work": work,
                "year": year,
                "section": section,
                "page": page,
                "attribution": attribution,
                "text": body,
            }
        )

    started = not paginated  # unpaginated: take the body from the top
    for line in lines:
        if not line or BOILERPLATE.match(line):
            continue
        m = HEADER.match(line)
        if m:
            flush()
            if paginated:
                section = m.group("section").strip()
                page = page_number(m.group("page"))
                started = True
            continue
        if TOC_ENTRY.match(line):
            # A contents line: navigation, not prose.
            continue
        if not started:
            # Front matter before the first running head.
            continue
        buf.append(line)
        if len(" ".join(buf).split()) >= TARGET_WORDS:
            # break on a sentence end so a quotation is never cut mid-sentence
            joined = " ".join(buf)
            parts = SENT_END.split(joined)
            if len(parts) > 1:
                keep, rest = parts[:-1], parts[-1]
                buf = keep
                flush()
                buf = [rest]
            else:
                flush()
    flush()
    return out


def build_holmes():
    root = Path(
        os.environ.get(
            "HOLMES_CORPUS",
            Path.home() / "Sites/_Archive/HolmesAI-training-corpus/layer1-public-domain",
        )
    ).expanduser()
    manifest = json.loads((root / "manifest.json").read_text(encoding="utf8"))
    records = []
    for work in manifest["works"]:
        text = (root / work["file"]).read_text(encoding="utf8", errors="replace")
        records += passages_from_text(
            text,
            work=work["title"],
            year=work["year"],
            attribution="signed",
            prefix=work["slug"],
        )
    return records, manifest.get("total_words")


def build_hopkins():
    """Reuse the index the research repository already built and checked.

    Its records are renamed to this file's shape. Nothing is re-chunked: that
    pipeline recorded a per-file cleaning report and an OCR-fix list, and
    rebuilding here would quietly diverge from it.
    """
    src = Path(
        os.environ.get(
            "HOPKINS_INDEX",
            Path.home()
            / "Sites/new-thought-research/people/emma-curtis-hopkins/corpus/passages.jsonl",
        )
    ).expanduser()
    records = []
    for line in src.read_text(encoding="utf8").splitlines():
        if not line.strip():
            continue
        r = json.loads(line)
        records.append(
            {
                "id": r["id"],
                "work": r["work"],
                "year": int(str(r.get("date", ""))[:4]) if r.get("date") else None,
                "section": r.get("chapter"),
                "page": r.get("pdf_page"),
                "attribution": r.get("attribution", "signed"),
                "text": r["text"],
            }
        )
    return records, None


BUILDERS = {"holmes": build_holmes, "hopkins": build_hopkins}


def main():
    if len(sys.argv) != 2 or sys.argv[1] not in BUILDERS:
        sys.exit(f"usage: build_passages.py [{'|'.join(BUILDERS)}]")
    pack = sys.argv[1]
    records, total_words = BUILDERS[pack]()

    dest = PACKS / pack / "passages.jsonl"
    dest.parent.mkdir(parents=True, exist_ok=True)
    with dest.open("w", encoding="utf8") as fh:
        for r in records:
            fh.write(json.dumps(r, ensure_ascii=False) + "\n")

    signed = sum(1 for r in records if r["attribution"] == "signed")
    cited = sum(1 for r in records if r.get("page"))
    words = sum(len(r["text"].split()) for r in records)
    print(f"{pack}: {len(records)} passages, {signed} signed, {cited} with a page")
    print(f"       {words:,} words indexed" + (f" of {total_words:,} in the corpus" if total_words else ""))
    print(f"       -> {dest}")


if __name__ == "__main__":
    main()
