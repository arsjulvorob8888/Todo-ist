import { createElement, type ReactNode } from "react";
import { nextCelebration, parseCelebration } from "@/lib/dates";
import { contactCelebrationMonth } from "@/lib/people";

export type BirthdayPerson = {
  id: string;
  name: string;
  birthday: string;
  kind?: "birthday" | "holiday";
};

export type UpcomingBirthday = {
  id: string;
  name: string;
  dateLabel: string;
  countdown: string;
  days: number;
};

const SHORT_MONTHS = [
  "янв",
  "фев",
  "мар",
  "апр",
  "май",
  "июн",
  "июл",
  "авг",
  "сен",
  "окт",
  "ноя",
  "дек",
] as const;

export function birthdayDateLabel(raw: string): string {
  const parsed = parseCelebration(raw ?? "");
  if (!parsed || parsed.month < 1 || parsed.month > 12) return (raw ?? "").trim();
  return `${parsed.day} ${SHORT_MONTHS[parsed.month - 1]}`;
}

export function birthdayCountdown(days: number): string {
  if (days <= 0) return "сегодня";
  if (days === 1) return "завтра";
  return `через ${days} дн.`;
}

/**
 * До трёх ближайших дней рождения от `today`, с переходом через Новый год.
 * Праздники (`holiday`) и пустые или невозможные даты не входят.
 * 29 февраля без года или в високосный год остаётся: ближайший день считает
 * `nextCelebration` (в невисокосный год это 28 февраля, без Invalid Date).
 */
export function upcomingBirthdays(
  contacts: readonly BirthdayPerson[],
  today: string,
  limit = 3,
): UpcomingBirthday[] {
  const rows: UpcomingBirthday[] = [];
  for (const person of contacts) {
    if (person.kind !== "birthday") continue;
    const raw = person.birthday ?? "";
    if (contactCelebrationMonth(raw) == null) continue;
    const next = nextCelebration(raw, today);
    if (!next || next.days < 0) continue;
    rows.push({
      id: person.id,
      name: person.name,
      dateLabel: birthdayDateLabel(raw),
      countdown: birthdayCountdown(next.days),
      days: next.days,
    });
  }
  rows.sort(
    (a, b) => a.days - b.days || a.name.localeCompare(b.name, "ru") || a.id.localeCompare(b.id),
  );
  return rows.slice(0, Math.max(0, limit));
}

/** Компактная полоса в левой колонке «Сегодня». Пустой список не занимает место в сетке. */
export function TodayBirthdays({
  contacts,
  today,
}: {
  contacts: readonly BirthdayPerson[];
  today: string;
}): ReactNode {
  const rows = upcomingBirthdays(contacts, today);
  if (rows.length === 0) return null;
  return createElement(
    "a",
    {
      href: "/people",
      "data-testid": "today-birthdays",
      className:
        "block min-w-0 cursor-pointer rounded-card border border-gold/40 bg-panel px-4 py-3 text-inherit no-underline",
    },
    createElement("p", { className: "text-xs tracking-wide text-gold uppercase" }, "Дни рождения"),
    createElement(
      "ul",
      { className: "mt-2 space-y-1" },
      rows.map((row) => {
        const todayRow = row.days === 0;
        return createElement(
          "li",
          {
            key: row.id,
            "data-testid": "today-birthday-row",
            "data-days": String(row.days),
            className: "flex items-baseline gap-2 text-sm",
          },
          createElement(
            "span",
            {
              className: `min-w-0 flex-1 truncate ${todayRow ? "text-gold" : "text-cream"}`,
              title: row.name,
            },
            row.name,
          ),
          createElement(
            "span",
            { className: "shrink-0 whitespace-nowrap text-mist" },
            row.dateLabel,
          ),
          createElement(
            "span",
            {
              className: `min-w-[7.5rem] shrink-0 text-right whitespace-nowrap ${todayRow ? "text-gold" : "text-mist"}`,
            },
            row.countdown,
          ),
        );
      }),
    ),
  );
}
