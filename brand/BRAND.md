# Afterword Brand

Afterword lets people talk with historical teachers, drawn from the teachers' own public-domain writing. A
**pack** is one teacher's eligible works plus the portrayal built on them. Packs live in
`holmes-gpt/src/lib/server/packs/`. Ernest Holmes was the first pack and is the default one. Emma Curtis Hopkins
has a pack too, and the teacher picker has landed, so the app is no longer one teacher's.

The canonical host in the code is **afterword.netdevs.net**, which is what the About page's `og:url`, canonical
link and schema.org blocks point at. The Holmes-era host `ernestholmes.us` still carries the support desk at
`support.ernestholmes.us`. Which host is the public one is Ryan's call and is not recorded here.

This file is the source of truth for the identity. It is written from what the product ships. That means
`holmes-gpt/src/app.css`, the components under `holmes-gpt/src/lib/`, `holmes-gpt/src/lib/portrayal.ts` and
`holmes-gpt/static/`. The portrayal rules come from [`policy/TEACHER-POLICY.md`](../policy/TEACHER-POLICY.md).
Where the shipped product disagrees with itself, this file records the disagreement instead of picking a winner.

The design system is [DESIGN-SYSTEM.md](DESIGN-SYSTEM.md). The token files
[`afterword_tokens.css`](afterword_tokens.css) and [`afterword_tokens.json`](afterword_tokens.json) are the
machine-readable form. `holmes-gpt/src/app.css` is the live definition and these tokens are transcribed from it.
Change one and change the other, or the next surface built from this folder will disagree with the site.

## The idea

A sun rising out of an open book. **The book is any teacher's book. The sun is what a reader takes from it.** Light
rather than fire. The mark is calm, frontal and symmetrical, and that restraint is the brand. This is a reading
room.

That reading is what lets one mark carry a platform of many teachers. The drawing holds no likeness, no initials
and no tradition's symbol. It did not depict Ernest Holmes. It depicted a book opening into dawn.

Afterword is the brand. A teacher is not a sub-brand.

Indigo is the ground and the mark's body. Gold is the sun and the one accent. Over the light theme, a peach-and-pink
**dawn wash** carries the same idea in the page itself. There is no fourth colour.

## The mark

**Name:** the Book Sunrise. Two facing pages below, a gold disc with rays above, no containing shape.

Ryan ruled on 2026-12-21, when the brand was rescoped from a single teacher to Afterword, that the Book Sunrise
becomes Afterword's platform mark unchanged. No file was altered, recoloured or recut. What changed is what the
mark means. Reusing a drawing is not redrawing it, and this one was about a book rather than about a man.

### Two drawings, one mark: the size law

The mark exists in **two approved drawings**. Which one you use is decided by the size it will be seen at. This is
ordinary optical practice. A mark that is correct at 512 px is not automatically correct at 16 px. Both drawings
are canonical within their range.

| | Rays | Spacing | Use at |
|---|---|---|---|
| **Primary** | **7** | 30° | **32 px and above.** Everything that can resolve it. |
| **Small** | **5** | 45° | **Below 32 px**, and every favicon and `.ico` whatever its frame size. |

> **The rule in one line.** Seven rays wherever seven rays can be seen, five rays where they cannot.

Neither is a defect and neither supersedes the other. The seven-ray drawing is the fuller mark and the reference
for everything from a header logo to an app icon. The five-ray drawing is the same sun with fewer, fatter points,
so it survives a browser tab.

**Where 32 px comes from.** Both drawings were rendered down a ladder and compared
([`assets/variant-size-test.png`](assets/variant-size-test.png)).

| Size | What happens |
|---|---|
| 16 px | Both collapse into a dome. Five rays hold a hint of points. Seven do not. Neither is good. |
| 20–24 px | Five rays win. Separate spikes. Seven rays read as a soft crown. |
| 32 px | Both read. Seven rays resolve. Five are bolder. |
| 48 px and up | Both clean, and the seven-ray drawing is the finer one. |

So the crossover sits at 32 px. Below it, fidelity to the fuller drawing costs legibility and buys nothing. Nobody
can see the rays you are being faithful to.

**Favicons take the small drawing whatever the frame.** `favicon.ico` carries 16, 32 and 48 px frames. A favicon
file ships one drawing across all of them, and it is seen at tab size most of the time. Splitting drawings inside
one `.ico` would make the icon change shape as the OS picks a frame.

#### Which file is which

| File | Drawing | Ships as |
|---|---|---|
| `assets/afterword-icon-indigo.svg` | 7-ray, transparent | the master, light grounds |
| `assets/afterword-icon-tile.svg` | 7-ray, self-grounded | the tile, any ground, ≥32 px |
| `assets/afterword-icon-tile-512/192/180.png` | 7-ray | PWA icons, Apple touch icon |
| `assets/afterword-icon-tile-small.svg` | **5-ray**, self-grounded | `static/favicon.svg` |
| `assets/afterword-icon-tile-48.ico` | **5-ray** | `static/favicon.ico` |
| `Logo.svelte` (inline) | 7-ray | in-product header |

These files were renamed from `holmesai-*` to `afterword-*` on 2026-12-21. The bytes did not change. Only the names
moved, so git shows renames rather than new artwork.

If you are adding a surface and it is not in this table, pick by the size law, not by which file is nearest to
hand.

### The seven-ray drawing in detail

The seven-ray drawing is the primary one. It is the drawing in `Logo.svelte` and
`assets/afterword-icon-indigo.svg`. Seven rays fanned over 180°, disc radius 26, rays at radius 40, in the mark's
own 200-unit coordinates.

Ray counts were measured rather than eyeballed. Every gold shape was extracted as a connected component, since the
rays do not touch the disc, and its centroid angle computed. The method was validated against a render of the known
five-ray tile, which it scored 5.

| File | Rays | Spacing | Verdict under the size law |
|---|---|---|---|
| `assets/afterword-icon-indigo.svg`, `Logo.svelte` | **7** | 30° | ✅ correct |
| `assets/afterword-icon-tile-512/192/180.png` | **7** | 30.0°, 30.1°, 29.9°, 29.9°, 30.1°, 30.0° | ✅ correct |
| `static/favicon.svg`, `static/favicon.ico` | **5** | 45° | ✅ correct, these are the small variant |

**The raster ladder was never wrong.** `icon-512/192/180.png` carry the canonical seven-ray geometry, scaled
uniformly. Fitting their bounding box against the master's gives the same scale factor in x and y to five decimal
places, 1.60976 against 1.60968. That happens if they were cut from that master. An earlier revision of this file
called them "~9 rays". That was an eyeball count off a downscaled preview, and it was wrong.

The favicon and its `.ico` are the five-ray drawing. The `.ico` matched a 48 px render of the five-ray tile at
RMS 7.6 against 48.8 for the seven-ray one, which settles its lineage. Under the size law that is correct.

### How the size law was arrived at (2026-11-18)

Worth recording, because the first conclusion was wrong and the record should show why.

The five-ray favicon was read as non-conforming artwork, and on that reading it was re-cut to seven rays. Testing
the result exposed the problem. At 16 px the seven thin rays merged into a featureless gold mound, worse than what
it replaced. The re-cut was faithful to the master and a regression in use.

Ryan then set the rule above. The five-ray drawing is not a failed copy of the seven-ray one. It is the small-size
variant, and both are approved. The re-cut was reverted. `static/favicon.svg` and `static/favicon.ico` are
byte-identical to what shipped before it, at `ddf167ed…`, and the five-ray drawing is preserved as
`assets/afterword-icon-tile-small.svg`.

The seven-ray tile built during the re-cut was kept, because the system did lack a seven-ray self-grounded SVG. The
one that existed was raster. It is now `assets/afterword-icon-tile.svg`. It was composed rather than drawn. Ray
geometry came from the master verbatim, the container and white book from the existing tile, and the placement
transform was fitted to the shipped `icon-512.png` at `translate(95.025 73.501) scale(1.60972)`. It renders within
0.48% of pixels of that PNG at a mean absolute difference of 0.5/255, which is antialiasing.

The lesson is in the table above. "Which drawing is canonical" was the wrong question. Both are, at different
sizes.

### Variants and which ground each is for

Artwork lives in [`assets/`](assets/). Every file is a byte-identical copy of what ships, apart from
`afterword-icon-tile.svg`, which was composed from existing artwork as described above. Nothing was redrawn,
recoloured or cropped.

Pick by **ground** in this table and by **size** in the size law above. Both have to be satisfied.

| File | Drawing | What it is | Use on |
|---|---|---|---|
| `afterword-icon-tile.svg` | 7-ray | Indigo rounded-square tile, white book, gold sun. Self-grounded. | **Any ground, ≥32 px.** The safe choice when the background is unknown or not ours, such as a helpdesk, a directory or an OAuth consent screen. |
| `afterword-icon-tile-small.svg` | **5-ray** | The same tile, small variant. Self-grounded. | **Any ground, <32 px.** Ships as `static/favicon.svg`. |
| `afterword-icon-indigo.svg` | 7-ray | Indigo book, gold sun, transparent ground. | **Light grounds, ≥32 px.** Paper, white, the light theme. |
| `afterword-icon-tile-512.png` `-192` `-180` | 7-ray | Raster ladder of the tile. | PWA icons and the touch icon, where SVG is not accepted. All ≥180 px. |
| `afterword-icon-tile-48.ico` | **5-ray** | 16/32/48 px frames. | The favicon. Ships as `static/favicon.ico`. |
| `variant-size-test.png` | both | Side-by-side ladder, 16→64 px. | Reference, not artwork. Re-run it before changing the 32 px threshold. |
| `legacy-holmesai-*` | — | The pre-redesign serif HolmesAI lockup and its square icon. | **Nothing new.** Kept for provenance. See *What is inconsistent* below. |

The in-product mark is not a file. `Logo.svelte` draws it inline and fills the book from `--logo-body`, which is
indigo on light and **white** on dark. That inline form is the one that adapts to the page it sits on.

**For a dark or unknown ground, use a tile.** The seven-ray one at 32 px and up, the small one below that. Both are
self-grounded, a white book on their own indigo plate, so neither cares what is behind it. There is no transparent
white-book file, and the system does not need one. A transparent mark on a ground you do not control is the failure
the tile exists to prevent. If some surface needs a transparent white-book variant, that is a question for Ryan,
not a gap to fill here.

### Who else holds a copy

The mark is used outside this repository, and those consumers hold byte-copies rather than references. A copy does
not know when the master changes, so anything that alters the tile has to be pushed to this list by hand.

| Consumer | What it holds | Where |
|---|---|---|
| OpenBroom support desk (`support.ernestholmes.us`) | **Two** copies. The 7-ray tile for the brandbar and sign-in page, and the 5-ray tile for the tab favicon, under `SUPPORT_ERNESTHOLMES_FAVICON` | `~/Sites/OpenBroom/support` |

The desk serves its own copies rather than hot-linking the site, so its branding does not break if this site moves
a path. That is the right trade. The cost is this table. Re-cut the mark and the desk keeps the old one until
someone re-copies it, now in two places. The desk's env keys are still named `SUPPORT_ERNESTHOLMES_*`. That is a
deployment detail rather than a brand name, and renaming it is its own job.

The desk also raised its brandbar mark from 28 px to 32 px rather than moving that one surface to the small
drawing, so a single drawing covers its band and its sign-in page. That is the right call. The size law picks a
drawing per surface, and two drawings on one screen are harder to reason about than a 4 px change.

### Rules

- **Do not redraw, recolour, crop or rotate the mark.** Use the files as they are. The rays' angles, the disc
  radius and the page curve are the drawing. A mark rebuilt by eye is a different mark.
- **The sun is always gold `#F7B500`.** It does not invert, tint, or follow the theme. Only the book changes ink.
- **The book follows the ground.** Indigo on light, white on dark. An indigo book on a dark ground disappears, and
  that is the most likely mistake.
- **Clear space is the radius of the sun's disc**, 26 units in the mark's own coordinates, around 16% of the mark's
  height, on all four sides. Nothing enters it. Not type, not a rule, not an edge, not another logo.
- **Minimum size is 24 px tall** for the transparent mark and **16 px** for a tile, which is the small variant under
  the size law. Below 16 px use no mark. The transparent mark has no small variant, so it stops at 24 px.
- **Do not scale one drawing past its range to avoid swapping files.** The seven-ray drawing at 16 px, or the
  five-ray drawing on a 512 px app icon, breaks the size law in the two directions it exists to prevent.
- **Do not put the transparent mark on gold, on a photograph, or on the dawn wash.** It needs a plain light ground
  or its own tile.
- **Do not add a containing shape, outline, shadow or glow** to the transparent mark. The tile is the one approved
  container.
- **Do not pair the mark with a teacher's name as a lockup.** The mark is Afterword's. A teacher is named in type,
  as *The teacher layer* sets out below.
- **The wordmark is live type.** It is set in Satoshi Bold, with a smaller line beneath it in Satoshi at `0.75rem`
  in `--ink-3`. There is no horizontal lockup file. The header composes mark and type at run time. The serif
  `legacy-holmesai-horizontal.png` is the old HolmesAI wordmark and is not the current one.

## The teacher layer

This is the part that is new with Afterword, and it is a brand rule before it is a compliance rule.

**Afterword portrays. It does not impersonate.**
[`policy/TEACHER-POLICY.md`](../policy/TEACHER-POLICY.md) §3 is the authority. The identity is built so that
honouring it is the path of least resistance, rather than a thing someone has to remember.

### One system, every teacher

A teacher gets no mark, no colour and no typeface of their own. The `Pack` type
(`holmes-gpt/src/lib/server/packs/types.ts`) carries no theming field, and it should stay that way. Three reasons,
in order of weight.

1. A per-teacher mark is a step towards a logo for a dead person who did not approve it. That is the line the
   policy draws.
2. Coloured teacher themes would make the portrayal label one more decoration on a skinned page, instead of the one
   constant that follows every answer.
3. Each teacher theme would need its own contrast proof. Two themes take real work. Twenty would not get it.

A teacher is identified by name, dates and a one-line factual summary, set in type, in the system's own tokens. The
`Pack` fields `name`, `born`, `died` and `summary` are the whole visual vocabulary.

### The portrayal label is a brand element

It ships as `holmes-gpt/src/lib/portrayal.ts`. The functions take the teacher from the pack, so the label follows
whoever is answering.

| Form | Text today | Where | Styled as |
|---|---|---|---|
| **Eyebrow** | `AI Practitioner` | above every answer | `.eyebrow`, `0.75rem`, `0.12em`, uppercase, `--ink-3` |
| **Travelling label** | `(AI Practitioner · <teacher>)`, appended | anything copied, shared or emailed | plain text |

**The label and the policy do not agree right now.** Policy §3 asks for "An AI portrayal of [name], drawn from
their public-domain writings" on every conversation. What ships says "AI Practitioner", which names a role rather
than saying that a portrayal is what the reader is looking at. The fuller notice under the composer was removed. A
reader who never copies an answer never sees the teacher's name tied to the word portrayal.

This is recorded rather than fixed. The wording is a judgement call about tone on a quiet page, and it is Ryan's.
The brand position is that some visible form of the policy sentence belongs on the conversation, and the eyebrow
is the place with the least cost.

Rules the compiler cannot enforce.

- **The label does not get smaller, lighter or further away to make a layout work.** `--ink-3` on paper is the
  floor, and `prefers-contrast: more` lifts it to `--ink-2`. If a design cannot fit the label, the design is wrong.
- **The label is never gold, never a badge, never a dismissible tooltip.** It is quiet type that stays on screen. It
  is not a warning the reader can clear.
- **Anything that leaves the app carries the label with it**, including screenshots, cards and clips. That is
  `withPortrayalLabel()`'s job. New share surfaces call it rather than composing their own string.
- **Generated speech is never formatted as a quotation.** Real quotations are set apart and cite book and page. The
  portrayal's own words get no quotation marks, no pull-quote treatment, and no handwriting or signature face.
- **A teacher's portrait, signature or voice is never shown as authentic.** Synthetic media is allowed when it is
  labelled as an AI portrayal, under policy §3.

### Marketing speaks as Afterword

Policy §6. The teacher does not sell. No upsell, no "come back", no subscription prompt in a teacher's voice. The
mark goes on the marketing. A teacher's name does not go on an advertisement as an endorser.

## Colour

Indigo `#3B2A6B` is the brand. It is the app-icon tile, the `theme-color` and the book. Gold `#F7B500` is the sun
and nothing else at full strength. As text or as a UI accent it is a darkened or lightened derivative, because
`#F7B500` on white is 1.8:1 and unreadable. The page itself is warm paper and near-black ink. The full token set,
with the contrast behaviour that makes gold safe, is in [DESIGN-SYSTEM.md](DESIGN-SYSTEM.md) §Colour.

Three rules the compiler cannot enforce.

- **Gold is never text on a light ground.** Use `--accent` at `#8A5D00`, the same hue darkened to 5.5:1 on paper.
  `#F7B500` and `#E8B100` are fills and strokes.
- **Gold is never a status.** There is no gold warning. Status comes from `--danger` and `--success`. Gold stays
  the brand.
- **A colour is never the only signal.** Focus is a 2 px gold outline and an offset. The active nav item is `--ink`
  and `aria-current`.

### The dawn wash

The light theme's page is not flat. `--backdrop` lays a peach-and-pink glow across the middle and lower part of the viewport and a
cooler periwinkle-and-sky glow across the top. First light from below, night still at the top of the frame. Peach
at `rgba(255,140,120,.42)` is the strongest of the four and gives the page its warmth.

Ryan named this a brand element on 2026-12-21, promoted from the decorative footnote it had been. It is the mark's
idea told by the page instead of by a drawing. A sun coming up. The dark theme has its own version, a warm ember
rising through the middle of a deep teal-navy ground, which is why the dark theme is not an inversion.

What the promotion does and does not license.

- **It is a ground, not a surface.** Content sits on `--surface-glass` above it. Nothing is read off it.
- **It stays behind everything, at full bleed.** `.backdrop` is `position: fixed`, `z-index: -1`,
  `pointer-events: none`, mounted once globally. A page sets no background of its own and mounts no second one.
- **No unboxed text, transparent mark or control sits directly on it.** Its contrast varies across the viewport, so
  nothing on it can be proven legible.
- **No piece of it is cropped out as a swatch, gradient or brand colour.** Peach is a brand colour as this wash,
  not as a fill. There is no `--peach` token to paint a button with, by design.
- **The stops are the artwork.** Do not reorder, recolour or re-angle the four light stops or the two dark ones to
  suit a page.

## Voice

Plain, warm, unhurried, second person. Declarative rather than hedged, and instructive rather than salesy. No
exclamation marks, no "unlock", no "revolutionise".

Afterword speaks as itself and says what it is. An AI portrayal drawn from public-domain writing, and not the
teacher. A teacher's register belongs to the portrayal, inside a conversation, under the label. It is not the voice
of the product's own copy, its buttons, its emails or its marketing.

## What is inconsistent today

Found while reading what ships at `5a65097`. Recorded rather than fixed. Each is a decision for Ryan.

1. **The portrayal label no longer carries the policy sentence.** See *The portrayal label is a brand element*
   above. The eyebrow says "AI Practitioner", and the notice under the composer is gone.
2. **The About page points at an image that is not in the repository.** `og:image` and `twitter:image` both point
   at `afterword.netdevs.net/images/holmes-ai-about.jpg`, and `static/images/` has no such file. Social cards for
   the About page have nothing to show.
3. **The legacy HolmesAI artwork is still in `static/images/`.** `Holmes-AI-logo-horizontal.png`,
   `Holmes-AI-logo.png`, `Holmes-AI-logo-192.png` and `og-default.png` carry the pre-redesign serif wordmark and a
   twelve-ray sun. Nothing in `src/` references them. `og-default.png` is the shape of file that social cards
   expect, so the old brand is one careless `og:image` away from shipping under the new name.
4. **Two hosts are in play.** The code is canonical on `afterword.netdevs.net`. The support desk and its env keys
   are on `ernestholmes.us`. A teacher's domain fronting a platform of teachers is a question once a second pack
   is in service.
5. **`static/images/logo.ico` duplicates `static/favicon.ico`** at the same 48 px. It is the five-ray drawing,
   which is correct for an `.ico` under the size law, so this is a duplicate rather than a wrong file. Nothing
   references it. Delete it as housekeeping or leave it.
6. **`packs/holmes/sources.json` still names a HolmesAI path** in `corpusRoot`. That is a path on disk rather than
   a brand name, and renaming it moves a corpus.

Items 2 to 6 are latent. Item 1 is on every answer.

## Where this lives, and why

In the product repository, at `brand/`, rather than as a sibling of `~/Sites/aibacus_brand/`.

`aibacus_brand/` is a separate folder because Aibacus' identity spans decks, investor material and several surfaces
with no single repository. Afterword's artwork ships from `holmes-gpt/static/`, and the tokens have to stay in
lockstep with `src/app.css`. A sibling folder would drift from the CSS within a release. Keeping the system beside
the code it describes means a change to either shows up in the same diff.

This holds while Afterword is one repository. The day a second surface with no shared codebase appears, such as a
marketing site, a deck or a second app, the token files here are the portable form, and lifting `brand/` out to its
own folder becomes the right call. The signal to watch for is a second consumer holding byte-copies. The support
desk is the first, and it is in the table above.
