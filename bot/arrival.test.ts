import { beforeEach, expect, it, vi } from "vitest";

import { sendBroadcast } from "~~/lib/admin/broadcast";
import { db } from "~~/lib/db";
import { markRead, readInbox } from "~~/lib/notifications/inbox";
import { telegramButton } from "~~/lib/notifications/telegram-sender";
import { processDeliveries } from "~~/lib/notifications/worker";
import { ARRIVAL_INVITATION, arrivalPollKeyPrefix, arrivalPollPath, DEFAULT_ARRIVAL_OPTIONS } from "~~/lib/participation/arrival-poll";
import { latestArrivalPoll, readArrivalPoll, saveArrivalChoice } from "~~/lib/participation/arrival-responses";
import { resetDatabase } from "~~/lib/test/db";

import { createBot } from "./main";

beforeEach(resetDatabase);

it("открывает опрос в миниаппе, сохраняет один выбор и принимает ответы на старые сообщения", async () => {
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

  const options = ["Буду", "Планы поменялись", "Приеду самостоятельно"];
  expect(await sendBroadcast({
    seasonId: season.id, segment: "sha_arrival", ...ARRIVAL_INVITATION, url: null, arrivalOptions: options,
  })).toBe(1);
  const notification = await db.notification.findFirstOrThrow({ where: { userId: accepted.id } });
  expect((await readInbox(accepted.id)).items[0]?.url).toBe(arrivalPollPath(notification.id));
  await markRead(accepted.id, [notification.id]);
  const telegram = vi.fn<NonNullable<Parameters<typeof processDeliveries>[0]["senders"]["telegram"]>>(async () => {});
  const delivery = await processDeliveries({
    senders: { telegram, push: null }, now: new Date(Date.now() + 120_000), gapMs: 0,
  });
  expect(delivery.sent).toBe(1);
  const payload = telegram.mock.calls[0]![1];
  const keyboard = telegramButton(payload, "https://school.example")!.inline_keyboard;
  expect(keyboard).toEqual([[{
    text: "Открыть миниапп",
    web_app: { url: `https://school.example/tg?to=${encodeURIComponent(arrivalPollPath(notification.id))}` },
  }]]);
  expect(await readArrivalPoll(notification.id, { id: accepted.id })).toEqual({
    ...ARRIVAL_INVITATION, options, answered: false,
  });

  expect(await readArrivalPoll(notification.id, { id: reserve.id })).toBeNull();
  expect(await saveArrivalChoice(notification.id, 2, { id: reserve.id })).toBe("unavailable");
  expect(await saveArrivalChoice(notification.id, 3, { id: accepted.id })).toBe("unavailable");
  expect(await saveArrivalChoice(notification.id, 2, { id: accepted.id })).toBe("saved");
  expect(await saveArrivalChoice(notification.id, 0, { id: accepted.id })).toBe("answered");
  expect((await readArrivalPoll(notification.id, { id: accepted.id }))?.answered).toBe(true);
  expect(await latestArrivalPoll(season.id)).toMatchObject({
    options, recipients: [{ id: notification.id, name: "Иванова Анна", choice: 2 }],
  });

  const oldNotification = await db.notification.create({
    data: {
      userId: accepted.id, title: "Старое приглашение", category: "SYSTEM", arrivalAnswer: true,
      key: arrivalPollKeyPrefix(season.id) + "legacy", createdAt: new Date(notification.createdAt.getTime() - 60_000),
    },
  });
  expect(await readArrivalPoll(oldNotification.id, { id: accepted.id })).toMatchObject({
    options: DEFAULT_ARRIVAL_OPTIONS, answered: true,
  });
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

  await click(`arrive:no:${oldNotification.id}`, 12);
  expect(reply).toHaveBeenLastCalledWith("answerCallbackQuery", expect.objectContaining({ text: expect.stringContaining("недоступен") }));
  await click(`arrive:no:${oldNotification.id}`, 11);
  expect((await db.notification.findUnique({ where: { id: oldNotification.id } }))?.arrivalAnswer).toBe(false);
  await click(`arrive:yes:${notification.id}`, 11);
  expect((await db.notification.findUnique({ where: { id: notification.id } }))?.arrivalChoice).toBe(2);
});
