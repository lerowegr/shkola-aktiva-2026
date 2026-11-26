import { latestArrivalPoll } from "~~/lib/participation/arrival-responses";
import { requireCurrentSeasonId } from "~~/server/utils/season";
import { requirePermission } from "~~/server/utils/session";

export default defineEventHandler(async (event) => {
  await requirePermission(event, "notifications.broadcast");
  return { poll: await latestArrivalPoll(await requireCurrentSeasonId()) };
});
