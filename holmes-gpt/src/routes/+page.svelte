<script lang="ts">
  import TeacherPicker from "$lib/components/TeacherPicker.svelte";
  import { teachers } from "$lib/state/teachers.svelte";
  import { onMount } from "svelte";
  import BookOpen from "@lucide/svelte/icons/book-open";
  import Quote from "@lucide/svelte/icons/quote";
  import Sparkles from "@lucide/svelte/icons/sparkles";
  import Composer from "$lib/components/Composer.svelte";
  import Thread from "$lib/components/Thread.svelte";
  import { chat } from "$lib/state/chat.svelte";
  import { history } from "$lib/state/history.svelte";
  import { ui } from "$lib/state/ui.svelte";

  // The opening questions belong to whoever is answering. Until the list loads,
  // fall back to the default teacher's, which the server also defaults to.
  const suggestions = $derived(
    teachers.current?.suggestions?.length
      ? teachers.current.suggestions
      : [
          "How do I pray in the Science of Mind way?",
          "What is a spiritual mind treatment?",
          "Help me let go of fear",
          "What is the Law of Mind?",
          "How can I find my purpose?",
        ],
  );

  let greeting = $state("Welcome");

  // Four at most, so the row can never run past two lines. The pack may offer
  // more, and the rest are reachable once a conversation has started.
  const opening = $derived(suggestions.slice(0, 4));

  onMount(() => {
    const hour = new Date().getHours();
    greeting = hour < 5 ? "Good evening" : hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  });
  $effect(() => {
    teachers.load();
  });
</script>

<svelte:head>
  <title>Afterword: ask {teachers.current?.name ?? "Ernest Holmes"}</title>
  <meta
    name="description"
    content="Afterword puts you in conversation with the teachers of New Thought, drawn from their published writings. Its first teacher is Ernest Holmes, founder of Religious Science and author of The Science of Mind."
  />
</svelte:head>

<!-- svh on phones: the smallest viewport, so the bottom edge is never hidden behind browser toolbars. -->
<div class="flex h-[calc(100svh-var(--header-h))] min-h-0 flex-col md:h-[calc(100dvh-var(--header-h))]">
  {#if chat.empty}
    <div class="min-h-0 flex-1 overflow-y-auto">
      <div class="mx-auto flex min-h-full w-full max-w-7xl flex-col justify-center gap-8 px-4 pt-10 pb-[calc(2.5rem+20svh)] sm:px-8 lg:px-12">
        <div class="rise text-center">
          <p class="eyebrow mb-4">{greeting}</p>
          <h1 class="text-display font-medium text-balance">Sit down with a great teacher. Ask anything.</h1>
        </div>

        <div class="rise mx-auto w-full max-w-2xl" style="animation-delay: 80ms">
          <TeacherPicker />
        </div>

        <div class="rise mx-auto w-full max-w-2xl" style="animation-delay: 80ms">
          <Composer autofocus busy={chat.busy} onsend={(t) => chat.send(t)} onstop={() => chat.stop()} />
        </div>

        <!-- Two lines is the cap. On a phone the row scrolls sideways rather than
             stacking. From sm up, four chips wrap to at most two rows. -->
        <ul
          class="rise -mx-4 flex max-w-2xl snap-x gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-auto sm:flex-wrap sm:justify-center sm:overflow-visible sm:px-0 [&::-webkit-scrollbar]:hidden"
          style="animation-delay: 140ms"
        >
          {#each opening as suggestion (suggestion)}
            <li class="shrink-0 snap-start sm:shrink">
              <button type="button" class="chip whitespace-nowrap" onclick={() => chat.send(suggestion)}>
                {suggestion}
              </button>
            </li>
          {/each}
        </ul>

        <!-- The three destinations, as a quiet row. They were three large cards
             here and three chips inside the composer, which said everything
             twice and made the first screen loud. -->
        <nav
          class="rise flex flex-wrap items-center justify-center gap-1"
          aria-label="Elsewhere in Afterword"
          style="animation-delay: 200ms"
        >
          <button type="button" class="btn btn-ghost btn-sm" onclick={() => ui.open("history")}>
            <BookOpen size={15} /> History{#if history.count > 0}<span class="text-ink-3">&nbsp;({history.count})</span>{/if}
          </button>
          <button type="button" class="btn btn-ghost btn-sm" onclick={() => ui.open("quotes")}>
            <Quote size={15} /> Reflections
          </button>
          <button type="button" class="btn btn-ghost btn-sm" onclick={() => ui.open("treatment")}>
            <Sparkles size={15} /> Treatment
          </button>
        </nav>
      </div>
    </div>
  {:else}
    <Thread />

    <div class="shrink-0 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6">
      <div class="mx-auto max-w-3xl">
        <Composer
          busy={chat.busy}
          placeholder="Ask a follow-up…"
          autofocus
          onsend={(t) => chat.send(t)}
          onstop={() => chat.stop()}
        />
        <!-- The destinations follow the composer here too, since they left it. -->
        <nav class="mt-1 flex flex-wrap items-center justify-center gap-1" aria-label="Elsewhere in Afterword">
          <button type="button" class="btn btn-ghost btn-sm" onclick={() => ui.open("history")}>
            <BookOpen size={15} /> History{#if history.count > 0}<span class="text-ink-3">&nbsp;({history.count})</span>{/if}
          </button>
          <button type="button" class="btn btn-ghost btn-sm" onclick={() => ui.open("quotes")}>
            <Quote size={15} /> Reflections
          </button>
          <button type="button" class="btn btn-ghost btn-sm" onclick={() => ui.open("treatment")}>
            <Sparkles size={15} /> Treatment
          </button>
        </nav>
        <p class="mt-1 text-center text-[0.8125rem] leading-snug font-medium text-ink-2 sm:text-sm">
          Afterword can make mistakes and is not a substitute for medical or mental-health care.
        </p>
      </div>
    </div>
  {/if}
</div>
