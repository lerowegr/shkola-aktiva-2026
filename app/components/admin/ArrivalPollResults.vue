<script setup lang="ts">
const { data, status, refresh } = await useFetch("/api/admin/broadcast/arrival-results", {
  key: "arrival-results",
});

const counts = computed(() => {
  const poll = data.value?.poll;
  if (!poll) return [];
  const totals = new Map<number | null, number>();
  for (const { choice } of poll.recipients) totals.set(choice, (totals.get(choice) ?? 0) + 1);
  return [
    ...poll.options.map((label, index) => ({ label, count: totals.get(index) ?? 0 })),
    { label: "Без ответа", count: totals.get(null) ?? 0 },
  ];
});

function label(choice: number | null) {
  return choice === null ? "Без ответа" : data.value?.poll?.options[choice];
}
</script>

<template>
  <section class="bg-card border-line flex flex-col gap-3 rounded-3xl border p-5">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div>
        <h2 class="font-semibold">Ответы на последнюю рассылку</h2>
        <p v-if="data?.poll" class="text-ink-soft text-sm">{{ mskFormat(data.poll.sentAt, "d MMMM, HH:mm") }} МСК</p>
      </div>
      <button type="button" class="text-accent min-h-10 text-sm font-medium disabled:opacity-50" :disabled="status === 'pending'" @click="refresh()">
        Обновить
      </button>
    </div>

    <p v-if="status === 'error'" class="text-danger text-sm">Не удалось загрузить ответы.</p>
    <template v-else-if="data?.poll">
      <ul class="bg-paper grid gap-2 rounded-2xl p-3 text-sm sm:grid-cols-2">
        <li v-for="(summary, index) in counts" :key="index" class="break-words">{{ summary.label }} · <strong>{{ summary.count }}</strong></li>
      </ul>
      <ul class="divide-line divide-y text-sm">
        <li v-for="recipient in data.poll.recipients" :key="recipient.id" class="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] items-center gap-3 py-2">
          <span class="min-w-0 break-words">{{ recipient.name }}</span>
          <span class="text-ink-soft min-w-0 break-words">{{ label(recipient.choice) }}</span>
        </li>
      </ul>
    </template>
    <p v-else class="text-ink-soft text-sm">{{ status === "pending" ? "Загружаем ответы…" : "Рассылку с подтверждением приезда ещё не отправляли." }}</p>
  </section>
</template>
