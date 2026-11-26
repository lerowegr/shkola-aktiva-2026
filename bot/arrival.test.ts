import { beforeEach, expect, it, vi } from "vitest";

import { sendBroadcast } from "~~/lib/admin/broadcast";
import { db } from "~~/lib/db";
import { markRead, readInbox } from "~~/lib/notifications/inbox";
import { telegramButton } from "~~/lib/notifications/telegram-sender";
import { processDeliveries } from "~~/lib/notifications/worker";
import { ARRIVAL_INVITATION } from "~~/lib/participation/arrival-poll";
import { latestArrivalPoll, saveArrivalAnswer } from "~~/lib/participation/arrival-responses";
import { resetDatabase } from "~~/lib/test/db";

import { createBot } from "./main";

beforeEach(resetDatabase);

it("показывает две кнопки принятым участникам и сохраняет смену ответа только за получателем", async () => {
  const season = await db.season.create({ data: { slug: "test", title: "Школа", year: 2026, isCurrent: true } });
  const accepted = await db.user.create({ data: { telegramId: "11" } });
  const reserve = await db.user.create({ data: { telegramId: "12" } });
  await db.application.create({
    data: { seasonId: season.id, userId: accepted.id, status: "SUBMITTED", firstName: "Анна", lastName: "Иванова",
      decisions: { create: { stageKind: "INTERVIEW", outcome: "PASSED" } } },
  });
  await db.application.create({
    data: { seasonId: season.id, userId: reserve.id, status: "SUBMITTED",
      decisions: { create: { stageKind: "INTERVIEW", outcome: "RESERVE" } } },
  });
  await db.notificationPreference.create({
    data: { userId: accepted.id, category: "SYSTEM", channel: "TELEGRAM", enabled: false },
  });

  expect(await sendBroadcast({ seasonId: season.id, segment: "sha_arrival", ...ARRIVAL_INVITATION, url: null })).toBe(1);
  const notification = await db.notification.findFirstOrThrow({ where: { userId: accepted.id } });
  expect((await readInbox(accepted.id)).items[0]?.arrival?.attending).toBeNull();
  await markRead(accepted.id, [notification.id]);
  const telegram = vi.fn<NonNullable<Parameters<typeof processDeliveries>[0]["senders"]["telegram"]>>(async () => {});
  const delivery = await processDeliveries({
    senders: { telegram, push: null }, now: new Date(Date.now() + 120_000), gapMs: 0,
  });
  expect(delivery.sent).toBe(1);
  const payload = telegram.mock.calls[0]![1];
  const keyboard = telegramButton(payload, "https://school.example")!.inline_keyboard;
  const yes = `arrive:yes:${notification.id}`;
  const no = `arrive:no:${notification.id}`;
  expect(keyboard).toEqual([[{ text: "Буду", callback_data: yes }, { text: "поменялись планы", callback_data: no }]]);

  const bot = createBot("123456:test-local-no-network");
  bot.botInfo = {
    id: 99, is_bot: true, first_name: "Bot", username: "test_bot",
    can_join_groups: true, can_read_all_group_messages: false, supports_inline_queries: false,
    can_connect_to_business: false, has_main_web_app: false, has_topics_enabled: false,
    allows_users_to_create_topics: false, supports_join_request_queries: false, can_manage_bots: false,
  };
  const reply = vi.fn();
  bot.api.config.use(async (previous, method, payload) => {
    reply(method, payload);
    return { ok: true, result: true } as Awaited<ReturnType<typeof previous>>;
  });
  let serial = 0;
  async function click(callbackData: string, from: number) {
    await bot.handleUpdate({
      update_id: ++serial,
      callback_query: {
        id: String(serial), from: { id: from, is_bot: false, first_name: "Тест" }, chat_instance: "test", data: callbackData,
        message: { message_id: 1, date: 1, chat: { id: from, type: "private", first_name: "Тест" }, text: "Привет!" },
      },
    });
  }

  await click(no, 12);
  expect(reply).toHaveBeenLastCalledWith("answerCallbackQuery", expect.objectContaining({ text: expect.stringContaining("недоступно") }));
  expect(await saveArrivalAnswer(notification.id, false, { id: reserve.id })).toBe(false);
  expect((await latestArrivalPoll(season.id))?.recipients[0]?.attending).toBeNull();
  await click(yes, 11);
  expect((await readInbox(accepted.id)).items[0]?.arrival?.attending).toBe(true);
  await click(no, 11);
  expect((await latestArrivalPoll(season.id))?.recipients).toEqual([
    { id: notification.id, name: "Иванова Анна", attending: false },
  ]);
});
