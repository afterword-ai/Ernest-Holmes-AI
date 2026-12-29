# Afterword Design System v2

Everything here is transcribed from what ships. That means `holmes-gpt/src/app.css` for the live definitions, the
Svelte components in `holmes-gpt/src/lib/components/`, and the deployed stylesheet, which was fetched and compared
token for token. Where this document states a rule that the CSS does not enforce, the rule is marked as such.

The identity and the mark rules are in [BRAND.md](BRAND.md). The machine-readable form is
[`afterword_tokens.css`](afterword_tokens.css) and [`afterword_tokens.json`](afterword_tokens.json).

**The stack.** SvelteKit and Tailwind v4. Tokens are plain CSS custom properties on `:root`, re-exported to
Tailwind through `@theme inline`, so `bg-paper`, `text-ink-3` and `border-line` work as utilities. Nothing is
hard-coded in components. A hex in a `.svelte` file is a bug.

**v2 is a rescope, not a retheme.** The system now serves Afterword, a platform of teacher packs, rather than one
teacher. No token changed value. What changed is that there is one system for every teacher, the portrayal label
became a defined component, and the dawn wash became a named brand element. See [BRAND.md](BRAND.md) §*The teacher
layer*.

---

## 1. Themes

Two themes, both first-class. `data-theme` on `<html>` is resolved before first paint by an inline script in
`app.html` reading `localStorage["holmes:theme"]`, with values `light`, `dark` or `system`, so there is no flash.

- **Light, "paper".** A warm off-white page under a four-corner pastel mesh of coral, pink, periwinkle and sky.
  Airy. See §2.4.
- **Dark, "twilight".** Deep teal-navy glass over a warm ember glow rising from the bottom edge.

The dark theme is not the light theme inverted. The paper is warm, the dark ground is cool, and the accent swaps
from a dark gold to a bright one. Anything built for one theme has to be checked in the other.

There is no third theme, and there is no per-teacher theme. A pack carries no colour of its own, for the reasons in
[BRAND.md](BRAND.md) §*One system, every teacher*.

---

## 2. Colour

### 2.1 Brand constants

These do not change with theme.

| Token | Hex | Role |
|---|---|---|
| `--brand-indigo` | `#3B2A6B` | The mark's body on light, the app-icon tile, `<meta name="theme-color">`. |
| `--brand-gold` | `#F7B500` | The sun in the mark. Never text. |

`--logo-sun` takes `--brand-gold` and holds. `--logo-body` is the one logo token that flips, `#3B2A6B` on light and
`#FFFFFF` on dark.

### 2.2 Semantic tokens

| Token | Light | Dark | Role |
|---|---|---|---|
| `--paper` | `#FAF9F7` | `#061A28` | Page ground, under the backdrop. |
| `--surface` | `#FFFFFF` | `#0F2A3D` | Opaque panels. |
| `--surface-glass` | `rgba(255,255,255,.72)` | `rgba(18,40,58,.62)` | Blurred chrome. Header, chips, cards over the backdrop. |
| `--surface-sunken` | `#F1EFEC` | `rgba(255,255,255,.05)` | Inputs, soft buttons, wells. |
| `--ink` | `#0E0E11` | `#F3F6F9` | Primary text, headings. |
| `--ink-2` | `#34343D` | `#D3DCE6` | Body copy, long form. |
| `--ink-3` | `#4B4B57` | `#B0BDCB` | Muted. Captions, placeholders, the portrayal label. |
| `--line` | `rgba(14,14,17,.12)` | `rgba(255,255,255,.14)` | Hairlines. |
| `--line-strong` | `rgba(14,14,17,.18)` | `rgba(255,255,255,.30)` | Input borders, hover borders. |
| `--accent` | `#8A5D00` | `#F4C24A` | **Gold as text.** Contrast-safe on its own ground. |
| `--accent-bright` | `#E8B100` | `#FFD36B` | **Gold as fill or stroke.** Selection, underline hover, emphasis. |
| `--focus` | `#B07A00` | `#F4C24A` | Focus ring. |
| `--btn-bg` / `--btn-ink` | `#0E0E11` / `#FFFFFF` | `#F3F6F9` / `#061A28` | Primary button. |
| `--user-bubble` / `--user-ink` | `#0E0E11` / `#FFFFFF` | `#F3F6F9` / `#061A28` | The reader's own chat turn. |
| `--danger` | `#B42318` | `#FF8A7A` | Errors, destructive. |
| `--success` | `#12703B` | `#6FDC9A` | Confirmations. |

### 2.3 Contrast behaviour

Gold is the brand's weak point and the token set is built around it. **There are two golds and they are not
interchangeable.**

| Pair | Ratio | Verdict |
|---|---|---|
| `#8A5D00` on `#FAF9F7`, light `--accent` | **5.5:1** | ✅ AA for body text |
| `#F4C24A` on `#061A28`, dark `--accent` | **11.1:1** | ✅ AAA |
| `#F7B500` on `#FFFFFF` | **1.8:1** | ❌ never text, never a thin line |
| `#0E0E11` on `#F7B500` | **11.6:1** | ✅ this is how to use full gold, dark ink on it |
| `#FFFFFF` on `#3B2A6B`, brand indigo | **11.9:1** | ✅ the indigo's text pairing is white |

Rules.

- `--accent` is for text and icons. `--accent-bright` is for fills, strokes and `color-mix()` washes. Swapping them
  is the standard way to break contrast here.
- **No white on gold.** If something has to sit on `#F7B500`, it is `--ink`.
- Gold is never a status colour, and no status is ever gold. `--danger` and `--success` own that job.
- `prefers-contrast: more` is handled. `--ink-2` collapses to `--ink`, `--ink-3` to `--ink-2`, and `--line` to
  `--line-strong`. Keep new tokens inside that ladder so the override keeps working.
- Colour is never the only signal. Focus is a ring and a 3 px offset. The active nav item is `--ink` and
  `aria-current="page"`.

### 2.4 The dawn wash

`--backdrop` is the brand's one piece of atmosphere, and [BRAND.md](BRAND.md) §*The dawn wash* has the rules. The
mechanics are here.

It is a stack of radial gradients over `--paper`, mounted once as `.backdrop`, a fixed layer at `z-index: -1` with
`pointer-events: none`.

| Theme | Stops |
|---|---|
| Light | Peach `rgba(255,140,120,.42)` left edge at 72% down, pink `rgba(255,150,190,.40)` right edge at 78% down, periwinkle `rgba(165,160,255,.35)` top left, sky `rgba(150,190,255,.35)` top right, over `--paper` |
| Dark | Ember `rgba(214,112,70,.55)` centred at 78% down, violet `rgba(120,90,210,.35)` right at 68% down, over a navy-to-slate linear ramp |

Peach is the strongest light stop and the one that gives the page its warmth. It is a brand colour as this wash.
There is no `--peach` token, by design, so it cannot become a fill.

Three mechanics that are easy to get wrong.

- A page sets no background of its own. `.backdrop` is global, and a second one stacks two washes.
- Content sits on `--surface-glass` above it. Unboxed text on the wash has no provable contrast, because the wash
  varies across the viewport.
- `.glass` assumes the wash is behind it. On a plain `--surface` ground it reads as a flat tint.

---

## 3. Type

**Satoshi**, self-hosted variable at `static/fonts/Satoshi-Variable.woff2` with its italic, weights 300 to 900,
`font-display: swap`, under the ITF Free Font License at `static/fonts/FFL.txt`. There is no second family. No
serif, no mono. The legacy serif wordmark is artwork rather than a typeface the brand owns.

```
--font-sans: "Satoshi", ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif;
```

| Role | Size | Line height | Tracking | Weight |
|---|---|---|---|---|
| Display, hero | `clamp(2.25rem, 1.2rem + 4.6vw, 4.25rem)` | `1.04` | `-0.035em` | 600 |
| `h1`–`h4` | Tailwind scale | `1.15` | `-0.02em` | 600 |
| Body | `1rem` | `1.6` | — | 400 |
| Long form (`.prose-holmes`) | `1rem` | `1.7` | — | 400, `--ink-2` |
| Button | `0.9375rem` | `1` | — | 500 |
| Small button, meta | `0.8125rem` | — | — | — |
| Caption, portrayal notice | `0.75rem` | — | — | — |
| Eyebrow (`.eyebrow`) | `0.75rem` | — | `0.12em`, uppercase | 600, `--ink-3` |

Headings are tight at `-0.02em`. The display is tighter at `-0.035em`. Nothing else is tracked apart from the
eyebrow, which is loose and uppercase. Body copy is never tracked and never uppercase.

`.prose-holmes` is the long-form block used by About, Privacy, Support and chat answers. `--ink-2` at `1.7`,
`0.9em` between blocks, `strong` promoted to `--ink` at 700, and links underlined at `--line-strong` with a 3 px
offset that warms to `--accent-bright` on hover. The class name predates the rescope and still says Holmes.

**One face carries the whole platform.** A teacher does not bring a typeface, and a period face for a period
teacher is the kind of flourish that turns a portrayal into a costume. Hierarchy comes from weight and scale.

---

## 4. Space, radius, elevation

**Spacing** is Tailwind's 4 px scale, used as utilities. Page gutters step `1rem`, `2rem`, `3rem` through
`px-4 sm:px-8 lg:px-12` inside `max-w-7xl`. Header height is the token `--header-h` at `4rem`. Sticky things offset
from it rather than from a literal `64px`.

**Radius.** Three values exist.

| Token | Value | For |
|---|---|---|
| `--radius-card` | `1.5rem` | Cards, panels, dialogs |
| `--radius-field` | `0.9rem` | Inputs and textareas |
| `--radius-pill` | `999px` | Buttons, chips, toggles |

Buttons are pills. Cards are round. Inputs sit between. There is no square corner in this UI.

**Elevation.** Three shadows, both themes. Light shadows are blue-tinted and soft. Dark shadows are plain black and
deeper.

| Token | Light | Dark |
|---|---|---|
| `--shadow-sm` | `0 1px 2px rgba(20,20,30,.05), 0 1px 1px rgba(20,20,30,.03)` | `0 1px 2px rgba(0,0,0,.3)` |
| `--shadow-md` (`--shadow-card`) | `0 8px 30px rgba(30,30,60,.08), 0 1px 3px rgba(30,30,60,.05)` | `0 10px 34px rgba(0,0,0,.35)` |
| `--shadow-lg` (`--shadow-float`) | `0 24px 60px rgba(30,30,70,.16), 0 4px 12px rgba(30,30,70,.06)` | `0 28px 70px rgba(0,0,0,.5)` |

---

## 5. Components

Defined in `@layer components` in `app.css`. Build with these before writing new CSS.

### `.glass`
`--surface-glass`, a 1 px `--line`, `blur(22px) saturate(1.4)` and `--shadow-md`. The house surface. Header, chips,
floating panels. It assumes the dawn wash is behind it.

### `.card`
`--radius-card`, `1.25rem` padding. It carries no background of its own. Compose with `.glass` or `bg-surface`.

### `.btn` and variants
Pill, `min-height: 2.75rem`, `0 1.25rem`, weight 500, `0.9375rem`, `scale(.97)` on press, `opacity .45` when
disabled.

| Variant | Appearance |
|---|---|
| `.btn-primary` | `--btn-bg` on `--btn-ink`. Hover drops to `opacity .88`. One emphatic action per view. |
| `.btn-soft` | `--surface-sunken` with `--line`. Hover strengthens the border. |
| `.btn-ghost` | Transparent, `--ink-2`. Hover fills `--surface-sunken`. Nav and toolbars. |
| `.btn-danger` | Transparent with a `--danger` border and label. There is no filled red button. |
| `.btn-sm` | `2.25rem` tall, `0.8125rem`. |
| `.btn-icon` | `2.5rem` square, no padding. It needs an `aria-label`. |

The primary button is ink. Gold is not a call to action in this system. It is the sun in the mark and the focus
ring.

### `.chip`
Pill, glass-like, `2.25rem`, `--ink-2`. Hover lifts 1 px and strengthens the border. Suggested prompts, filters.

### `.field`
`min-height: 2.75rem`, `--radius-field`, `--surface-sunken` on a `--line-strong` border. Focus drops the outline
and uses a `--focus` border with a 3 px `color-mix(--focus 25%)` ring. That is the one place a glow is allowed.

### `.eyebrow`, `.sr-only`, `.rise`
The section kicker, the standard visually-hidden helper, and the entrance animation. `rise` is 450 ms on
`cubic-bezier(.2,.7,.2,1)`, 8 px up with a fade. One motion curve, one distance. Do not invent a second.

### The portrayal label
Three forms, from `holmes-gpt/src/lib/portrayal.ts`. They are a component of the brand, and
[BRAND.md](BRAND.md) §*The portrayal label is a brand element* has the rules that the CSS cannot enforce.

| Form | Export | Rendered by | Styled as |
|---|---|---|---|
| Eyebrow | `portrayalEyebrow()` | `Message.svelte`, above every answer | `.eyebrow` |
| Notice | `portrayalNotice(name)` | nothing today | `text-xs text-ink-3` when it returns |
| Travelling label | `withPortrayalLabel()` | `SharePanel.svelte`, on copy and email | plain text |

Three things to hold to. The label takes `--ink-3` and no smaller size than `0.75rem`. It is never gold, never a
badge, never dismissible. Any new surface that sends text out of the app calls `withPortrayalLabel()` rather than
composing its own string.

The wording that ships says "AI Practitioner" and no longer matches policy §3. [BRAND.md](BRAND.md) records that
and leaves the call to Ryan. Nothing in the CSS changes either way, so this stays a content decision.

### The brand mark
`Logo.svelte` draws the mark inline and themes the book through `--logo-body`. It is the seven-ray drawing, which
is correct because the header renders it at 34 px.

**The mark has two drawings and the size decides which.** Seven rays at **32 px and above**, five rays **below
32 px** and in every favicon or `.ico`. The reasoning, the measurements and the file-by-file assignment are in
[BRAND.md](BRAND.md) §*Two drawings, one mark*. In practice:

- Anything in-product, such as the header, empty states and the about page, sits well above 32 px, so it is the
  seven-ray drawing. `Logo.svelte` is that drawing. Nothing to decide.
- The five-ray surfaces are `static/favicon.svg` and `static/favicon.ico`. If you touch either, keep them on the
  small variant at `brand/assets/afterword-icon-tile-small.svg`.
- The mark below 24 px transparent, or below 16 px at all, is out of range. Use no mark instead.

Do not recolour the mark in CSS beyond `--logo-body`, and do not re-point `Logo.svelte` at an SVG file. The inline
form is what lets the book follow the theme.

### Icons
**Lucide**, through `@lucide/svelte`, default stroke, sized in px at the call site. 16 for inline, 20 to 24 for
controls. There is no custom icon set and none should be drawn.

---

## 6. Accessibility floor

- `:focus-visible` is global at `2px solid var(--focus)` with a `3px` offset and a `0.5rem` radius. Do not remove
  it. `.field` replaces it with an equivalent, and that is the one exception.
- Touch targets are `2.75rem`. `-sm` at `2.25rem` is for dense toolbars rather than primary actions.
- `prefers-reduced-motion: reduce` kills every animation and transition globally. New motion inherits this if it
  uses `animation` or `transition`. JS-driven motion has to check the query itself.
- `prefers-contrast: more` tightens the ink and line ladder, per §2.3. The portrayal label rides that ladder, so it
  lifts from `--ink-3` to `--ink-2` with everything else.
- `color-scheme` is declared per theme, so native form controls and scrollbars follow.

---

## 7. Building a new page so it belongs

1. `<Header />`, then content in `mx-auto max-w-7xl px-4 sm:px-8 lg:px-12`.
2. `.backdrop` is mounted globally. Do not add a second one and do not set a page background.
3. A section opens with an `.eyebrow`, then an `h1` or `h2` at `-0.02em`, then `.prose-holmes` for the copy.
4. Panels are `.glass .card`. Actions are `.btn`, with one `.btn-primary` in view.
5. Colour comes from tokens. If a value is not in §2, it does not belong on the page.
6. If the page shows a teacher's words or sends them anywhere, the portrayal label goes with them.
7. Check it in both themes and at 320 px before calling it done.
