import { z } from "zod";

import { saveArrivalAnswer } from "~~/lib/participation/arrival-responses";
import { requireSignedIn } from "~~/server/utils/session";

const schema = z.object({ notificationId: z.string().min(1).max(40), attending: z.boolean() });

export default defineAction(schema, async ({ body, event }) => {
  const user = await requireSignedIn(event);
  const ok = await saveArrivalAnswer(body.notificationId, body.attending, { id: user.id });
  return { ok, message: ok ? "Ответ сохранён." : "Подтверждение недоступно. Обратитесь к организаторам." };
});
