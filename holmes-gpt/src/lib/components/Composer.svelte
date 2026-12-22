<script lang="ts">
  import { teacherName } from "$lib/portrayal";
  import { onMount } from "svelte";
  import ArrowUp from "@lucide/svelte/icons/arrow-up";
  import Square from "@lucide/svelte/icons/square";
  import { MAX_MESSAGE_LENGTH } from "$lib/types/chat";
  import { CATEGORIES, preferences } from "$lib/state/preferences.svelte";
  import type { Category } from "$lib/types/chat";
  import StyleToggle from "./StyleToggle.svelte";

  interface Props {
    busy?: boolean;
    placeholder?: string;
    autofocus?: boolean;
    onsend: (text: string) => void;
    onstop?: () => void;
  }

  let {
    busy = false,
    placeholder,
    autofocus = false,
    onsend,
    onstop,
  }: Props = $props();

  let value = $state("");
  let field = $state<HTMLTextAreaElement>();
  // Prevents sending mid-composition (IME) and double submits.
  let composing = false;

  const trimmed = $derived(value.trim());
  const canSend = $derived(trimmed.length > 0 && !busy);
  const nearLimit = $derived(value.length > MAX_MESSAGE_LENGTH * 0.8);

  export function focus() {
    field?.focus();
  }

  function resize() {
    if (!field) return;
    field.style.height = "auto";
    field.style.height = `${Math.min(field.scrollHeight, 200)}px`;
  }

  $effect(() => {
    void value;
    resize();
  });

  onMount(() => {
    // Skip autofocus on touch devices so the keyboard doesn't cover the page.
    if (autofocus && window.matchMedia("(pointer: fine)").matches) field?.focus();
  });

  function submit() {
    if (!canSend) return;
    onsend(trimmed);
    value = "";
    field?.focus();
  }

  function onkeydown(event: KeyboardEvent) {
    if (event.key === "Enter" && !event.shiftKey && !composing && !event.isComposing) {
      event.preventDefault();
      submit();
    }
  }
</script>

<form
  class="glass rounded-[1.75rem] p-3 shadow-float transition-shadow focus-within:border-line-strong"
  onsubmit={(e) => {
    e.preventDefault();
    submit();
  }}
>
  <label for="composer" class="sr-only">Your question</label>
  <textarea
    id="composer"
    bind:this={field}
    bind:value
    {onkeydown}
    oncompositionstart={() => (composing = true)}
    oncompositionend={() => (composing = false)}
    rows="1"
    maxlength={MAX_MESSAGE_LENGTH}
    placeholder={placeholder ?? `Ask ${teacherName()} anything…`}
    enterkeyhint="send"
    autocomplete="off"
    class="block max-h-[200px] w-full resize-none bg-transparent px-2 pt-1.5 pb-2 text-base leading-relaxed text-ink outline-none placeholder:text-ink-3"
  ></textarea>

  <!-- One row of controls, and only things that shape the message being written.
       History, Quotes and Treatment are destinations, so they sit in the page
       footer instead. -->
  <div class="flex items-center justify-between gap-3 pt-1">
    <div class="flex min-w-0 items-center gap-2">
      <StyleToggle />
      <label class="flex min-w-0 items-center gap-1.5 text-sm text-ink-3">
        <span class="sr-only">Topic</span>
        <select
          class="field !min-h-9 w-auto max-w-[9rem] cursor-pointer truncate !rounded-full !py-1 !pr-7 !pl-3 text-sm capitalize"
          value={preferences.category}
          onchange={(e) => preferences.setCategory(e.currentTarget.value as Category | "auto")}
        >
          <option value="auto">Any topic</option>
          {#each CATEGORIES as c (c)}
            <option value={c}>{c}</option>
          {/each}
        </select>
      </label>
    </div>

    <div class="flex items-center gap-3">
      {#if nearLimit}
        <span class="text-xs tabular-nums text-ink-3" aria-live="polite">
          {value.length}/{MAX_MESSAGE_LENGTH}
        </span>
      {/if}

      {#if busy && onstop}
        <button
          type="button"
          class="btn btn-primary btn-icon rounded-full"
          onclick={onstop}
          aria-label="Stop generating"
        >
          <Square size={14} fill="currentColor" />
        </button>
      {:else}
        <button
          type="submit"
          class="btn btn-primary btn-icon rounded-full"
          disabled={!canSend}
          aria-label="Send question"
        >
          <ArrowUp size={18} strokeWidth={2.4} />
        </button>
      {/if}
    </div>
  </div>
</form>
