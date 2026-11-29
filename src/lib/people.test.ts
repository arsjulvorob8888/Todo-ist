import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import {
  applyContactEdit,
  applyPersonNoteEdit,
  birthdayFromDateInput,
  birthdayToDateInput,
  contactCelebrationMonth,
  DEFAULT_PEOPLE_FILTERS,
  matchesPeopleFilters,
  peopleFiltersActive,
  resetPeopleFilters,
  validateContactDraft,
  validateNoteText,
  type PeopleCard,
} from "./people.ts";

const memory = new Map<string, string>();
const localStorageMock = {
  getItem: (key: string) => (memory.has(key) ? memory.get(key)! : null),
  setItem: (key: string, value: string) => {
    memory.set(key, String(value));
  },
  removeItem: (key: string) => {
    memory.delete(key);
  },
  clear: () => memory.clear(),
  key: (index: number) => [...memory.keys()][index] ?? null,
  get length() {
    return memory.size;
  },
};
Object.defineProperty(globalThis, "localStorage", { value: localStorageMock, configurable: true });
Object.defineProperty(globalThis, "window", { value: { localStorage: localStorageMock }, configurable: true });

const { usePlanner } = await import("./store.ts");

const anna: PeopleCard = { name: "Анна", group: "День рождения", birthday: "1990-03-15", kind: "birthday" };
const ivan: PeopleCard = { name: "Иван", group: "Семья", birthday: "1988-07-02", kind: "birthday" };
const newYear: PeopleCard = { name: "Новый год", group: "Праздник", birthday: "2020-01-01", kind: "holiday" };
const noDate: PeopleCard = { name: "Без даты", group: "День рождения", birthday: "", kind: "birthday" };
const badDate: PeopleCard = { name: "Сломанная дата", group: "День рождения", birthday: "2024-02-31", kind: "birthday" };

async function hydrated() {
  if (usePlanner.persist.hasHydrated()) return;
  await new Promise<void>((resolve) => {
    const unsub = usePlanner.persist.onFinishHydration(() => {
      unsub();
      resolve();
    });
  });
}

describe("редактирование карточки человека", () => {
  it("меняет имя, дату, категорию и тип и не затирает карточку пустым именем или пустой датой", () => {
    const renamed = applyContactEdit(anna, { name: "  Анна Иванова  ", birthday: "1992-11-20", group: " Семья ", kind: "birthday" });
    assert.equal(renamed.name, "Анна Иванова");
    assert.equal(renamed.birthday, "1992-11-20");
    assert.equal(renamed.group, "Семья");
    assert.equal(renamed.kind, "birthday");

    assert.equal(applyContactEdit(renamed, { name: "   " }), renamed);
    assert.equal(applyContactEdit(renamed, { birthday: "" }), renamed);
    assert.equal(applyContactEdit(renamed, { birthday: "   " }), renamed);
    assert.equal(applyContactEdit(renamed, { birthday: "не дата" }), renamed);
    assert.equal(applyContactEdit(renamed, { birthday: "2024-02-31" }), renamed);
    assert.equal(validateContactDraft({ ...renamed, name: " " }), "Укажите имя");
    assert.equal(validateContactDraft({ ...renamed, birthday: "" }), "Укажите дату");
    assert.equal(validateContactDraft({ ...renamed, birthday: "31.04.2020" }), "Такой даты нет");
  });

  it("сохраняет правку через то же хранилище, что и создание, и не стирает пустую заметку", async () => {
    await hydrated();
    usePlanner.setState({ contacts: [], personNotes: [] });
    usePlanner.getState().addContact({ name: "Анна", group: "День рождения", birthday: "1990-03-15", kind: "birthday" });
    const created = usePlanner.getState().contacts[0];
    assert.ok(created);
    usePlanner.getState().updateContact(created.id, {
      name: "Анна Иванова",
      group: "Семья",
      birthday: "1990-07-02",
      kind: "birthday",
    });
    const saved = usePlanner.getState().contacts.find((item) => item.id === created.id);
    assert.equal(saved?.name, "Анна Иванова");
    assert.equal(saved?.group, "Семья");
    assert.equal(saved?.birthday, "1990-07-02");
    assert.equal(saved?.kind, "birthday");

    usePlanner.getState().updateContact(created.id, { name: "  ", birthday: "" });
    const kept = usePlanner.getState().contacts.find((item) => item.id === created.id);
    assert.equal(kept?.name, "Анна Иванова");
    assert.equal(kept?.birthday, "1990-07-02");

    usePlanner.getState().addPersonNote("Позвонить вечером", created.id);
    const note = usePlanner.getState().personNotes[0];
    assert.ok(note);
    const createdAt = note.created;
    usePlanner.getState().updatePersonNote(note.id, { text: "  Уже созвонились  ", contactId: "" });
    const edited = usePlanner.getState().personNotes.find((item) => item.id === note.id);
    assert.equal(edited?.text, "Уже созвонились");
    assert.equal(edited?.contactId, "");
    assert.equal(edited?.created, createdAt);

    usePlanner.getState().updatePersonNote(note.id, { text: "   " });
    assert.equal(usePlanner.getState().personNotes.find((item) => item.id === note.id)?.text, "Уже созвонились");
    assert.equal(validateNoteText("  "), "Заметка не может быть пустой");
    assert.equal(applyPersonNoteEdit(note, { text: "" }).text, note.text);
  });

  it("не дописывает год, если в дате его не было и поле оставили как есть", () => {
    assert.equal(birthdayToDateInput("15.03"), "2000-03-15");
    assert.equal(birthdayFromDateInput("2000-03-15", "15.03"), "15.03");
    assert.equal(birthdayFromDateInput("1992-03-15", "15.03"), "1992-03-15");
    assert.equal(birthdayFromDateInput("", "1990-03-15"), "");
  });

  it("форма правки и сохранение подключены к разделу «Люди»", () => {
    const source = readFileSync(new URL("../components/more-view.tsx", import.meta.url), "utf8");
    assert.match(source, /data-testid="people-edit"/);
    assert.match(source, /data-testid="people-edit-form"/);
    assert.match(source, /data-testid="people-save"/);
    assert.match(source, /validateContactDraft/);
    assert.match(source, /onUpdate\(editing\.id/);
    assert.match(source, /updateContact/);
    assert.match(source, /updatePersonNote/);
    assert.match(source, /aria-label="Категория"/);
    assert.match(source, /data-testid="people-note-edit"/);
  });
});

describe("фильтр людей по месяцам", () => {
  const people = [anna, ivan, newYear, noDate, badDate];

  it("оставляет только выбранный месяц, а «Все месяцы» показывает и пустую дату", () => {
    assert.deepEqual(
      people.filter((person) => matchesPeopleFilters(person, { ...DEFAULT_PEOPLE_FILTERS, month: 3 })).map((person) => person.name),
      ["Анна"],
    );
    assert.deepEqual(
      people.filter((person) => matchesPeopleFilters(person, { ...DEFAULT_PEOPLE_FILTERS, month: 1 })).map((person) => person.name),
      ["Новый год"],
    );
    assert.deepEqual(
      people.filter((person) => matchesPeopleFilters(person, { ...DEFAULT_PEOPLE_FILTERS, month: 12 })).map((person) => person.name),
      [],
    );
    assert.deepEqual(
      people.filter((person) => matchesPeopleFilters(person, DEFAULT_PEOPLE_FILTERS)).map((person) => person.name),
      ["Анна", "Иван", "Новый год", "Без даты", "Сломанная дата"],
    );
    assert.equal(contactCelebrationMonth(""), null);
    assert.equal(contactCelebrationMonth("   "), null);
    assert.equal(contactCelebrationMonth("2024-02-31"), null);
    assert.equal(contactCelebrationMonth("29.02"), 2);
    assert.equal(contactCelebrationMonth("29.02.2023"), null);
    assert.equal(contactCelebrationMonth("29.02.2024"), 2);
  });

  it("сбрасывает месяц, тип и поиск и снова показывает всех, включая пустую дату", () => {
    const active = { month: 7 as const, kind: "birthday" as const, query: "иван" };
    assert.deepEqual(
      people.filter((person) => matchesPeopleFilters(person, active)).map((person) => person.name),
      ["Иван"],
    );
    assert.equal(peopleFiltersActive(active), true);
    const cleared = resetPeopleFilters();
    assert.deepEqual(cleared, DEFAULT_PEOPLE_FILTERS);
    assert.equal(peopleFiltersActive(cleared), false);
    assert.deepEqual(
      people.filter((person) => matchesPeopleFilters(person, cleared)).map((person) => person.name),
      people.map((person) => person.name),
    );
  });

  it("сочетает месяц с типом и поиском по имени или категории", () => {
    assert.deepEqual(
      people
        .filter((person) => matchesPeopleFilters(person, { month: 7, kind: "holiday", query: "" }))
        .map((person) => person.name),
      [],
    );
    assert.deepEqual(
      people
        .filter((person) => matchesPeopleFilters(person, { month: 0, kind: "holiday", query: "" }))
        .map((person) => person.name),
      ["Новый год"],
    );
    assert.deepEqual(
      people
        .filter((person) => matchesPeopleFilters(person, { month: 7, kind: "all", query: "семья" }))
        .map((person) => person.name),
      ["Иван"],
    );
    assert.deepEqual(
      people.filter((person) => matchesPeopleFilters(person, { month: 0, kind: "all", query: "без" })).map((person) => person.name),
      ["Без даты"],
    );
  });

  it("фильтр месяца выведен в разделе «Люди» вместе со сбросом", () => {
    const source = readFileSync(new URL("../components/more-view.tsx", import.meta.url), "utf8");
    const months = readFileSync(new URL("./people.ts", import.meta.url), "utf8");
    assert.match(source, /data-testid="people-month-filter"/);
    assert.match(source, /Все месяцы/);
    assert.match(source, /PEOPLE_MONTHS\.map/);
    assert.match(months, /Январь/);
    assert.match(months, /Декабрь/);
    assert.match(source, /matchesPeopleFilters/);
    assert.match(source, /data-testid="people-filter-reset"/);
    assert.match(source, /resetPeopleFilters/);
    assert.match(source, /дата не указана/);
  });
});
