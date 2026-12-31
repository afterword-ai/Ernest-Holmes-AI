# Teacher packs

A teacher's passage index is **not in this repository**, and should not be added
to it. This file says where the indexes come from, how to get them for
development, and how production gets them.

## Why they are not here

The texts themselves are public domain — that is the whole basis for the
product. What is not public is the work on top of them: the cleaned files, the
page recovery, the exclusions, the provenance records, the sha256 of every
source. That lives in `afterword-ai/new-thought-research`, which is private.

Keeping the indexes out of this repository has three other effects worth
having:

- **The public repository stays code.** An outside contributor can clone it,
  run it, and work on retrieval, the picker or the interface without being
  handed the corpora.
- **Git history stays small.** Each rebuild of an index is a multi-megabyte
  blob, and a rebuild happened three times in one afternoon while Eddy's
  exclusions were being settled. Committed, every one of those is permanent.
- **A corpus can be rolled back without rolling back code**, and the reverse.
  Most of the churn so far has been corpus churn.

## Shape

```
$PACKS_DIR/
  holmes/passages.jsonl
  hopkins/passages.jsonl
  eddy/passages.jsonl
  emerson/passages.jsonl
  troward/passages.jsonl
```

`PACKS_DIR` defaults to `packs/` beside the app. Each line of a `.jsonl` is one
passage: `{id, work, year, section, page, attribution, text}`. `attribution` is
`signed` (the teacher's own words, quotable) or `introduced` (a book they
introduced but did not write — citable, never quotable as them).

The app **runs without any of this**. A pack with no index serves a teacher who
answers in their idiom but quotes nothing, and `hooks.server.ts` says so in the
log at boot. A clone with no packs is a working app with teachers who cannot
cite — which is the right thing to hand someone working on the interface.

## Where they come from

Two private repositories, with different jobs:

|                                     |                                                                                                                   |
| ----------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `afterword-ai/new-thought-research` | the corpora: cleaned texts, provenance, copyright basis, exclusions, and the builders that turn them into indexes |
| `afterword-ai/afterword-packs`      | the built indexes, published for the app and production to pull                                                   |

The second is downstream of the first. Nothing is edited there; it is output.

## Development

```bash
./scripts/sync-packs.sh            # fetch the published indexes (needs gh)
./scripts/sync-packs.sh --build    # rebuild from a local research checkout
```

Fetching is what production does and what a new contributor with access wants.
`--build` is for whoever is working on a corpus: it is the step that produces
what the other mode downloads, so build, check the result, then publish.

Both modes print each index's line count and the first bytes of its sha256,
which is the quickest way to notice that what is published and what you have
built are no longer the same text.

In `--build`, the packs arrive several different ways, because the pipelines
grew at different times:

| Pack      | How        | Source                                                                |
| --------- | ---------- | --------------------------------------------------------------------- |
| `eddy`    | copied     | the research repo already writes this app's record shape              |
| `hopkins` | converted  | her index predates that shape; `build_passages.py` renames the fields |
| `holmes`  | built here | his index predates the research repo's own builder                    |
| `emerson` | built here | from the research repo's cleaned volumes and manifest                 |
| `troward` | built here | the same, with his own walker (see below)                             |

All five teachers' texts now live in the research repo, with their
provenance and copyright basis beside them. Holmes was the exception until
2026-12-28: his four works sat in an archive folder on an external drive, with
no sourcing record and no second copy. One thing about him is still unlike the
others, and `people/ernest-holmes/research/sourcing.md` says so — the original
build kept no raw downloads, so his cleaning cannot be re-run against its own
input.

To rebuild a single pack:

```bash
PERSON=mary-baker-eddy python3 scripts/build_book_index.py   # in the research repo
python3 scripts/build_passages.py holmes                     # HOLMES_CORPUS defaults to the research repo
python3 scripts/build_passages.py emerson                    # EMERSON_CORPUS likewise
python3 scripts/build_passages.py troward                    # TROWARD_CORPUS likewise
```

## Production

The image does **not** contain the packs. `Dockerfile` sets
`PACKS_DIR=/app/packs` and creates the directory; `docker-compose.yml` mounts
`./packs` over it read-only, so on kamatera1 the files live at:

```
/srv/projects/holmes-gpt/packs/<teacher>/passages.jsonl
```

beside `.env` and `secrets/anthropic_api_key`, which are already server-only
files handled the same way. They must be readable by uid 1001 (`svelte`).

Deploying a new corpus is therefore a file copy and a restart, with no rebuild
of the image. Deploying new code does not touch the corpora.

**Not yet decided:** how the files get onto the live server. Today it would be
a manual copy. The options are a release artifact published from
`afterword-packs` and pulled by the deploy job, or a checkout of that repo on
the runner. Whichever it becomes, it belongs to the **live** stage only, along
with its token and a `packs.lock.json` the fetch checks each file against.
Record the sha256 of every index with the deploy, so a citation on the live
site traces to an exact build of an exact text.

## Staging

Staging runs at `staging.ernestholmes.us` on kamatera1 and has **its own packs
directory**, `/srv/projects/afterword-staging/packs`. A new or rebuilt index can
be reviewed there before live serves it, and nothing done for staging can change
what the live site quotes.

The staging deploy checks that every index is present and refuses to run if one
is not. It never fetches or installs them; that is a manual copy, in
[STAGING.md](STAGING.md). The two directories can therefore drift, so compare
the sha256 of each index before treating a staging check as proof for live.

## Emerson, and why his citations carry no page

His volumes come from Project Gutenberg, which keeps the chapter structure but
not the printed page numbers of any particular edition. So a passage records
the work and the essay — "Self-Reliance", in _Essays: First Series_ — and
leaves `page` null. A citation that is absent is honest; one invented to fill
the field would not be.

Three other things about his index are deliberate:

- **Verse is indexed as verse.** Emerson sets a poem under most essay titles,
  and two of his thirteen volumes are nothing but poems. Run together into a
  paragraph verse would read as prose, and the model would quote it as a
  sentence he wrote, so a verse record keeps its newlines and carries
  `"form": "verse"`. `quoteBlock()` renders those lines with hard breaks and the
  renderer turns them into one quoted stanza. 787 of his passages are verse.

  `form` is optional and absent means prose, so the indexes built before it
  existed stay valid.

- **The two books of verse are verse throughout.** `build_passages.py` tells
  verse from prose by the shape of a run of lines, which works inside an essay,
  where verse is the exception. In a book of poems it misses the couplets, too
  short to analyse, and the long-lined pieces whose lines run past the width
  prose wraps at. So those two volumes are listed in `EM_VERSE_BOOKS` and every
  line of their body is verse by definition. In them a blank line ends a record,
  so the unit is the stanza: _May-Day_ runs to five hundred lines, which is a
  chapter, not a quotation.

- **Only his own words are indexed.** The three posthumous volumes were
  collected by his son and his literary executor; their notes and introductions
  are cut upstream. So are three poems that are not his, printed in his books
  under their authors' names: his brother's "The Last Farewell" in _May-Day_,
  and his first wife's "Lines" and "The Violet" in _Poems_. `sources.json`
  records the caveat on each of those works.

## Troward, and the verse that is not his

His six volumes have the same missing page numbers as Emerson's, for the same
reason: five are Project Gutenberg transcriptions, which keep the chapter and
drop the page. The sixth, _Bible Mystery and Bible Meaning_, is Internet
Archive OCR, and it is the more interesting case. Its running heads did survive
the scan — but the cleaning took nearly all of them out, and the eight that
remain all sit in one chapter. Eight "Forgiveness 271" lines would have stamped
page 271 onto every passage after them, so the whole corpus is indexed
unpaginated and cited by work and chapter.

That same scan loses its chapter _numbers_ where the running head breaks across
lines, and garbles one of the survivors: the eleventh chapter reads "XL". So
that book alone is listed in `TR_UNRELIABLE_NUMBERS` and cited by chapter title,
which is clean and unambiguous in all fifteen.

The other deliberate thing is what the walker throws away. **Indented lines are
not indexed.** At the left margin these scans carry Troward's prose; what is
indented is a contents entry, a footnote, or verse he is quoting — Tennyson in
_The Law and the Word_, Milton in _The Hidden Power_, Whitman under the title of
_The Creative Process_. Flattened into a paragraph those read as sentences of
his, and the model would quote them as his. The rule costs a few display lines
he wrote himself and keeps roughly 250 lines of other people's poetry out of an
index whose whole purpose is to quote him accurately.

A bare `I`, `II`, `III` divides the body of several papers in _The Hidden
Power_ as well as numbering its chapters. A number is only taken as a chapter
when its title follows it directly; once prose has run, it was a divider.
