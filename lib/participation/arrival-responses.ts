import { fullName } from "~~/lib/applications/staff";
import { db } from "~~/lib/db";

import { arrivalPollKeyPrefix } from "./arrival-poll";
import { shaAccepted } from "./store";

export async function saveArrivalAnswer(
  notificationId: string,
  attending: boolean,
  recipient: { id: string } | { telegramId: string },
): Promise<boolean> {
  const season = await db.season.findFirst({ where: { isCurrent: true }, select: { id: true } });
  if (!season) return false;

  const result = await db.notification.updateMany({
    where: {
      id: notificationId,
      key: { startsWith: arrivalPollKeyPrefix(season.id) },
      user: {
        ...recipient,
        status: "ACTIVE",
        applications: { some: { ...shaAccepted, seasonId: season.id } },
      },
    },
    data: { arrivalAnswer: attending, readAt: new Date() },
  });
  return result.count === 1;
}

export async function latestArrivalPoll(seasonId: string) {
  const last = await db.notification.findFirst({
    where: { key: { startsWith: arrivalPollKeyPrefix(seasonId) } },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    select: { key: true, createdAt: true },
  });
  if (!last?.key) return null;

  const rows = await db.notification.findMany({
    where: { key: last.key },
    select: {
      id: true,
      arrivalAnswer: true,
      user: {
        select: {
          firstName: true,
          lastName: true,
          middleName: true,
          applications: {
            where: { seasonId },
            take: 1,
            select: { firstName: true, lastName: true, middleName: true },
          },
        },
      },
    },
  });
  const recipients = rows
    .map(({ id, arrivalAnswer, user }) => ({
      id, name: fullName(user.applications[0] ?? user), attending: arrivalAnswer,
    }))
    .sort((a, b) => a.name.localeCompare(b.name, "ru"));

  return { sentAt: last.createdAt, recipients };
}
