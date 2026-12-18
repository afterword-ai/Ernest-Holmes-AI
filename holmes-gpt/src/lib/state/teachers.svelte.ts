import { safeStorage } from "$lib/utils/storage";

const KEY = "afterword:teacher";

export interface Teacher {
  id: string;
  name: string;
  born: number;
  died: number;
  summary: string;
  works: number;
  /** Passages of their own writing that can be quoted and cited. */
  passages: number;
  suggestions: string[];
}

/**
 * Who the visitor is talking to.
 *
 * The list comes from the server, which offers only packs that are available
 * and have a written portrayal. A stored choice is honoured only if it is
 * still on that list, so a teacher withdrawn from service cannot be revived by
 * an old value in someone's browser.
 */
class Teachers {
  list = $state<Teacher[]>([]);
  selected = $state<string | undefined>(undefined);
  loaded = $state(false);

  get current(): Teacher | undefined {
    return this.list.find((t) => t.id === this.selected);
  }

  async load() {
    if (this.loaded) return;
    try {
      const res = await fetch("/api/teachers");
      if (!res.ok) return;
      const data = (await res.json()) as {
        teachers: Teacher[];
        default: string;
      };
      this.list = data.teachers;

      const saved = safeStorage.get(KEY);
      this.selected =
        saved && data.teachers.some((t) => t.id === saved)
          ? saved
          : (data.teachers.find((t) => t.id === data.default)?.id ??
            data.teachers[0]?.id);
      this.loaded = true;
    } catch {
      // Offline or the endpoint is down: the server falls back to its default
      // teacher, so leaving the picker empty is better than blocking the chat.
    }
  }

  select(id: string) {
    if (!this.list.some((t) => t.id === id)) return;
    this.selected = id;
    safeStorage.set(KEY, id);
  }
}

export const teachers = new Teachers();
