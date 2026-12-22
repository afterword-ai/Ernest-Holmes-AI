import { json } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";
import { DEFAULT_PACK_ID, servablePacks } from "$lib/server/packs";
import { hasPassages, passageCount } from "$lib/server/packs/passages";

/**
 * The teachers a visitor may talk to: only packs that are available AND have a
 * written portrayal. A pack still in review never appears here, so the picker
 * cannot offer something the server would refuse.
 */
export const GET: RequestHandler = async () => {
  const teachers = servablePacks().map((pack) => ({
    id: pack.id,
    name: pack.name,
    born: pack.born,
    died: pack.died,
    summary: pack.summary,
    works: pack.sources.works.length,
    /** How many of their own passages can be quoted and cited. */
    passages: hasPassages(pack.id) ? passageCount(pack.id) : 0,
    suggestions: pack.suggestions ?? [],
  }));
  return json({ teachers, default: DEFAULT_PACK_ID });
};
