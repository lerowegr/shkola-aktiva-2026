import type { Bot } from "grammy";

import { saveArrivalAnswer } from "../lib/participation/arrival-responses";

export function registerArrivalBot(bot: Bot) {
  bot.callbackQuery(/^arrive:(yes|no):([a-z0-9-]{1,40})$/, async (ctx) => {
    if (ctx.chat?.type !== "private") {
      await ctx.answerCallbackQuery({ text: "Ответь в личном чате с ботом." });
      return;
    }

    const attending = ctx.match[1] === "yes";
    const ok = await saveArrivalAnswer(ctx.match[2]!, attending, { telegramId: String(ctx.from.id) });
    if (!ok) {
      await ctx.answerCallbackQuery({ text: "Подтверждение недоступно. Напиши организаторам.", show_alert: true });
      return;
    }
    await ctx.answerCallbackQuery({
      text: attending ? "Готово, организаторы знают, что ты приедешь." : "Готово, сообщили организаторам, что твои планы поменялись.",
      show_alert: true,
    });
  });
}
