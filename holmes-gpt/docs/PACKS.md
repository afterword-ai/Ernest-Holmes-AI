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

| | |
|---|---|
| `afterword-ai/new-thought-research` | the corpora: cleaned texts, provenance, copyright basis, exclusions, and the builders that turn them into indexes |
| `afterword-ai/afterword-packs` | the built indexes, published for the app and production to pull |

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

In `--build`, three packs arrive three different ways, because the pipelines
grew at different times:

| Pack | How | Source |
|---|---|---|
| `eddy` | copied | the research repo already writes this app's record shape |
| `hopkins` | converted | her index predates that shape; `build_passages.py` renames the fields |
| `holmes` | built here | his corpus never moved into the research repo |

**Holmes is the odd one out and it is worth fixing.** His cleaned texts still
sit in an archive folder outside any git repository, named by
`holmes/sources.json`. Every other teacher's texts, provenance and copyright
basis live together in the research repo. His do not, so his corpus has no
sourcing record of the kind Hopkins and Eddy have.

To rebuild a single pack:

```bash
PERSON=mary-baker-eddy python3 scripts/build_book_index.py   # in the research repo
HOLMES_CORPUS=/path/to/layer1-public-domain python3 scripts/build_passages.py holmes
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

Setup and use: [STAGING.md](STAGING.md).

Staging runs at `staging.ernestholmes.us` on kamatera1 and **reads live's packs
directory**. That makes the staging deploy read-only on packs: it verifies the
indexes are present and refuses to deploy if they are not, but it never
fetches, installs or rolls them back. A staging run that could write that
directory would be changing what the live site quotes.

The consequence is worth stating plainly, because it cuts against staging-first:
**a new or rebuilt index cannot be reviewed on staging before live serves it.**
Corpus review has to happen earlier — in the research repo, or locally with
`PACKS_DIR` pointed somewhere else. If that becomes the thing that hurts, giving
staging its own directory is two lines of compose, and the deploy already
refuses loudly when an index is missing.
