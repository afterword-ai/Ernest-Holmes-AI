import Anthropic from "@anthropic-ai/sdk";
import { readFileSync } from "node:fs";
// SvelteKit 3 removed `$env/dynamic/private`; `$app/env/private` replaces it
// but is resolved at build time. ANTHROPIC_API_KEY is injected at runtime by
// the container (or read from the mounted secret above), so it has to come
// from process.env, which is what the dynamic module wrapped anyway.
import type { ResponseStyle } from "$lib/types/chat";
import { hasAuthoredLibrary, relevantQuotes } from "./knowledge";
import { defaultPack, getPack, isServable } from "./packs";
import { CRISIS_NOTE, detectCrisis, portrayalRules } from "./packs/portrayal";
import {
  expandMarkers,
  expandStream,
  retrieve,
  type QuoteRefs,
} from "./packs/quotes";
import { SECURITY_BOUNDARY, STYLE_RULES } from "./prompts";

export const DEFAULT_MODEL = "claude-haiku-5-5";

/**
 * Thinking is on by default from Haiku 5.5 and is billed against max_tokens, so
 * a cap sized for the visible answer needs room on top or replies are cut off.
 */
const THINKING_HEADROOM = 1024;

let client: Anthropic | undefined;
let cachedKey: string | undefined;

/** Docker secret first, then the environment. Result is cached. */
export function apiKey(): string {
  if (cachedKey !== undefined) return cachedKey;
  try {
    const secret = readFileSync(
      "/run/secrets/anthropic_api_key",
      "utf8",
    ).trim();
    if (secret && secret !== "your-anthropic-api-key-here") {
      cachedKey = secret;
      return secret;
    }
  } catch {
    // No secret mounted — fall through to the environment variable.
  }
  cachedKey = process.env.ANTHROPIC_API_KEY?.trim() ?? "";
  return cachedKey;
}

export function isConfigured(): boolean {
  return apiKey() !== "" && apiKey() !== "your-anthropic-api-key-here";
}

function getClient(): Anthropic {
  client ??= new Anthropic({ apiKey: apiKey(), maxRetries: 3 });
  return client;
}

export function model(): string {
  return process.env.ANTHROPIC_MODEL?.trim() || DEFAULT_MODEL;
}

/** Haiku 4.5 rejects `effort` and does not think unless asked. Kept so that
 *  ANTHROPIC_MODEL=claude-haiku-4-5 still works as a rollback. */
function isHaiku45(id: string): boolean {
  return id.startsWith("claude-haiku-4-5");
}

function flag(name: string, fallback: boolean): boolean {
  const v = process.env[name]?.trim().toLowerCase();
  return v ? ["1", "true", "yes"].includes(v) : fallback;
}

function int(name: string, fallback: number, max: number): number {
  const parsed = Number.parseInt(process.env[name] ?? "", 10);
  return Number.isFinite(parsed) && parsed >= 0
    ? Math.min(parsed, max)
    : fallback;
}

export interface TurnMessage {
  role: "user" | "assistant";
  content: string;
}

/** Keeps the last few turns, well-formed for the Messages API. */
export function sanitizeHistory(
  raw: unknown,
  { maxTurns = 6, maxChars = 2000 } = {},
): TurnMessage[] {
  if (!Array.isArray(raw)) return [];

  const clean: TurnMessage[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const { role, content } = item as { role?: unknown; content?: unknown };
    if (
      (role !== "user" && role !== "assistant") ||
      typeof content !== "string" ||
      !content.trim()
    ) {
      continue;
    }
    const text = content.trim().slice(0, maxChars);
    const last = clean[clean.length - 1];
    if (last && last.role === role) {
      last.content = `${last.content}\n\n${text}`.slice(0, maxChars);
    } else {
      clean.push({ role, content: text });
    }
  }

  let window = clean.slice(-maxTurns);
  // The API requires the first turn to be from the user.
  while (window.length > 0 && window[0].role !== "user")
    window = window.slice(1);
  // History is followed by the new user message, so it must end on the assistant.
  while (window.length > 0 && window[window.length - 1].role !== "assistant") {
    window = window.slice(0, -1);
  }
  return window;
}

function personaPrompt(
  pack: ReturnType<typeof defaultPack>,
  style: ResponseStyle,
): string {
  const compact = flag("ANTHROPIC_COMPACT_PROMPT", true);
  const { persona } = pack;
  if (style === "his-words") {
    return compact ? persona.compact : persona.full;
  }
  return compact ? persona.modernCompact : persona.modernFull;
}

type SystemBlocks = string | Anthropic.TextBlockParam[];

function buildSystem(base: string, dynamic: string): SystemBlocks {
  if (!flag("ANTHROPIC_PROMPT_CACHE", true)) return base + dynamic;
  return [
    { type: "text", text: base, cache_control: { type: "ephemeral" } },
    ...(dynamic ? [{ type: "text" as const, text: dynamic }] : []),
  ];
}

/**
 * Belt and braces: even if the model slips, no em or en dash reaches the page.
 * Both are single characters, so this is safe to apply chunk by chunk.
 */
export function removeDashes(text: string): string {
  return text
    .replace(/[ \t]*[\u2014\u2015][ \t]*/g, ", ")
    .replace(/(\d)[ \t]*\u2013[ \t]*(\d)/g, "$1 to $2")
    .replace(/[ \t]*\u2013[ \t]*/g, ", ")
    .replace(/,\s*,/g, ",")
    .replace(/,(?=\s*[.!?:;])/g, "");
}

export interface Usage {
  inputTokens: number;
  outputTokens: number;
  /** USD, at the list price of the model in use. */
  cost: number;
}

export interface ReplyStream {
  /** Resolves with the first text chunk, or throws if the request failed first. */
  first: string;
  /** The remaining chunks, as an async iterable. */
  rest: AsyncIterable<string>;
  done: Promise<{ text: string; usage: Usage }>;
}

interface ChatRequest {
  question: string;
  history: TurnMessage[];
  style: ResponseStyle;
  /** Which teacher to answer as. Falls back to the default pack. */
  packId?: string;
}

interface RawUsage {
  input_tokens?: number;
  output_tokens?: number;
  cache_creation_input_tokens?: number | null;
  cache_read_input_tokens?: number | null;
}

/**
 * The API reports cached prompt tokens separately from `input_tokens`. They
 * count towards the total here, and are priced at the 5-minute cache rates
 * (1.25x to write, 0.1x to read).
 *
 * Haiku 5.5 is $0.10 / $0.50 per million tokens for prompts up to 100K tokens,
 * far above anything this app sends. Haiku 4.5 is $1 / $5.
 */
export function toUsage(u?: RawUsage, modelId = model()): Usage {
  const fresh = u?.input_tokens ?? 0;
  const written = u?.cache_creation_input_tokens ?? 0;
  const read = u?.cache_read_input_tokens ?? 0;
  const outputTokens = u?.output_tokens ?? 0;
  const [inputRate, outputRate] = isHaiku45(modelId)
    ? [1e-6, 5e-6]
    : [0.1e-6, 0.5e-6];
  return {
    inputTokens: fresh + written + read,
    outputTokens,
    cost:
      (fresh + written * 1.25 + read * 0.1) * inputRate +
      outputTokens * outputRate,
  };
}

/** The model's safety classifiers declined the request (an HTTP 200, not an error). */
export class ModelRefusal extends Error {
  constructor() {
    super("The model declined to answer.");
    this.name = "ModelRefusal";
  }
}

/**
 * Starts a streamed completion and waits for the first token, so failures
 * (auth, rate limit, overload) surface as a normal HTTP error instead of a
 * half-open stream.
 */
async function open(
  system: SystemBlocks,
  messages: TurnMessage[],
  maxTokens: number,
  signal?: AbortSignal,
): Promise<ReplyStream> {
  const modelId = model();
  const stream = getClient().messages.stream(
    {
      model: modelId,
      ...(isHaiku45(modelId)
        ? { max_tokens: maxTokens }
        : {
            max_tokens: maxTokens + THINKING_HEADROOM,
            output_config: { effort: "low" as const },
          }),
      system,
      messages,
    },
    { signal },
  );

  const queue: string[] = [];
  let wake: (() => void) | undefined;
  let finished = false;
  let failure: unknown;

  stream.on("text", (delta) => {
    queue.push(removeDashes(delta));
    wake?.();
  });

  const done = stream.finalMessage().then(
    (message) => {
      finished = true;
      if (message.stop_reason === "refusal") {
        failure = new ModelRefusal();
        wake?.();
        throw failure;
      }
      wake?.();
      const text = removeDashes(
        message.content.map((b) => (b.type === "text" ? b.text : "")).join(""),
      );
      return { text, usage: toUsage(message.usage, modelId) };
    },
    (error) => {
      finished = true;
      failure = error;
      wake?.();
      throw error;
    },
  );
  // Avoid an unhandled rejection if nobody awaits `done` after a failed start.
  done.catch(() => {});

  const next = async (): Promise<string | undefined> => {
    while (queue.length === 0) {
      if (finished) {
        if (failure) throw failure;
        return undefined;
      }
      await new Promise<void>((resolve) => (wake = resolve));
    }
    return queue.shift();
  };

  const first = await next();
  if (first === undefined) {
    throw new Error("The model returned an empty response.");
  }

  async function* rest() {
    for (;;) {
      const chunk = await next();
      if (chunk === undefined) return;
      yield chunk;
    }
  }

  return { first, rest: rest(), done };
}

/** The chosen teacher, or the default when none was asked for or it cannot be served. */
export function resolvePack(packId?: string) {
  if (packId) {
    const pack = getPack(packId);
    if (pack && isServable(pack)) return pack;
  }
  return defaultPack();
}

export async function streamChat(
  { question, history, style, packId }: ChatRequest,
  signal?: AbortSignal,
): Promise<ReplyStream> {
  const pack = resolvePack(packId);

  // The paraphrase bank is written in Ernest Holmes' idiom and is his alone.
  // Handing it to another teacher's portrayal would put his turns of phrase in
  // their mouth, so only the pack that owns it sees it.
  const quotes = hasAuthoredLibrary(pack.id)
    ? relevantQuotes(question, int("ANTHROPIC_MAX_QUOTES", 1, 2)).map((q) =>
        q.length > 220 ? `${q.slice(0, 219)}…` : q,
      )
    : [];

  // These lines are authored paraphrase in Holmes' idiom, not verbatim
  // quotation (see src/lib/server/knowledge.ts). Labelling them "QUOTES" in the
  // system prompt invited the model to present them to users as Holmes' own
  // words, with quotation marks and sometimes a title. They are framed as
  // thematic material instead, with an explicit instruction not to cite them.
  const dynamic = quotes.length
    ? `\n\n**THEMATIC REFERENCE (paraphrase, NOT verbatim Holmes):**\n${quotes
        .map((q, i) => `${i + 1}. ${q}`)
        .join(
          "\n",
        )}\n\nUse these only as a steer on theme and register. Do not reproduce them as direct quotations, do not wrap them in quotation marks, and do not attribute them to Ernest Holmes or to any of his books.`
    : "";

  // The crisis check reads the newest question and the last few user turns, so
  // a disclosure earlier in the thread still triggers it.
  const recentUser = history
    .filter((m) => m.role === "user")
    .slice(-3)
    .map((m) => m.content);
  const crisis = detectCrisis(question, ...recentUser) ? CRISIS_NOTE : "";

  // The teacher's own words, retrieved for this question. Goes in the dynamic
  // block rather than the cached one: it changes every turn.
  const { block: passages, refs } = retrieve(pack.id, question);

  const system = buildSystem(
    `${personaPrompt(pack, style)}\n\n${portrayalRules(pack.name)}\n\n${STYLE_RULES}\n\n${SECURITY_BOUNDARY}`,
    dynamic + passages + crisis,
  );

  const reply = await open(
    system,
    [...history, { role: "user", content: question }],
    int("ANTHROPIC_MAX_TOKENS", 700, 4000),
    signal,
  );
  // Always wrapped, even with nothing retrieved: the wrapper is also what stops
  // a model-typed "> " line from rendering as a verified quote.
  return withQuotes(reply, refs);
}

/**
 * Swaps [[Qn]] markers for the stored passages, in the stream and in the final
 * text alike, so what is shown and what is saved to history match.
 */
export async function withQuotes(
  reply: ReplyStream,
  refs: QuoteRefs,
): Promise<ReplyStream> {
  async function* all() {
    yield reply.first;
    yield* reply.rest;
  }
  const expanded = expandStream(all(), refs);
  const head = await expanded.next();
  const done = reply.done.then((d) => ({
    ...d,
    text: expandMarkers(d.text, refs),
  }));
  // Same guard as open(): a visitor who closes the tab aborts the stream, and
  // an unawaited rejection here would take the whole server down.
  done.catch(() => {});
  return { first: head.done ? "" : head.value, rest: expanded, done };
}

/**
 * Compose a treatment in the chosen teacher's own form.
 *
 * This used to read `defaultPack()` twice and ignore the picker, so every
 * teacher's treatment came out in Ernest Holmes' Science of Mind form under
 * her own name — including Mary Baker Eddy, whose tradition rejects that form.
 * The caller must pass a pack whose portrayal includes a treatment; the old
 * `?? TREATMENT_PROMPT` fallback is gone, because falling back is precisely
 * what went wrong.
 */
export async function streamTreatment(
  intention: string,
  packId?: string,
  signal?: AbortSignal,
): Promise<ReplyStream> {
  const pack = resolvePack(packId);
  const treatment = pack.persona.treatment;
  if (!treatment) {
    throw new Error(`${pack.name} offers no treatment form.`);
  }

  const system = buildSystem(
    `${treatment}\n\n${portrayalRules(pack.name)}\n\n${STYLE_RULES}\n\n${SECURITY_BOUNDARY}`,
    detectCrisis(intention) ? CRISIS_NOTE : "",
  );
  return open(
    system,
    [
      {
        role: "user",
        content: `The intention for this treatment: ${intention}`,
      },
    ],
    1400,
    signal,
  );
}

export interface PublicError {
  status: number;
  message: string;
  /** Show an in-character fallback blessing for infrastructure failures. */
  fallback: boolean;
}

/** True when Anthropic refused the request because of the account's spend limit or credit. */
function isAccountLimit(error: unknown): boolean {
  if (!(error instanceof Anthropic.APIError) || error.status !== 400) {
    return false;
  }
  const body = error.error as { error?: { message?: unknown } } | undefined;
  const detail = body?.error?.message;
  const text = `${typeof detail === "string" ? detail : ""} ${error.message}`;
  return /usage limit|credit balance/i.test(text);
}

/** Maps SDK errors to a safe status/message — upstream codes are never leaked. */
export function describeError(error: unknown): PublicError {
  if (error instanceof ModelRefusal) {
    return {
      status: 400,
      message:
        "That question could not be answered here. Please rephrase it and try again.",
      fallback: false,
    };
  }

  const status =
    error instanceof Anthropic.APIError ? (error.status ?? 0) : undefined;

  // A spent usage limit or an empty credit balance also comes back as a 400,
  // but it is an account problem, not something wrong with the question.
  if (status === 401 || status === 403 || isAccountLimit(error)) {
    return {
      status: 503,
      message:
        "The assistant is not available right now. Please try again later.",
      fallback: true,
    };
  }
  if (status === 429) {
    return {
      status: 429,
      message:
        "We are experiencing high demand. Please wait a moment and try again.",
      fallback: false,
    };
  }
  if (status === 400 || status === 413 || status === 422) {
    return {
      status: 400,
      message:
        "That question could not be processed. Please rephrase it and try again.",
      fallback: false,
    };
  }
  return {
    status: status && status >= 500 ? 503 : 502,
    message:
      "The service is temporarily unavailable. Please try again in a few moments.",
    fallback: true,
  };
}
