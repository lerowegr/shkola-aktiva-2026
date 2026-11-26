import { z } from "zod";

import { MAX_ARRIVAL_OPTIONS } from "~~/lib/participation/arrival-poll";
import { saveArrivalChoice } from "~~/lib/participation/arrival-responses";
import { requireSignedIn } from "~~/server/utils/session";

const notificationId = z.string().min(1).max(40);
const schema = z.union([
  z.object({ notificationId, choice: z.number().int().min(0).max(MAX_ARRIVAL_OPTIONS - 1) }),
  z.object({ notificationId, attending: z.boolean() }),
]);

export default defineAction(schema, async ({ body, event }) => {
  const user = await requireSignedIn(event);
  const response = "choice" in body
    ? await saveArrivalChoice(body.notificationId, body.choice, { id: user.id })
    : await saveArrivalChoice(body.notificationId, body.attending ? 0 : 1, { id: user.id }, true);
  const ok = response !== "unavailable";
  return { ok, message: ok ? "Спасибо за твой ответ" : "Опрос недоступен. Обратись к организаторам." };
});
