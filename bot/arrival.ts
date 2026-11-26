import type { Bot } from "grammy";

import { saveArrivalChoice } from "../lib/participation/arrival-responses";

/** Кнопки рассылок, отправленных до перехода на опрос в миниаппе. */
export function registerArrivalBot(bot: Bot) {
  bot.callbackQuery(/^arrive:(yes|no):([a-z0-9-]{1,40})$/, async (ctx) => {
    if (ctx.chat?.type !== "private") {
      await ctx.answerCallbackQuery({ text: "Ответь в личном чате с ботом." });
      return;
    }

    const choice = ctx.match[1] === "yes" ? 0 : 1;
    const result = await saveArrivalChoice(ctx.match[2]!, choice, { telegramId: String(ctx.from.id) }, true);
    await ctx.answerCallbackQuery({
      text: result === "unavailable" ? "Опрос недоступен. Напиши организаторам." : "Спасибо за твой ответ",
      show_alert: true,
    });
  });
}
