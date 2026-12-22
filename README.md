# Holmes AI

**Ask Ernest Holmes a question and get an answer in his own voice, sourced from his own writing.**

[ernestholmes.us](https://ernestholmes.us) · Version 2.0

Ernest Holmes (1887–1960) founded Religious Science and wrote the texts that Centers for Spiritual Living still teach from. Holmes AI puts those writings behind a conversation: you bring a question, and the answer comes back in his 1920s–40s cadence — or in plain modern language, if that lands better.

Built for CSL members, Science of Mind students, and anyone who has picked up *The Science of Mind* and wanted to ask it something back.

---

## How it works

Holmes AI is not a fine-tuned model. It is Claude Haiku 4.5 steered by two things:

1. **Persona prompts** that fix the voice, the vocabulary (Principle, Infinite Mind, Spiritual Law) and the shape of an answer. `HOLMES_PROMPT` for his own cadence, `MODERN_PROMPT` for contemporary language, chosen per request.
2. **A quote set** in `downloads/training_data/`, which the app reads at startup so answers can carry a quotation rather than paraphrasing from memory.

> **Corpus status: being rebuilt.** The quote, Q&A, treatment and explanation files in `downloads/training_data/` total 55 quotes and are **not yet verified against a primary source**, so citations shown in the app should not be relied on. The five files previously in `downloads/processed/`, named for Holmes titles, turned out to contain unrelated Project Gutenberg books and have been removed. Sourcing a real, attributable corpus is tracked as an open issue.

---

## What it does

- **Two voices** — "In His Words" for Holmes' own cadence, "Modern" for plain contemporary language.
- **Source citations** on quoted material (see corpus status above).
- **Treatment generator** — builds a Science of Mind spiritual mind treatment around the question asked.
- **Question history** with bookmarking, search, filtering and automatic tagging by category.
- **Quotes browser** over the Holmes quote library.
- **Email sharing** of an answer or a treatment.
- **Admin view** for reviewing submitted questions.
- **Light and dark themes**, keyboard navigable, WCAG AA.

---

## Stack

| Layer | Choice |
|---|---|
| Framework | SvelteKit 2 on Svelte 5 (runes) |
| Language | TypeScript |
| Styling | Tailwind CSS 4 |
| Model | Claude Haiku 4.5 via `@anthropic-ai/sdk` |
| Storage | SQLite via `better-sqlite3` |
| Build | Vite 8, `@sveltejs/adapter-node` |
| Tests | Vitest + Testing Library |
| Deploy | Docker (Node 20 alpine) behind nginx |

---

## Running it

Node 20+.

```bash
cd holmes-gpt
npm install
scripts/fetch_packages.sh   # the author packages, see below
cp env.example .env         # then add your Anthropic key
npm run dev
```

The SQLite database is created on first run.

### The author packages

Each pack's `passages.jsonl` is the built passage index the teachers quote from. Those files are not
in this repository. They live in `afterword-ai/afterword-packs`, which is private: the texts behind
them are public domain, the cleaned and segmented index is the work, and the files are large enough
to make a public clone unpleasant.

`scripts/fetch_packages.sh` pulls them into place, here and in the production build. It needs read
access to that repository through the `gh` CLI, a deploy key, or `AFTERWORD_PACKAGES_TOKEN`. They are
imported with Vite's `?raw`, so a build without them fails rather than shipping a pack that can
quote nothing.

### Environment

| Variable | Required | Purpose |
|---|---|---|
| `ANTHROPIC_API_KEY` | yes | Model access |
| `ANTHROPIC_MODEL` | no | Override the default model id |
| `DB_DIR` | no | SQLite location |
| `ADMIN_PASSWORD` | no | Enables the `/admin` view |
| `SECURITY_TOKEN` | no | Bearer token for `GET /api/security` metrics |

### Docker

```bash
cd holmes-gpt
docker compose -f docker-compose.local.yml up --build
```

Serves on `:3015`, with the database on a named volume so it survives a rebuild.

### Checks

```bash
npm run check     # svelte-check
npm run lint      # prettier + eslint
npm run test:run  # vitest
```

---

## Abuse controls

The app calls a paid API from an unauthenticated public page, so the server enforces its own ceilings before a request reaches the model:

| Limit | Value |
|---|---|
| Requests per 15 minutes | 10 |
| Requests per day | 50 |
| Tokens per day | 50,000 |
| Max message length | 1,000 characters |

Alongside those: user-agent bot detection, a 10/hour cap on email sends, 5 admin login attempts per 10 minutes, constant-time password comparison, and counters for requests, rate-limit hits, bot detections and spend, exposed at `GET /api/security` behind a bearer token.

---

## Layout

```
holmes-gpt/
├── src/
│   ├── lib/
│   │   ├── server/      # claude.ts, prompts.ts, knowledge.ts,
│   │   │                # security.ts, gate.ts, classify.ts, db/
│   │   ├── components/  # Svelte UI
│   │   ├── state/       # runes-based stores
│   │   └── data/        # treatment templates
│   └── routes/
│       ├── api/         # chat, quotes, treatment, history,
│       │                # emails, admin, security, health
│       └── …            # about, support, privacy, admin
├── downloads/           # corpus + Python processing scripts
└── resources/           # source and provenance notes
docs/                    # design and implementation notes
```

---

## License

Private and proprietary. All rights reserved.

Not affiliated with or endorsed by Centers for Spiritual Living.
