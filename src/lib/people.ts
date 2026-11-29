import { parseCelebration } from "@/lib/dates";

/** Месяцы для фильтра раздела «Люди». 0 в фильтре — «Все месяцы». */
export const PEOPLE_MONTHS = [
  { id: 1, label: "Январь" },
  { id: 2, label: "Февраль" },
  { id: 3, label: "Март" },
  { id: 4, label: "Апрель" },
  { id: 5, label: "Май" },
  { id: 6, label: "Июнь" },
  { id: 7, label: "Июль" },
  { id: 8, label: "Август" },
  { id: 9, label: "Сентябрь" },
  { id: 10, label: "Октябрь" },
  { id: 11, label: "Ноябрь" },
  { id: 12, label: "Декабрь" },
] as const;

export type PeopleMonth = 0 | (typeof PEOPLE_MONTHS)[number]["id"];
export type PeopleKindFilter = "all" | "birthday" | "holiday";
export type PeopleEventKind = "birthday" | "holiday";

export type PeopleFilters = {
  month: PeopleMonth;
  kind: PeopleKindFilter;
  query: string;
};

export const DEFAULT_PEOPLE_FILTERS: PeopleFilters = {
  month: 0,
  kind: "all",
  query: "",
};

/** Поля карточки человека. Заметки — отдельные записи и правятся своим действием. */
export type PeopleCard = {
  name: string;
  group: string;
  birthday: string;
  kind?: PeopleEventKind;
};

const DEFAULT_GROUP: Record<PeopleEventKind, string> = {
  birthday: "День рождения",
  holiday: "Праздник",
};

export function resetPeopleFilters(): PeopleFilters {
  return { ...DEFAULT_PEOPLE_FILTERS };
}

export function peopleFiltersActive(filters: PeopleFilters) {
  return filters.month !== 0 || filters.kind !== "all" || filters.query.trim() !== "";
}

export function parsePeopleMonth(value: string): PeopleMonth {
  const month = Number(value);
  if (!Number.isInteger(month) || month < 0 || month > 12) return 0;
  return month as PeopleMonth;
}

export function parsePeopleKind(value: string): PeopleKindFilter {
  if (value === "birthday" || value === "holiday") return value;
  return "all";
}

function daysInMonth(year: number, month: number) {
  return new Date(year, month, 0).getDate();
}

/** Месяц события или null, если дата пустая либо календарно невозможная. */
export function contactCelebrationMonth(birthday: string): number | null {
  const parsed = parseCelebration(birthday ?? "");
  if (!parsed || parsed.month < 1 || parsed.month > 12 || parsed.day < 1) return null;
  const year = parsed.year ?? 2004;
  if (parsed.day > daysInMonth(year, parsed.month)) return null;
  return parsed.month;
}

export function contactKind(card: Pick<PeopleCard, "kind" | "group">): PeopleEventKind {
  if (card.kind === "holiday" || card.kind === "birthday") return card.kind;
  return (card.group ?? "").toLowerCase().includes("праздник") ? "holiday" : "birthday";
}

export function contactKindLabel(kind: PeopleEventKind) {
  return DEFAULT_GROUP[kind];
}

export function matchesPeopleFilters(card: PeopleCard, filters: PeopleFilters) {
  const query = filters.query.trim().toLowerCase();
  if (query) {
    const haystack = `${card.name} ${card.group ?? ""}`.toLowerCase();
    if (!haystack.includes(query)) return false;
  }
  if (filters.kind !== "all" && contactKind(card) !== filters.kind) return false;
  if (filters.month === 0) return true;
  return contactCelebrationMonth(card.birthday) === filters.month;
}

export function validateContactDraft(draft: PeopleCard): string | null {
  if (!draft.name.trim()) return "Укажите имя";
  if (draft.kind && draft.kind !== "birthday" && draft.kind !== "holiday") return "Выберите тип события";
  if (!draft.birthday.trim()) return "Укажите дату";
  if (contactCelebrationMonth(draft.birthday) == null) return "Такой даты нет";
  return null;
}

export function validateNoteText(text: string): string | null {
  return text.trim() ? null : "Заметка не может быть пустой";
}

/** Значение для input[type=date]. Если года не было, подставляется 2000 — его не записываем обратно без явной смены. */
export function birthdayToDateInput(raw: string): string {
  const parsed = parseCelebration(raw ?? "");
  if (!parsed || contactCelebrationMonth(raw) == null) return "";
  const year = parsed.year ?? 2000;
  return `${String(year).padStart(4, "0")}-${String(parsed.month).padStart(2, "0")}-${String(parsed.day).padStart(2, "0")}`;
}

export function birthdayFromDateInput(input: string, previous: string): string {
  const next = input.trim();
  if (!next) return "";
  const parsedNext = parseCelebration(next);
  const parsedPrev = parseCelebration(previous ?? "");
  if (
    parsedNext &&
    parsedPrev &&
    parsedPrev.year == null &&
    parsedNext.year === 2000 &&
    parsedNext.month === parsedPrev.month &&
    parsedNext.day === parsedPrev.day &&
    contactCelebrationMonth(previous) != null
  ) {
    return previous.trim();
  }
  return next;
}

/** Возвращает ту же карточку, если правка не проходит проверку: пустое имя, пустая или невозможная дата. */
export function applyContactEdit<T extends PeopleCard>(contact: T, patch: Partial<PeopleCard>): T {
  const hinted = patch.kind !== undefined ? patch.kind : (contact.kind ?? contactKind(contact));
  const kind: PeopleEventKind | undefined = hinted === "holiday" || hinted === "birthday" ? hinted : undefined;
  const draft: PeopleCard = {
    name: patch.name !== undefined ? patch.name : contact.name,
    group: patch.group !== undefined ? patch.group : contact.group,
    birthday: patch.birthday !== undefined ? patch.birthday : contact.birthday,
    kind,
  };
  if (validateContactDraft(draft)) return contact;
  const eventKind: PeopleEventKind = draft.kind === "holiday" ? "holiday" : "birthday";
  return {
    ...contact,
    name: draft.name.trim(),
    group: draft.group.trim() || DEFAULT_GROUP[eventKind],
    birthday: draft.birthday.trim(),
    kind: eventKind,
  };
}

export function applyPersonNoteEdit<T extends { text: string; contactId: string }>(
  note: T,
  patch: { text?: string; contactId?: string },
): T {
  const text = patch.text !== undefined ? patch.text.trim() : note.text;
  if (!text) return note;
  return {
    ...note,
    text,
    contactId: patch.contactId !== undefined ? patch.contactId : note.contactId,
  };
}
