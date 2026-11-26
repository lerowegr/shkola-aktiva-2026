<script setup lang="ts">
useHead({ title: "Подтверждение приезда" });

const route = useRoute();
const notificationId = computed(() => String(route.params.id));
const { data, error } = await useFetch(() => `/api/cabinet/arrival/${encodeURIComponent(notificationId.value)}`);
const answer = useAction("/api/notifications/arrival");
const answered = ref(false);

watch(notificationId, () => {
  answered.value = false;
  answer.result.value = null;
});

async function choose(choice: number) {
  if (answer.pending.value || answered.value) return;
  const id = notificationId.value;
  const result = await answer.submit({ notificationId: id, choice });
  if (result.ok && id === notificationId.value) answered.value = true;
}
</script>

<template>
  <div>
    <AppHeader />
    <main class="mx-auto max-w-xl px-4 py-8 sm:py-12">
      <section class="border-line bg-card grid gap-5 rounded-3xl border p-5 sm:p-8">
        <h1 v-if="answered || data?.poll.answered" class="font-display text-3xl" role="status">Спасибо за твой ответ</h1>
        <template v-else-if="data?.poll">
          <h1 class="font-display break-words text-3xl">{{ data.poll.title }}</h1>
          <p v-if="data.poll.body" class="text-ink-soft whitespace-pre-line break-words">{{ data.poll.body }}</p>
          <div class="grid gap-2" role="group" aria-label="Варианты ответа">
            <UiButton
              v-for="(option, index) in data.poll.options"
              :key="index"
              variant="ghost"
              :disabled="answer.pending.value"
              class="h-auto whitespace-normal break-words"
              @click="choose(index)"
            >
              <span class="min-w-0">{{ option }}</span>
            </UiButton>
          </div>
          <UiNotice v-if="answer.result.value && !answer.result.value.ok" :ok="false" :message="answer.result.value.message" />
        </template>
        <p v-else-if="error" class="text-ink-soft" role="alert">Опрос недоступен. Обратись к организаторам.</p>
        <p v-else class="text-ink-soft" role="status">Открываем опрос…</p>
      </section>
    </main>
  </div>
</template>
