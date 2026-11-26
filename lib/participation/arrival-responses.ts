import { fullName } from "~~/lib/applications/staff";
import { db } from "~~/lib/db";

import { arrivalPollKeyPrefix, savedArrivalChoice, savedArrivalOptions } from "./arrival-poll";
import { shaAccepted } from "./store";

type ArrivalRecipient = { id: string } | { telegramId: string };

async function arrivalForRecipient(notificationId: string, recipient: ArrivalRecipient) {
  const season = await db.season.findFirst({ where: { isCurrent: true }, select: { id: true } });
  if (!season) return null;
  return {
    id: notificationId,
    key: { startsWith: arrivalPollKeyPrefix(season.id) },
    user: {
      ...recipient,
      status: "ACTIVE" as const,
      applications: { some: { ...shaAccepted, seasonId: season.id } },
    },
  };
}

const selectAnswers = { arrivalOptions: true, arrivalChoice: true, arrivalAnswer: true } as const;

export async function readArrivalPoll(notificationId: string, recipient: ArrivalRecipient) {
  const where = await arrivalForRecipient(notificationId, recipient);
  if (!where) return null;
  const row = await db.notification.findFirst({
    where,
    select: { title: true, body: true, ...selectAnswers },
  });
  return row && {
    title: row.title,
    body: row.body,
    options: savedArrivalOptions(row.arrivalOptions),
    answered: savedArrivalChoice(row) !== null,
  };
}

export async function saveArrivalChoice(
  notificationId: string,
  choice: number,
  recipient: ArrivalRecipient,
  legacy = false,
): Promise<"saved" | "answered" | "unavailable"> {
  const where = await arrivalForRecipient(notificationId, recipient);
  if (!where) return "unavailable";
  if (legacy) {
    if (choice !== 0 && choice !== 1) return "unavailable";
    const result = await db.notification.updateMany({
      where: { ...where, arrivalOptions: { isEmpty: true } },
      data: { arrivalAnswer: choice === 0, arrivalChoice: null, readAt: new Date() },
    });
    return result.count === 1 ? "saved" : "unavailable";
  }

  const row = await db.notification.findFirst({ where, select: selectAnswers });
  if (!row) return "unavailable";
  if (!Number.isInteger(choice) || choice < 0 || choice >= savedArrivalOptions(row.arrivalOptions).length) return "unavailable";
  if (savedArrivalChoice(row) !== null) return "answered";

  const result = await db.notification.updateMany({
    where: { ...where, arrivalChoice: null, arrivalAnswer: null },
    data: { arrivalChoice: choice, readAt: new Date() },
  });
  if (result.count === 1) return "saved";
  const current = await db.notification.findFirst({ where, select: selectAnswers });
  return current && savedArrivalChoice(current) !== null ? "answered" : "unavailable";
}

export async function latestArrivalPoll(seasonId: string) {
  const last = await db.notification.findFirst({
    where: { key: { startsWith: arrivalPollKeyPrefix(seasonId) } },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    select: { key: true, createdAt: true, arrivalOptions: true },
  });
  if (!last?.key) return null;

  const rows = await db.notification.findMany({
    where: { key: last.key },
    select: {
      id: true,
      arrivalAnswer: true,
      arrivalChoice: true,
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
    .map(({ id, user, ...answer }) => ({
      id, name: fullName(user.applications[0] ?? user), choice: savedArrivalChoice(answer),
    }))
    .sort((a, b) => a.name.localeCompare(b.name, "ru"));

  return { sentAt: last.createdAt, options: savedArrivalOptions(last.arrivalOptions), recipients };
}
