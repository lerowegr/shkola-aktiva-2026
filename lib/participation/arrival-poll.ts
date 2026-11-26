export const ARRIVAL_INVITATION = {
  title: "Привет!",
  body: [
    "До Школы Актива осталось меньше суток, нам нужно финальное понимание о твоем пребывание в стенах Лесного Озера.",
    "Подтверди участие в проекте кнопкой ниже 👇",
    "Если твои планы не поменялись, то мы ждем тебя с 6:30 до 7:10 на Ленинградском проспекте 49/2 (м. Аэропорт)",
  ].join("\n\n"),
};

export const ARRIVAL_ANSWERS = [
  { value: true, label: "Буду", code: "yes" },
  { value: false, label: "поменялись планы", code: "no" },
] as const;

const ARRIVAL_KEY = "sha-arrival:";

export function arrivalPollKeyPrefix(seasonId: string): string {
  return `${ARRIVAL_KEY}${seasonId}:`;
}

export function isArrivalPollKey(key: string | null): boolean {
  return key?.startsWith(ARRIVAL_KEY) ?? false;
}
