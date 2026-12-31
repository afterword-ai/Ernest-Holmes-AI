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


# ---------------------------------------------------------------- emerson
#
# His volumes come from Project Gutenberg, which keeps the chapter structure
# but not the printed page numbers. So a citation names the work and the essay
# ("Self-Reliance", in Essays: First Series) and no page. An absent page is
# honest; a guessed one would not be.

# A chapter mark: "IV.", "CHAPTER I.", "CHAPTER III.--LAND.", "I. USES OF GREAT MEN."
EM_CHAPTER = re.compile(
    r"^(?:CHAPTER\s+)?(?P<num>[IVXLC]{1,6})\.?(?:\s*[-—]{1,2}\s*(?P<title>.+?))?\.?$"
)

# A heading: a short line in capitals, as these scans set essay titles.
EM_HEADING = re.compile(r"^[A-Z][A-Z0-9 .,:;'’?!()&—-]{2,58}$")

# A title often carries a line under it in the same capitals, saying where the
# piece was given, whom it was written for, or what it was translated from:
#
#     CONCORD HYMN
#
#     SUNG AT THE COMPLETION OF THE BATTLE
#     MONUMENT, JULY 4, 1837
#
# Each of those lines reads as a heading on its own, and the last one won, so
# the poem was cited as "Monument, July 4, 1837". These are the shapes such a
# line takes; a line matching one is passed over and the title above it stands.
# Anything else is a title, so a group heading followed by a poem's own title
# still gives way to the poem, as "Brahma" does under "Occasional and
# Miscellaneous Pieces".
EM_SUBTITLE = re.compile(
    r"""^(
        .*\b1[5-9][0-9]{2}\b            # any line carrying a year
      | (AN?\s+)?(ORATION|ADDRESS|ESSAY|LECTURE|DISCOURSE|SERMON|SPEECH|HYMN)\s+
        (DELIVERED|READ|SPOKEN|SUNG|PRONOUNCED|GIVEN)\b.*
      | (SUNG|READ|SPOKEN|DELIVERED|WRITTEN|INSCRIBED|TRANSLATED|ON\s+BEING|
         FROM\s+THE|AFTER\s+THE|TO\s+BE\s+|IN\s+ANSWER|BY\s+)\b.*
    )$""",
    re.VERBOSE,
)

# Capitalised lines that are not essay titles. Front matter and apparatus.
EM_NOT_A_TITLE = {
    "CONTENTS", "CONTENTS.", "INDEX", "APPENDIX", "NOTES", "PREFACE",
    "BOSTON", "BOSTON:", "BY", "THE", "SEVEN LECTURES", "RALPH WALDO EMERSON",
    "R. W. EMERSON", "R. W. EMERSON.",
}

# Front matter that survives into the body of a few scans: imprint and
# copyright lines. Long enough to pass the word filter, never Emerson's.
EM_FRONT_MATTER = re.compile(
    r"entered according to act of congress"
    r"|clerk'?’?s office of the district court"
    r"|james r\. osgood"
    r"|ticknor\s*&\s*fields"
    r"|all rights reserved"
    r"|university press"
    r"|printed by",
    re.I,
)


def _em_titlecase(raw: str) -> str:
    """ESSAYS, FIRST SERIES -> Essays, First Series. Keep roman numerals."""
    small = {"a", "an", "and", "as", "at", "by", "for", "in", "of", "on", "or",
             "the", "to", "with"}
    raw = raw.strip().strip(".")
    # "I. Uses of Great Men" and "II. Plato; or, the Philosopher": the numeral
    # is the chapter, not part of the title.
    raw = re.sub(r"^[IVXLC]{1,6}\.\s+", "", raw, flags=re.I)
    words = raw.lower().split()
    out = []
    for i, w in enumerate(words):
        if i and w in small:
            out.append(w)
        else:
            # Case each part of a hyphenated word: self-reliance -> Self-Reliance
            out.append("-".join(x[:1].upper() + x[1:] for x in w.split("-")))
    return " ".join(out)


def emerson_passages(text, work, year, prefix, verse_book=False):
    """Passages from one Emerson volume.

    verse_book is set for the two books of verse, where every line of the body
    is poetry. The run analysis below reads an essay, where verse is the
    exception; in a book of poems it misses the couplets, which are too short
    to analyse, and the long-lined pieces such as "Nature" and the Persian
    translations, whose lines run past the length prose wraps at. Flattening
    those into a paragraph is the very thing this is here to prevent.
    """
    lines = [l.rstrip() for l in text.splitlines()]
    stripped = [l.strip() for l in lines]
    # Emerson sets an epigraph poem under most essay titles. Run together into
    # a paragraph it reads as prose, and the model would quote it as a
    # sentence he wrote. Verse is indented in these scans and prose is not, so
    # the indent is what tells them apart.
    verse = [bool(s) and verse_book for s in stripped]
    i = 0
    while i < len(lines) and not verse_book:
        if not stripped[i]:
            i += 1
            continue
        j = i
        while j < len(lines) and stripped[j]:
            j += 1
        run = stripped[i:j]
        # Prose in these scans wraps near 70 columns and runs on past the line
        # end; verse is short, and nearly every line opens with a capital. The
        # run is not capped: in the books of verse a poem can stand unbroken
        # for a hundred lines, and the short lines opening in capitals already
        # tell it from a prose paragraph.
        if len(run) >= 3:
            mean = sum(len(x) for x in run) / len(run)
            caps = sum(1 for x in run if x[:1].isupper()) / len(run)
            indented = sum(1 for x in lines[i:j] if x[:1] == " ") / len(run)
            if mean < 55 and caps >= 0.7:
                for k in range(i, j):
                    verse[k] = True
            elif indented >= 0.9 and mean < 70:
                for k in range(i, j):
                    verse[k] = True
        i = j

    marks = sum(1 for l in stripped if EM_CHAPTER.fullmatch(l) and len(l) < 60)
    # With chapter marks, the body starts at the first one; everything above it
    # is the title page and the contents.
    gated = marks >= 3

    section = None
    started = not gated
    buf: list[str] = []
    vbuf: list[str] = []
    out = []

    def emit(text, form):
        out.append({
            "id": f"{prefix}-{len(out):05d}",
            "work": work,
            "year": year,
            "section": section,
            "page": None,
            "attribution": "signed",
            "form": form,
            "text": text,
        })

    def flush():
        nonlocal buf
        if not buf:
            return
        body = " ".join(buf).strip()
        buf = []
        if len(body.split()) < 12:
            return
        if EM_FRONT_MATTER.search(body):
            return
        emit(body, "prose")

    def flush_verse():
        """One poem, or one run of it, with its line breaks intact.

        Joined into a paragraph it would read as a sentence Emerson never
        wrote, so the lines are kept and the record says it is verse.
        """
        nonlocal vbuf
        if not vbuf:
            return
        lines = vbuf
        vbuf = []
        if len(lines) < 2:
            return  # a single stray line is not a poem
        body = "\n".join(lines).strip()
        if len(body.split()) < 12:
            return
        emit(body, "verse")

    for idx, line in enumerate(stripped):
        if not line:
            # In a book of verse a blank line is the stanza break, and the
            # stanza is the unit worth quoting: May-Day runs to five hundred
            # lines, which is a chapter, not a quotation.
            if verse_book:
                flush_verse()
            continue

        m = EM_CHAPTER.fullmatch(line)
        if m and len(line) < 60:
            flush_verse()
            flush()
            started = True
            if m.group("title"):
                section = _em_titlecase(m.group("title"))
            continue

        if (
            EM_HEADING.fullmatch(line)
            and line.upper() not in EM_NOT_A_TITLE
            and not line.endswith(",")  # a salutation, not a title
        ):
            if EM_SUBTITLE.search(line):
                continue  # the line under a title, not a title of its own
            title = _em_titlecase(line).rstrip(":")
            # The title is set again under the epigraph; don't treat the
            # repeat as a new section.
            if title != section:
                flush_verse()
                flush()
                section = title
                started = True
            continue

        if not started:
            continue

        if verse[idx]:
            flush()  # a poem never runs on into the prose around it
            vbuf.append(line)
            continue

        flush_verse()
        buf.append(line)
        if len(" ".join(buf).split()) >= TARGET_WORDS:
            joined = " ".join(buf)
            parts = SENT_END.split(joined)
            if len(parts) > 1:
                buf = parts[:-1]
                flush()
                buf = [parts[-1]]
            else:
                flush()
    flush_verse()
    flush()
    return out


# The two books of verse, where the whole body is poetry.
EM_VERSE_BOOKS = {"poems-1847", "may-day-and-other-pieces-1867"}


def build_emerson():
    """Build from the research repository's cleaned volumes and manifest."""
    root = Path(
        os.environ.get(
            "EMERSON_CORPUS",
            Path.home()
            / "Sites/new-thought-research/people/ralph-waldo-emerson/sources",
        )
    ).expanduser()
    manifest = json.loads((root / "manifest.json").read_text(encoding="utf8"))
    records = []
    for work in manifest["works"]:
        text = (root / work["clean"]).read_text(encoding="utf8", errors="replace")
        records += emerson_passages(
            text,
            work=work["title"],
            year=work["year"],
            prefix=work["slug"],
            verse_book=work["slug"] in EM_VERSE_BOOKS,
        )
    return records, manifest.get("total_words")


# ---------------------------------------------------------------------------
# Troward
#
# Six volumes, five of them Gutenberg transcriptions and one Internet Archive
# OCR. None carries usable page numbers: the cleaning took the running heads
# out, and the handful that survived sit in a single chapter of one book. Five
# stray "Forgiveness 271" lines would stamp page 271 onto every passage after
# them, and a citation that is wrong is worse than one that is absent, so these
# are indexed as unpaginated and cited by work and chapter.

# A chapter head: its own line, at the left margin, with no lowercase in it.
TR_HEADING = re.compile(r"^[^a-z]*[A-Z][^a-z]*$")
# "CHAPTER I" and a bare "III." are the number; the title is on a later line.
TR_CHAPTER_NUMBER = re.compile(r"^(CHAPTER\s+)?[IVXLC]+\.?$", re.I)
# Apparatus, not a chapter of his.
TR_NOT_A_TITLE = re.compile(r"^(CONTENTS|INDEX|APPENDIX|NOTES)\b", re.I)


ROMAN = re.compile(r"^[IVXLC]+$", re.I)


def _tr_titlecase(raw: str) -> str:
    """THE WORSHIP OF ISHI -> The Worship of Ishi. Roman numerals stay upper."""
    small = {"a", "an", "and", "as", "at", "by", "for", "in", "of", "on", "or",
             "the", "to", "with", "upon", "is"}
    words = raw.strip().strip(".").split()
    out = []
    for i, w in enumerate(words):
        bare = w.strip('."\'')
        if ROMAN.match(bare) or bare in {"I", "A"}:
            out.append(w.upper())
        elif i and w.lower() in small:
            out.append(w.lower())
        else:
            out.append("-".join(
                x[:1].upper() + x[1:].lower() for x in w.lower().split("-")
            ))
    return " ".join(out)


# The one Internet Archive scan in this corpus. Its chapter numbers come
# through the OCR unreliably — the eleventh chapter's running head reads "XL" —
# and half of them are lost where the head breaks across lines. The titles are
# clean and all distinct, so that book is cited by title alone.
TR_UNRELIABLE_NUMBERS = {"bible-mystery-and-bible-meaning-1913"}


def troward_passages(text, work, year, prefix):
    """Passages from one Troward volume, with the chapter above each one.

    Indented lines are dropped. At the left margin these scans carry his prose;
    what is indented is a contents entry, a footnote, or verse he is quoting —
    Tennyson in The Law and the Word, Milton in The Hidden Power, Whitman under
    the title of The Creative Process. Run together into a paragraph those read
    as sentences of his, and the model would quote them as his. Dropping them
    costs a few display lines of his own and keeps another writer's words from
    being indexed as Troward's.
    """
    section = None
    pending_number = None
    buf: list[str] = []
    out = []

    def flush():
        nonlocal buf
        if not buf:
            return
        body = " ".join(buf).strip()
        buf = []
        if len(body.split()) < 12:
            return
        out.append({
            "id": f"{prefix}-{len(out):05d}",
            "work": work,
            "year": year,
            "section": section,
            "page": None,
            "attribution": "signed",
            "form": "prose",
            "text": body,
        })

    for raw in text.splitlines():
        if not raw.strip():
            continue
        if re.match(r"^[ \t]{2,}\S", raw):
            continue  # contents entry, footnote, or quoted verse
        line = raw.strip()
        if (
            len(line) <= 70
            and TR_HEADING.match(line)
            and len(re.sub(r"[^A-Za-z]", "", line)) >= 3
        ):
            flush()
            if TR_NOT_A_TITLE.match(line):
                section = None
                pending_number = None
            elif TR_CHAPTER_NUMBER.match(line):
                pending_number = re.sub(r"(?i)^chapter\s+", "", line).strip(".").upper()
            else:
                title = _tr_titlecase(line)
                numbered = pending_number and prefix not in TR_UNRELIABLE_NUMBERS
                section = f"{pending_number}. {title}" if numbered else title
                pending_number = None
            continue
        pending_number = None
        buf.append(line)
        if len(" ".join(buf).split()) >= TARGET_WORDS:
            joined = " ".join(buf)
            parts = SENT_END.split(joined)
            if len(parts) > 1:
                buf = parts[:-1]
                rest = parts[-1]
                flush()
                buf = [rest]
            else:
                flush()
    flush()
    return out


def build_troward():
    """Build from the research repository's cleaned volumes and manifest."""
    root = Path(
        os.environ.get(
            "TROWARD_CORPUS",
            Path.home() / "Sites/new-thought-research/people/thomas-troward/sources",
        )
    ).expanduser()
    manifest = json.loads((root / "manifest.json").read_text(encoding="utf8"))
    records = []
    for work in manifest["works"]:
        text = (root / work["clean"]).read_text(encoding="utf8", errors="replace")
        records += troward_passages(
            text,
            work=work["title"],
            year=work["year"],
            prefix=work["slug"],
        )
    return records, manifest.get("total_words")


BUILDERS = {
    "holmes": build_holmes,
    "hopkins": build_hopkins,
    "emerson": build_emerson,
    "troward": build_troward,
}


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
    verse = sum(1 for r in records if r.get("form") == "verse")
    print(f"{pack}: {len(records)} passages, {signed} signed, {cited} with a page")
    if verse:
        print(f"       {verse} of them verse, line breaks kept")
    print(f"       {words:,} words indexed" + (f" of {total_words:,} in the corpus" if total_words else ""))
    print(f"       -> {dest}")


if __name__ == "__main__":
    main()
