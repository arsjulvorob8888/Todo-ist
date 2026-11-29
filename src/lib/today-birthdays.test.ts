import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { nextCelebration } from "./dates.ts";
import { TodayBirthdays, upcomingBirthdays, type BirthdayPerson } from "./today-birthdays.ts";

function person(
  id: string,
  name: string,
  birthday: string,
  kind?: "birthday" | "holiday",
): BirthdayPerson {
  return kind ? { id, name, birthday, kind } : { id, name, birthday };
}

const yearWrap: BirthdayPerson[] = [
  person("far", "Борис", "15.12.1980", "birthday"),
  person("holiday", "Новый год", "2020-01-01", "holiday"),
  person("fourth", "Анна", "1992-01-03", "birthday"),
  person("jan", "Глеб", "02.01", "birthday"),
  person("empty", "Дина", "", "birthday"),
  person("broken", "Ева", "31.04.2001", "birthday"),
  person("iso-broken", "Зоя", "2026-02-30", "birthday"),
  person("blank", "Ира", "   ", "birthday"),
  person("no-kind", "Кира", "2026-12-30"),
  person("dec", "Вера", "2020-12-31", "birthday"),
  person("today", "Женя", "2026-12-29", "birthday"),
];

describe("ближайшие дни рождения на «Сегодня»", () => {
  it("берёт только birthday и три ближайших, переходя через Новый год", () => {
    const rows = upcomingBirthdays(yearWrap, "2026-12-29");
    assert.deepEqual(
      rows.map((row) => row.name),
      ["Женя", "Вера", "Глеб"],
    );
    assert.deepEqual(
      rows.map((row) => row.dateLabel),
      ["29 дек", "31 дек", "2 янв"],
    );
    assert.deepEqual(
      rows.map((row) => row.countdown),
      ["сегодня", "через 2 дн.", "через 4 дн."],
    );
    assert.deepEqual(
      rows.map((row) => row.days),
      [0, 2, 4],
    );
    assert.equal(
      rows.some((row) => row.name === "Новый год" || row.name === "Анна" || row.name === "Борис"),
      false,
    );
  });

  it("ставит сегодняшний день рождения первым и сортирует одинаковый день по имени", () => {
    const rows = upcomingBirthdays(
      [
        person("ya", "Яна", "31.12.2010", "birthday"),
        person("far", "Борис", "15.01.1980", "birthday"),
        person("today", "Мария", "29.11.1994", "birthday"),
        person("an", "Анна", "2020-12-31", "birthday"),
      ],
      "2026-11-29",
    );
    assert.deepEqual(
      rows.map((row) => row.name),
      ["Мария", "Анна", "Яна"],
    );
    assert.equal(rows[0]?.countdown, "сегодня");
    assert.equal(rows[0]?.days, 0);
    assert.equal(rows[1]?.days, 32);
    assert.equal(rows[1]?.countdown, "через 32 дн.");
    assert.equal(rows[2]?.countdown, "через 32 дн.");
  });

  it("показывает меньше трёх записей и молчит, если дней рождения нет", () => {
    const few = upcomingBirthdays(
      [
        person("one", "Ольга", "1999-12-30", "birthday"),
        person("holiday", "Новый год", "2020-01-01", "holiday"),
        person("bad", "Ева", "31.04.2001", "birthday"),
      ],
      "2026-12-29",
    );
    assert.equal(few.length, 1);
    assert.equal(few[0]?.name, "Ольга");
    assert.equal(few[0]?.countdown, "завтра");
    assert.equal(few[0]?.dateLabel, "30 дек");

    assert.deepEqual(upcomingBirthdays([], "2026-12-29"), []);
    assert.deepEqual(
      upcomingBirthdays(
        [
          person("holiday", "Новый год", "2020-01-01", "holiday"),
          person("empty", "Дина", "", "birthday"),
          person("spaces", "Ира", "   ", "birthday"),
          person("text", "Лев", "не дата", "birthday"),
          person("april", "Ева", "31.04.2001", "birthday"),
          person("feb", "Зоя", "2026-02-30", "birthday"),
          person("zero", "Нина", "00.06.1990", "birthday"),
          person("month", "Пётр", "2026-13-01", "birthday"),
        ],
        "2026-12-29",
      ),
      [],
    );
  });

  it("безопасно обрабатывает 29 февраля", () => {
    const leap = upcomingBirthdays(
      [person("leap", "Високос", "29.02.2024", "birthday")],
      "2024-02-29",
    );
    assert.equal(leap.length, 1);
    assert.equal(leap[0]?.days, 0);
    assert.equal(leap[0]?.countdown, "сегодня");
    assert.equal(leap[0]?.dateLabel, "29 фев");

    const plain = upcomingBirthdays(
      [person("plain", "Високос", "29.02", "birthday")],
      "2025-03-01",
    );
    const next = nextCelebration("29.02", "2025-03-01");
    assert.ok(next);
    assert.equal(plain.length, 1);
    assert.equal(plain[0]?.days, next.days);
    assert.ok(plain[0] && plain[0].days > 0);
    assert.match(plain[0]?.countdown ?? "", /^через \d+ дн\.$/);
    assert.equal(plain[0]?.dateLabel, "29 фев");

    assert.deepEqual(
      upcomingBirthdays([person("fake", "Нет такого дня", "29.02.2023", "birthday")], "2024-02-29"),
      [],
    );
  });

  it("рисует блок на главной между цитатой дня и карточками «Серия» и «Уровень»", () => {
    const source = readFileSync(new URL("../components/today.tsx", import.meta.url), "utf8");
    const quote = source.indexOf("thought?.period");
    const block = source.indexOf("<TodayBirthdays");
    const series = source.indexOf(">Серия<");
    const level = source.indexOf("Уровень {level.level}");
    const score = source.indexOf("Оценка дня");
    assert.ok(quote !== -1 && block !== -1 && series !== -1 && level !== -1 && score !== -1);
    assert.ok(quote < block && block < series && series < level && block < score);
    const leftColumn = source.slice(
      source.indexOf("md:col-span-2"),
      source.indexOf("sm:grid-cols-2"),
    );
    assert.match(leftColumn, /<TodayBirthdays contacts=\{contacts\} today=\{today\} \/>/);

    const html = renderToStaticMarkup(
      createElement(TodayBirthdays, { contacts: yearWrap, today: "2026-12-29" }),
    );
    assert.match(html, /data-testid="today-birthdays"/);
    assert.match(html, /href="\/people"/);
    assert.match(html, /border-gold\/40/);
    assert.match(html, /bg-panel/);
    assert.match(html, /Дни рождения/);
    assert.match(html, /class="[^"]*text-gold[^"]*"[^>]*>Женя/);
    assert.match(html, /сегодня/);
    const zhenya = html.indexOf("Женя");
    const vera = html.indexOf("Вера");
    const gleb = html.indexOf("Глеб");
    assert.ok(zhenya !== -1 && vera !== -1 && gleb !== -1 && zhenya < vera && vera < gleb);
    assert.equal(html.includes("Новый год"), false);
    assert.equal(html.includes("Анна"), false);
    assert.equal(html.includes("Дина"), false);
    assert.equal(html.includes("Ева"), false);
    assert.equal((html.match(/data-testid="today-birthday-row"/g) ?? []).length, 3);

    const few = renderToStaticMarkup(
      createElement(TodayBirthdays, {
        contacts: [person("one", "Ольга", "1999-12-30", "birthday")],
        today: "2026-12-29",
      }),
    );
    assert.match(few, /Ольга/);
    assert.match(few, /завтра/);
    assert.equal((few.match(/data-testid="today-birthday-row"/g) ?? []).length, 1);

    assert.equal(
      renderToStaticMarkup(createElement(TodayBirthdays, { contacts: [], today: "2026-12-29" })),
      "",
    );
    assert.equal(
      renderToStaticMarkup(
        createElement(TodayBirthdays, {
          contacts: [person("holiday", "Новый год", "2020-01-01", "holiday")],
          today: "2026-12-29",
        }),
      ),
      "",
    );
  });
});
