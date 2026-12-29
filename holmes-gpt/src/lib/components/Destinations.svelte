<script lang="ts">
  import BookOpen from "@lucide/svelte/icons/book-open";
  import Quote from "@lucide/svelte/icons/quote";
  import Sparkles from "@lucide/svelte/icons/sparkles";
  import { history } from "$lib/state/history.svelte";
  import { teachers } from "$lib/state/teachers.svelte";
  import { ui } from "$lib/state/ui.svelte";

  /**
   * The three destinations, as a quiet row. One component for both places that
   * show them, so the home screen and the conversation can never drift apart.
   *
   * Reflections and Treatment belong to the teacher who is answering, and not
   * every teacher offers them: the reflections are authored in Ernest Holmes'
   * idiom, and a treatment exists only where that pack's portrayal includes
   * one. History is your own saved questions, so it is always here.
   */
  let { class: klass = "" }: { class?: string } = $props();

  const offers = $derived(teachers.offers);
</script>

<nav
  class="flex flex-wrap items-center justify-center gap-1 {klass}"
  aria-label="Elsewhere in Afterword"
>
  <button type="button" class="btn btn-ghost btn-sm" onclick={() => ui.open("history")}>
    <BookOpen size={15} /> History{#if history.count > 0}<span class="text-ink-3"
        >&nbsp;({history.count})</span
      >{/if}
  </button>
  {#if offers.library}
    <button type="button" class="btn btn-ghost btn-sm" onclick={() => ui.open("quotes")}>
      <Quote size={15} /> Reflections
    </button>
  {/if}
  {#if offers.treatment}
    <button type="button" class="btn btn-ghost btn-sm" onclick={() => ui.open("treatment")}>
      <Sparkles size={15} /> Treatment
    </button>
  {/if}
</nav>
