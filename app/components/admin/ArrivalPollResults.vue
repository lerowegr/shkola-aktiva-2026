<script setup lang="ts">
import { ARRIVAL_ANSWERS } from "~~/lib/participation/arrival-poll";

const { data, status, refresh } = await useFetch("/api/admin/broadcast/arrival-results", {
  key: "arrival-results",
});

const counts = computed(() => {
  const recipients = data.value?.poll?.recipients ?? [];
  return {
    attending: recipients.filter((recipient) => recipient.attending === true).length,
    changed: recipients.filter((recipient) => recipient.attending === false).length,
    pending: recipients.filter((recipient) => recipient.attending === null).length,
  };
});

function label(answer: boolean | null) {
  return ARRIVAL_ANSWERS.find((option) => option.value === answer)?.label ?? "Без ответа";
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
      <ul class="grid gap-1 rounded-2xl bg-paper p-3 text-sm sm:grid-cols-3">
        <li>Буду · <strong>{{ counts.attending }}</strong></li>
        <li>Поменялись планы · <strong>{{ counts.changed }}</strong></li>
        <li>Без ответа · <strong>{{ counts.pending }}</strong></li>
      </ul>
      <ul class="divide-line divide-y text-sm">
        <li v-for="recipient in data.poll.recipients" :key="recipient.id" class="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-2">
          <span class="min-w-0 break-words">{{ recipient.name }}</span>
          <span class="text-ink-soft" :class="{ 'text-ok': recipient.attending === true }">{{ label(recipient.attending) }}</span>
        </li>
      </ul>
    </template>
    <p v-else class="text-ink-soft text-sm">{{ status === "pending" ? "Загружаем ответы…" : "Рассылку с подтверждением приезда ещё не отправляли." }}</p>
  </section>
</template>
