import { readArrivalPoll } from "~~/lib/participation/arrival-responses";
import { requireUser } from "~~/server/utils/session";

export default defineEventHandler(async (event) => {
  const user = await requireUser(event);
  const id = getRouterParam(event, "id");
  const poll = id && await readArrivalPoll(id, { id: user.id });
  if (!poll) throw createError({ statusCode: 404, statusMessage: "Опрос недоступен." });
  setHeader(event, "Cache-Control", "private, no-store");
  return { poll };
});
