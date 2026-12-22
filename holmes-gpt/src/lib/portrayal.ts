// Client-safe labels for the AI portrayal (teacher policy §3). The full pack
// lives server-side; these are what the page says about whoever is answering.
//
// The teacher is no longer fixed, so these are functions of a name. The
// fallback is the default pack's teacher, used before the list has loaded.

import { teachers } from "$lib/state/teachers.svelte";

export const DEFAULT_TEACHER_NAME = "Ernest Holmes";

/** Whoever the visitor is talking to right now. */
export function teacherName(): string {
  return teachers.current?.name ?? DEFAULT_TEACHER_NAME;
}

/** Short label shown above every answer. The role, not a disclaimer. */
export function portrayalEyebrow(): string {
  return "AI Practitioner";
}

/** Carried on anything that leaves the app, where the context does not travel. */
export function portrayalNotice(name = teacherName()): string {
  return `AI Practitioner · ${name}`;
}

/** Appended to text that leaves the app (copy, email), so the label travels with it. */
export function withPortrayalLabel(text: string, name = teacherName()): string {
  return `${text.trimEnd()}\n\n(${portrayalNotice(name)})`;
}
