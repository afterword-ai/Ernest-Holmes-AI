/**
 * A tiny, dependency-free renderer for the subset of Markdown the model
 * produces: **bold**, *italic*, bullet / numbered lists, headings and
 * paragraphs. Input is HTML-escaped first, so the output is safe to use with
 * `{@html}` even when the text comes from a model or a user.
 */

const ESCAPES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

export function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (c) => ESCAPES[c]);
}

function inline(escaped: string): string {
  return escaped
    .replace(/\*\*(?=\S)(.+?)(?<=\S)\*\*/g, "<strong>$1</strong>")
    .replace(
      /(?<![*\w])\*(?=[^\s*])(.+?)(?<=[^\s*])\*(?![*\w])/g,
      "<em>$1</em>",
    );
}

const BULLET = /^\s*[•\-*]\s+(.*)$/;
const NUMBERED = /^\s*\d+[.)]\s+(.*)$/;
const HEADING = /^\s*#{1,4}\s+(.*)$/;
const QUOTE = /^\s*>\s?(.*)$/;
/** The last line of a quote block when it is a citation: "(Work (1926), p. 3)". */
const CITATION = /^\((.+)\)$/;

type ListKind = "ul" | "ol";

export function renderMarkdown(source: string): string {
  const out: string[] = [];
  let list: ListKind | null = null;

  const closeList = () => {
    if (list) {
      out.push(`</${list}>`);
      list = null;
    }
  };

  const openList = (kind: ListKind) => {
    if (list !== kind) {
      closeList();
      out.push(`<${kind}>`);
      list = kind;
    }
  };

  // Consecutive "> " lines become one blockquote. The server writes cited
  // passages this way (see server/packs/quotes.ts), citation on the last line.
  // A quoted line that ended in two spaces is a hard break: the line belongs
  // with the next one inside a single paragraph. That is how verse keeps its
  // shape — a poem split into one paragraph per line reads as a list, and a
  // poem joined into one line reads as a sentence the teacher never wrote.
  let quote: { text: string; brk: boolean }[] = [];
  const closeQuote = () => {
    if (quote.length === 0) return;
    const last = CITATION.exec(quote[quote.length - 1].text);
    const body = last ? quote.slice(0, -1) : quote;
    const footer = last
      ? `<footer><cite>${inline(escapeHtml(last[1]))}</cite></footer>`
      : "";

    const paras: string[] = [];
    let run: string[] = [];
    for (const line of body) {
      run.push(escapeHtml(line.text));
      if (!line.brk) {
        paras.push(`<p>${run.join("<br>")}</p>`);
        run = [];
      }
    }
    if (run.length) paras.push(`<p>${run.join("<br>")}</p>`);

    out.push(`<blockquote>${paras.join("")}${footer}</blockquote>`);
    quote = [];
  };

  for (const raw of source.replace(/\r\n?/g, "\n").split("\n")) {
    const line = raw.trimEnd();
    const quoted = QUOTE.exec(line);
    if (quoted) {
      closeList();
      // Read the break off the untrimmed line: `line` has lost the spaces.
      const brk = /\S {2,}$/.test(raw);
      if (quoted[1].trim()) quote.push({ text: quoted[1].trim(), brk });
      continue;
    }
    closeQuote();
    if (!line.trim()) {
      closeList();
      continue;
    }

    const heading = HEADING.exec(line);
    if (heading) {
      closeList();
      out.push(`<h3>${inline(escapeHtml(heading[1]))}</h3>`);
      continue;
    }

    const bullet = BULLET.exec(line);
    if (bullet) {
      openList("ul");
      out.push(`<li>${inline(escapeHtml(bullet[1]))}</li>`);
      continue;
    }

    const numbered = NUMBERED.exec(line);
    if (numbered) {
      openList("ol");
      out.push(`<li>${inline(escapeHtml(numbered[1]))}</li>`);
      continue;
    }

    closeList();
    out.push(`<p>${inline(escapeHtml(line))}</p>`);
  }

  closeQuote();
  closeList();
  return out.join("");
}

/** Plain-text version for sharing, e.g. by email. */
export function stripMarkdown(source: string): string {
  return source
    .replace(/\*\*(.+?)\*\*/g, "$1")
    .replace(/(?<![*\w])\*(.+?)\*(?![*\w])/g, "$1")
    .replace(/^\s*#{1,4}\s+/gm, "");
}
