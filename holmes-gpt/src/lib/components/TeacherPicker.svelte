<script lang="ts">
  import { teachers } from "$lib/state/teachers.svelte";

  // One teacher is not a choice: show the picker only when there is something
  // to choose between.
  const show = $derived(teachers.list.length > 1);
  const current = $derived(teachers.current);
</script>

{#if show}
  <div class="flex flex-wrap items-center justify-center gap-2 text-sm">
    <label for="teacher" class="text-ink-3">Talking with</label>
    <!-- The teacher's name is the one thing on this row worth reading at a
         glance, so it runs 4px above the label and the dates beside it. -->
    <select
      id="teacher"
      class="min-h-11 rounded-full border border-line bg-surface px-4 text-lg font-medium text-ink"
      value={teachers.selected}
      onchange={(e) => teachers.select(e.currentTarget.value)}
    >
      {#each teachers.list as teacher (teacher.id)}
        <option value={teacher.id}>{teacher.name}</option>
      {/each}
    </select>
    {#if current}
      <span class="text-ink-3">
        {current.born}&ndash;{current.died}
        {#if current.passages > 0}
          &middot; {current.passages.toLocaleString()} passages of their own writing
        {/if}
      </span>
    {/if}
  </div>
{/if}
