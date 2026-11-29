import { create } from "zustand";
import { persist } from "zustand/middleware";
import { useEffect, useState } from "react";
import { addDays, dayKey, endOfDayMs } from "@/lib/dates";
import { applyContactEdit, applyPersonNoteEdit } from "@/lib/people";

export type Board = { id: string; name: string; color: string; inbox: boolean; source?: "kremlin"; updatedAt?: number };
export type Mark = { id: string; name: string; color: string };
export type Priority = "Низкий" | "Средний" | "Высокий" | "Срочно";
export type Status = "В ожидании" | "В процессе" | "Выполнено";

export type Task = {
  id: string;
  title: string;
  project: string;
  priority: Priority;
  status: Status;
  deadline: string;
  description: string;
  created: string;
  completed: string;
  pomodoros: number;
  beforeStatus?: Status;
  projectId?: string;
  labelIds?: string[];
  order?: number;
  category?: string;
  externalId?: string;
  source?: "kremlin";
  actionUrl?: string;
  actionHint?: string;
  updatedAt?: number;
};

export type Span = {
  id: string;
  day: string;
  category: string;
  start: string;
  end: string;
  score?: number;
  order?: number;
  placed?: boolean;
};

export type Habit = {
  id: string;
  title: string;
  days: number[];
  done: string[];
  best: number;
  created: string;
};

export type RoutineBlock = {
  id: string;
  category: string;
  start: string;
  end: string;
};

export type Kpi = { id: string; name: string; target: number | null; current: number; unit: string };
export type Goal = {
  id: string;
  title: string;
  content: string;
  deadline?: string;
  done?: boolean;
  percent?: number;
  kpis?: Kpi[];
  externalId?: string;
  source?: "kremlin";
  updatedAt?: number;
};
export type Contact = { id: string; name: string; group: string; birthday: string; kind?: "birthday" | "holiday" };
export type PersonNote = { id: string; contactId: string; text: string; created: string };
export type Idea = { id: string; title: string; note: string };
export type BookKind = "book" | "poem" | "article" | "author";
export type BookStatus = "list" | "queue" | "reading" | "later" | "done" | "analyzed";
export type BookEntry = { id: string; kind: "thought" | "comment" | "review"; text: string; source: string; created: string };
export type Book = {
  id: string;
  title: string;
  author: string;
  date: string;
  kind?: BookKind;
  status?: BookStatus;
  priority?: Priority;
  deadline?: string;
  note?: string;
  link?: string;
  taskIds?: string[];
  entries?: BookEntry[];
};

export type Reward = { id: string; amount: number; text: string; levelUp: boolean };

export type Pomo = {
  running: boolean;
  mode: "focus" | "break";
  endsAt: number;
  remaining: number;
  taskId: string;
  minutes: number;
};

const COLORS = ["#e8a317", "#ef5d32", "#7aa2f7", "#8fbf6a", "#c58af9", "#f2a2c0"];

export function makeBoards(names: string[]): Board[] {
  return [
    { id: "inbox", name: "Входящие", color: "#e8a317", inbox: true },
    ...names
      .filter((name) => name !== "Входящие")
      .map((name, index) => ({
        id: `project-${index}-${name}`,
        name,
        color: COLORS[index % COLORS.length] ?? "#e8a317",
        inbox: false,
      })),
  ];
}

const LABELS: Mark[] = [
  { id: "call", name: "Звонок", color: "#ef5d32" },
  { id: "idea", name: "Идея", color: "#e8a317" },
  { id: "home", name: "Дом", color: "#8fbf6a" },
  { id: "wait", name: "Ждёт", color: "#7aa2f7" },
];
const PROJECTS = ["Работа / Бизнес", "Финансы", "Здоровье", "Семья", "Обучение", "Дом", "Блог", "Электрика", "Прочее"];
const TIME = [
  "Работа",
  "Сон",
  "Еда",
  "Спорт",
  "Чтение",
  "Планирование",
  "Соцсети",
  "Отдых",
  "Дорога",
  "Здоровье",
  "Финансы",
  "Программирование",
  "Электрика",
  "Общение",
  "Йога",
  "Покер",
  "Сбор",
  "Уборка",
  "Философия",
];

const uid = () => crypto.randomUUID();

export function levelInfo(xp: number) {
  let level = 1;
  let rest = xp;
  let need = 80;
  while (rest >= need) {
    rest -= need;
    level += 1;
    need = 60 + level * 20;
  }
  return { level, into: rest, need };
}

export function dayScore(spans: Span[], day: string) {
  const rated = spans.filter((span) => span.day === day && span.end && span.score);
  if (rated.length === 0) return null;
  const sum = rated.reduce((total, span) => total + (span.score ?? 0), 0);
  return Math.round((sum / rated.length) * 10) / 10;
}

export function compareSpans(a: { end?: string; start: string; order?: number; placed?: boolean }, b: { end?: string; start: string; order?: number; placed?: boolean }) {
  if (a.placed && b.placed) return (a.order ?? 0) - (b.order ?? 0);
  if (!a.end !== !b.end) return a.end ? 1 : -1;
  const at = new Date(a.end || a.start).getTime();
  const bt = new Date(b.end || b.start).getTime();
  if (bt !== at) return bt - at;
  return new Date(b.start).getTime() - new Date(a.start).getTime();
}

export function compareTasks(a: Task, b: Task) {
  const aSet = a.order != null;
  const bSet = b.order != null;
  if (aSet && bSet) return (a.order ?? 0) - (b.order ?? 0);
  if (aSet !== bSet) return aSet ? 1 : -1;
  return b.created.localeCompare(a.created);
}

export function spanSeconds(span: Span, now = Date.now()) {
  const start = new Date(span.start).getTime();
  const cap = span.end ? new Date(span.end).getTime() : Math.min(now, endOfDayMs(span.day));
  return Math.max(0, (cap - start) / 1000);
}

export function streakCount(tasks: Task[], spans: Span[]) {
  const days = new Set<string>();
  for (const task of tasks) if (task.completed) days.add(task.completed.slice(0, 10));
  for (const span of spans) days.add(span.day);
  let cursor = dayKey();
  if (!days.has(cursor)) cursor = shift(cursor, -1);
  let n = 0;
  while (days.has(cursor)) {
    n += 1;
    cursor = shift(cursor, -1);
  }
  return n;
}

function shift(key: string, delta: number) {
  const [y, m, d] = key.split("-").map(Number);
  const date = new Date(y, (m ?? 1) - 1, d);
  date.setDate(date.getDate() + delta);
  return dayKey(date);
}

type State = {
  mission: string;
  xp: number;
  sound: boolean;
  projects: string[];
  boards: Board[];
  labels: Mark[];
  timeCats: string[];
  scoreOff: string[];
  catProject: Record<string, string>;
  routine: RoutineBlock[];
  routineDone: Record<string, string[]>;
  tasks: Task[];
  spans: Span[];
  goals: Goal[];
  contacts: Contact[];
  personNotes: PersonNote[];
  ideas: Idea[];
  books: Book[];
  habits: Habit[];
  scores: Record<string, number>;
  pomo: Pomo;
  reward: Reward | null;
  undo: { id: string; title: string; at: number } | null;
  burst: number;
  setMission: (value: string) => void;
  toggleSound: () => void;
  addTask: (task: Omit<Task, "id" | "created" | "completed" | "pomodoros" | "status"> & { status?: Status }) => void;
  updateTask: (id: string, patch: Partial<Task>) => void;
  placeTask: (id: string, targetId: string, after: boolean) => void;
  completeTask: (id: string) => void;
  dismissUndo: () => void;
  deleteTask: (id: string) => void;
  startSpan: (category: string, at?: string) => void;
  stopSpan: (day: string, at?: string) => void;
  updateSpan: (id: string, patch: Partial<Span>) => void;
  moveSpan: (id: string, direction: -1 | 1) => void;
  deleteSpan: (id: string) => void;
  addManualSpan: (category: string, day: string, start: string, end: string) => void;
  setScore: (day: string, score: number) => void;
  addGoal: (goal: Omit<Goal, "id" | "done"> & { done?: boolean }) => void;
  updateGoal: (id: string, patch: Partial<Goal>) => void;
  toggleGoal: (id: string) => void;
  deleteGoal: (id: string) => void;
  renameCategory: (kind: "project" | "time", from: string, to: string) => void;
  addCategory: (kind: "project" | "time", name: string, project?: string) => void;
  placeCategory: (name: string, project: string) => void;
  linkCategoryProject: (name: string, project: string) => void;
  deleteCategory: (kind: "project" | "time", name: string) => void;
  setCategoryScore: (name: string, scored: boolean) => void;
  addRoutine: (category: string, start: string, end: string) => void;
  updateRoutine: (id: string, patch: Partial<RoutineBlock>) => void;
  moveRoutine: (id: string, direction: -1 | 1) => void;
  placeRoutine: (id: string, targetId: string, after: boolean) => void;
  deleteRoutine: (id: string) => void;
  toggleRoutineDone: (id: string) => void;
  addLabel: (name: string) => void;
  deleteLabel: (id: string) => void;
  addContact: (contact: Omit<Contact, "id">) => void;
  updateContact: (id: string, patch: Partial<Omit<Contact, "id">>) => void;
  deleteContact: (id: string) => void;
  addPersonNote: (text: string, contactId?: string) => void;
  updatePersonNote: (id: string, patch: { text?: string; contactId?: string }) => void;
  deletePersonNote: (id: string) => void;
  addIdea: (idea: Omit<Idea, "id">) => void;
  addBook: (book: Omit<Book, "id" | "date">) => void;
  addBooks: (books: Omit<Book, "id" | "date">[]) => number;
  updateBook: (id: string, patch: Partial<Omit<Book, "id" | "date">>) => void;
  deleteBook: (id: string) => void;
  addBookEntry: (id: string, entry: { kind: BookEntry["kind"]; text: string; source?: string }) => void;
  deleteBookEntry: (id: string, entryId: string) => void;
  assignBookTask: (id: string, action: string, comment?: string) => boolean;
  ensureHabits: () => void;
  addHabit: (title: string, days?: number[]) => void;
  updateHabit: (id: string, patch: Partial<Pick<Habit, "title" | "days">>) => void;
  deleteHabit: (id: string) => void;
  toggleHabit: (id: string, day?: string) => { undone: boolean; allDone: boolean; quiet?: boolean } | null;
  focusHabit: (id: string) => void;
  startPomo: (minutes: number, taskId?: string, mode?: "focus" | "break") => void;
  focusTask: (id: string, minutes?: number) => void;
  pausePomo: () => void;
  stopPomo: () => void;
  finishPomo: () => void;
  clearReward: () => void;
};

const emptyPomo = (): Pomo => ({
  running: false,
  mode: "focus",
  endsAt: 0,
  remaining: 25 * 60,
  taskId: "",
  minutes: 25,
});

export const usePlanner = create<State>()(
  persist(
    (set, get) => ({
      mission:
        "Стать лучшей версией себя: хитрым, мудрым, живучим, успешным. Превращать хаос в порядок — в себе, в других и в мире.",
      xp: 0,
      sound: true,
      projects: PROJECTS,
      boards: makeBoards(PROJECTS),
      labels: LABELS,
      timeCats: TIME,
      scoreOff: [],
      catProject: {},
      routine: [],
      routineDone: {},
      tasks: [],
      spans: [],
      // «Финансовая свобода» приходит из recovery только после входа, не в анонимной сессии.
      goals: [],
      contacts: [],
      personNotes: [],
      ideas: [],
      books: [],
      habits: [],
      scores: {},
      pomo: emptyPomo(),
      reward: null,
      undo: null,
      burst: 0,
      setMission: (mission) => set({ mission }),
      toggleSound: () => set({ sound: !get().sound }),
      addTask: (task) => {
        const board =
          get().boards.find((item) => item.id === task.projectId) ||
          get().boards.find((item) => item.name === task.project) ||
          get().boards.find((item) => item.inbox);
        if ((board?.name ?? task.project) === "Привычки") get().ensureHabits();
        const orders = get().tasks.map((item) => item.order).filter((value): value is number => value != null);
        set({
          tasks: [
            {
              id: uid(),
              created: new Date().toISOString(),
              completed: "",
              pomodoros: 0,
              status: task.status ?? "В ожидании",
              labelIds: task.labelIds ?? [],
              ...task,
              projectId: board?.id ?? "inbox",
              project: board?.name ?? task.project,
              category: task.category || ((board?.name ?? task.project) === "Привычки" ? "Привычки" : ""),
              ...(orders.length ? { order: Math.min(...orders) - 1 } : {}),
              updatedAt: Date.now(),
            },
            ...get().tasks,
          ],
        });
      },
      updateTask: (id, patch) =>
        set({ tasks: get().tasks.map((t) => (t.id === id ? { ...t, ...patch, updatedAt: Date.now() } : t)) }),
      placeTask: (id, targetId, after) => {
        const list = [...get().tasks].sort(compareTasks);
        const from = list.findIndex((task) => task.id === id);
        if (from < 0 || id === targetId) return;
        const [item] = list.splice(from, 1);
        let to = list.findIndex((task) => task.id === targetId);
        if (to < 0 || !item) return;
        if (after) to += 1;
        list.splice(to, 0, item);
        set({
          tasks: list.map((task, index) => ({
            ...task,
            order: index,
            ...(task.id === id ? { updatedAt: Date.now() } : {}),
          })),
        });
      },
      completeTask: (id) => {
        const task = get().tasks.find((t) => t.id === id);
        if (!task) return;
        if (task.status === "Выполнено") {
          set({
            undo: null,
            xp: Math.max(0, get().xp - 15),
            tasks: get().tasks.map((t) =>
              t.id === id
                ? { ...t, status: t.beforeStatus || "В ожидании", completed: "", beforeStatus: undefined, updatedAt: Date.now() }
                : t,
            ),
          });
          return;
        }
        const gained = award(get().xp, 15, "Задача закрыта");
        set({
          tasks: get().tasks.map((t) =>
            t.id === id
              ? { ...t, status: "Выполнено", beforeStatus: t.status, completed: new Date().toISOString(), updatedAt: Date.now() }
              : t,
          ),
          undo: { id, title: task.title, at: Date.now() },
          ...gained,
          burst: get().burst + 1,
        });
      },
      dismissUndo: () => set({ undo: null }),
      deleteTask: (id) => set({ tasks: get().tasks.filter((t) => t.id !== id) }),
      startSpan: (category, at) => {
        const moment = at ? new Date(at) : new Date();
        const day = dayKey(moment);
        const iso = moment.toISOString();
        let spans = get().spans.map((span) => ({ ...span }));
        const open = spans.find((span) => span.day === day && !span.end);
        if (open && open.category === category && !at) return;
        if (open) {
          if (moment.getTime() <= new Date(open.start).getTime()) return;
          open.end = iso;
        }
        const firstToday = !spans.some((span) => span.day === day);
        spans = [...spans, { id: uid(), day, category, start: iso, end: "" }];
        const gained = open ? award(get().xp, 3, "Этап закрыт") : firstToday ? award(get().xp, 5, "День начат") : {};
        set({ spans, ...gained, ...(open || firstToday ? { burst: get().burst + 1 } : {}) });
      },
      stopSpan: (day, at) => {
        const moment = at ? new Date(at) : new Date();
        let closed = false;
        const spans = get().spans.map((span) => {
          if (span.day !== day || span.end) return span;
          if (moment.getTime() <= new Date(span.start).getTime()) return span;
          closed = true;
          return { ...span, end: moment.toISOString() };
        });
        const gained = closed ? award(get().xp, 3, "Этап закрыт") : {};
        set({ spans, ...gained, ...(closed ? { burst: get().burst + 1 } : {}) });
      },
      updateSpan: (id, patch) => {
        const prev = get().spans.find((span) => span.id === id);
        const spans = get().spans.map((span) => (span.id === id ? { ...span, ...patch } : span));
        const scored = typeof patch.score === "number" && prev && prev.score !== patch.score;
        const gained = scored ? award(get().xp, 2, `Оценка ${patch.score}`) : {};
        set({ spans, ...gained, ...(scored ? { burst: get().burst + 1 } : {}) });
      },
      moveSpan: (id, direction) => {
        const all = get().spans;
        const span = all.find((item) => item.id === id);
        if (!span) return;
        const dayList = all
          .filter((item) => item.day === span.day)
          .sort(compareSpans);
        const index = dayList.findIndex((item) => item.id === id);
        const next = index + direction;
        if (index < 0 || next < 0 || next >= dayList.length) return;
        const ids = dayList.map((item) => item.id);
        [ids[index], ids[next]] = [ids[next]!, ids[index]!];
        const rank = new Map(ids.map((itemId, place) => [itemId, place]));
        set({
          spans: all.map((item) => (item.day === span.day ? { ...item, placed: true, order: rank.get(item.id) ?? item.order } : item)),
        });
      },
      deleteSpan: (id) => set({ spans: get().spans.filter((span) => span.id !== id) }),
      addManualSpan: (category, day, start, end) =>
        set({
          spans: [...get().spans, { id: uid(), day, category, start, end }],
        }),
      setScore: (day, score) => set({ scores: { ...get().scores, [day]: score } }),
      addGoal: (goal) =>
        set({
          goals: [
            ...get().goals,
            {
              id: uid(),
              title: goal.title.trim(),
              content: goal.content ?? "",
              deadline: goal.deadline ?? "",
              done: false,
              percent: goal.percent ?? 0,
              kpis: goal.kpis ?? [],
              updatedAt: Date.now(),
            },
          ],
        }),
      updateGoal: (id, patch) =>
        set({ goals: get().goals.map((goal) => (goal.id === id ? { ...goal, ...patch, updatedAt: Date.now() } : goal)) }),
      toggleGoal: (id) =>
        set({
          goals: get().goals.map((goal) => (goal.id === id ? { ...goal, done: !goal.done, updatedAt: Date.now() } : goal)),
        }),
      deleteGoal: (id) => set({ goals: get().goals.filter((g) => g.id !== id) }),
      renameCategory: (kind, from, to) => {
        const clean = to.trim();
        if (!clean || clean === from) return;
        if (kind === "project") {
          set({
            projects: get().projects.map((name) => (name === from ? clean : name)),
            boards: get().boards.map((board) => (board.name === from ? { ...board, name: clean } : board)),
            tasks: get().tasks.map((task) => (task.project === from ? { ...task, project: clean } : task)),
            catProject: remapProject(get().catProject, from, clean),
          });
        } else {
          const home = get().catProject?.[from] || "Прочее";
          const catProject = { ...(get().catProject ?? {}) };
          delete catProject[from];
          catProject[clean] = home;
          set({
            timeCats: get().timeCats.map((name) => (name === from ? clean : name)),
            scoreOff: (get().scoreOff ?? []).map((name) => (name === from ? clean : name)),
            spans: get().spans.map((span) => (span.category === from ? { ...span, category: clean } : span)),
            routine: (get().routine ?? []).map((block) => (block.category === from ? { ...block, category: clean } : block)),
            tasks: get().tasks.map((task) => (task.category === from ? { ...task, category: clean } : task)),
            catProject,
          });
        }
      },
      addCategory: (kind, name, project = "") => {
        const clean = name.trim();
        if (!clean) return;
        if (kind === "project") {
          if (get().projects.includes(clean) || get().boards.some((board) => board.name === clean)) return;
          const board = {
            id: uid(),
            name: clean,
            color: COLORS[get().boards.length % COLORS.length] ?? "#e8a317",
            inbox: false,
          };
          set({
            projects: [...get().projects, clean].sort((a, b) => a.localeCompare(b, "ru")),
            boards: [...get().boards, board],
          });
        } else {
          if (get().timeCats.includes(clean) || !project.trim()) return;
          const home = project.trim();
          set({
            timeCats: [...get().timeCats, clean].sort((a, b) => a.localeCompare(b, "ru")),
            catProject: { ...(get().catProject ?? {}), [clean]: home },
            ...(quietCategory(clean) ? { scoreOff: [...new Set([...(get().scoreOff ?? []), clean])] } : {}),
          });
        }
      },
      placeCategory: (name, project) => {
        const home = project.trim();
        if (!name || !home) return;
        const board = get().boards.find((item) => item.name === home);
        set({
          catProject: { ...(get().catProject ?? {}), [name]: home },
          tasks: get().tasks.map((task) =>
            task.category === name ? { ...task, project: home, projectId: board?.id ?? task.projectId } : task,
          ),
        });
      },
      linkCategoryProject: (name, project) => {
        const home = project.trim();
        if (!name || !home || (get().catProject ?? {})[name]) return;
        set({ catProject: { ...(get().catProject ?? {}), [name]: home } });
      },
      deleteCategory: (kind, name) => {
        if (kind === "project") {
          set({
            projects: get().projects.filter((item) => item !== name),
            boards: get().boards.filter((board) => board.inbox || board.name !== name),
          });
        } else {
          const catProject = { ...(get().catProject ?? {}) };
          delete catProject[name];
          set({
            timeCats: get().timeCats.filter((item) => item !== name),
            scoreOff: (get().scoreOff ?? []).filter((item) => item !== name),
            routine: (get().routine ?? []).filter((block) => block.category !== name),
            tasks: get().tasks.map((task) => (task.category === name ? { ...task, category: "" } : task)),
            catProject,
          });
        }
      },
      setCategoryScore: (name, scored) => {
        const current = get().scoreOff ?? [];
        set({ scoreOff: scored ? current.filter((item) => item !== name) : [...new Set([...current, name])] });
      },
      addLabel: (name) => {
        const clean = name.trim();
        if (!clean || get().labels.some((label) => label.name === clean)) return;
        set({
          labels: [...get().labels, { id: uid(), name: clean, color: COLORS[get().labels.length % COLORS.length] ?? "#e8a317" }],
        });
      },
      deleteLabel: (id) =>
        set({
          labels: get().labels.filter((label) => label.id !== id),
          tasks: get().tasks.map((task) => ({ ...task, labelIds: (task.labelIds ?? []).filter((labelId) => labelId !== id) })),
        }),
      addContact: (contact) => set({ contacts: [...get().contacts, { ...contact, id: uid() }] }),
      updateContact: (id, patch) =>
        set({
          contacts: get().contacts.map((item) => (item.id === id ? applyContactEdit(item, patch) : item)),
        }),
      deleteContact: (id) => set({ contacts: get().contacts.filter((item) => item.id !== id) }),
      addPersonNote: (text, contactId = "") => {
        const clean = text.trim();
        if (!clean) return;
        set({
          personNotes: [{ id: uid(), contactId, text: clean, created: new Date().toISOString() }, ...(get().personNotes ?? [])],
        });
      },
      updatePersonNote: (id, patch) =>
        set({
          personNotes: (get().personNotes ?? []).map((note) => (note.id === id ? applyPersonNoteEdit(note, patch) : note)),
        }),
      deletePersonNote: (id) => set({ personNotes: (get().personNotes ?? []).filter((note) => note.id !== id) }),
      addIdea: (idea) => set({ ideas: [{ ...idea, id: uid() }, ...get().ideas] }),
      addBook: (book) => set({ books: [{ ...book, id: uid(), date: dayKey() }, ...get().books] }),
      addBooks: (books) => {
        const seen = new Set(get().books.map((book) => bookKey(book.title, book.author)));
        const next = books.flatMap((book) => {
          const title = book.title.trim();
          const author = book.author.trim();
          const key = bookKey(title, author);
          if (!title || seen.has(key)) return [];
          seen.add(key);
          return [{ id: uid(), title, author, date: dayKey(), kind: "book" as const, status: "list" as const, priority: "Средний" as const }];
        });
        if (next.length) set({ books: [...next, ...get().books] });
        return next.length;
      },
      updateBook: (id, patch) =>
        set({
          books: get().books.map((book) => {
            if (book.id !== id) return book;
            return {
              ...book,
              ...patch,
              title: patch.title !== undefined ? patch.title.trim() || book.title : book.title,
              author: patch.author !== undefined ? patch.author.trim() : book.author,
            };
          }),
        }),
      deleteBook: (id) => set({ books: get().books.filter((book) => book.id !== id) }),
      addBookEntry: (id, entry) => {
        const text = entry.text.trim();
        if (!text) return;
        const next: BookEntry = {
          id: uid(),
          kind: entry.kind,
          text,
          source: entry.source?.trim() ?? "",
          created: new Date().toISOString(),
        };
        set({
          books: get().books.map((book) => (book.id === id ? { ...book, entries: [next, ...(book.entries ?? [])] } : book)),
        });
      },
      deleteBookEntry: (id, entryId) =>
        set({
          books: get().books.map((book) =>
            book.id === id ? { ...book, entries: (book.entries ?? []).filter((entry) => entry.id !== entryId) } : book,
          ),
        }),
      assignBookTask: (id, action, comment = "") => {
        const book = get().books.find((item) => item.id === id);
        const clean = action.trim();
        if (!book || !clean) return false;
        const category = "Чтение";
        if (!get().timeCats.includes(category)) {
          const home = get().projects.includes("Обучение") ? "Обучение" : get().projects[0] || "Прочее";
          set({
            timeCats: [...get().timeCats, category].sort((a, b) => a.localeCompare(b, "ru")),
            catProject: { ...(get().catProject ?? {}), [category]: home },
          });
        }
        const projectName = get().catProject?.[category] || (get().projects.includes("Обучение") ? "Обучение" : "Прочее");
        const board = get().boards.find((item) => item.name === projectName) || get().boards.find((item) => item.inbox);
        const title = `${clean}: ${book.title}`;
        const already = get().tasks.find((task) => task.title === title && task.status !== "Выполнено");
        if (!already) {
          const bits = [
            book.author ? `Автор: ${book.author}` : "",
            book.note ? `Заметка: ${book.note}` : "",
            comment.trim() ? `Комментарий: ${comment.trim()}` : "",
            book.link || "",
          ].filter(Boolean);
          get().addTask({
            title,
            project: board?.name ?? projectName,
            projectId: board?.id,
            priority: book.priority ?? "Средний",
            deadline: book.deadline || addDays(dayKey(), 14),
            description: bits.join("\n"),
            category,
          });
        }
        const task = already ?? get().tasks.find((item) => item.title === title);
        if (!task) return false;
        set({
          books: get().books.map((item) =>
            item.id === id ? { ...item, taskIds: [...new Set([...(item.taskIds ?? []), task.id])] } : item,
          ),
        });
        return !already;
      },
      ensureHabits: () => {
        const name = "Привычки";
        const patch: Partial<State> = {};
        if (!get().projects.includes(name)) patch.projects = [...get().projects, name];
        if (!get().boards.some((board) => board.name === name)) {
          patch.boards = [...get().boards, { id: "project-habits", name, color: "#c58af9", inbox: false }];
        }
        if (!get().timeCats.includes(name)) {
          patch.timeCats = [...get().timeCats, name].sort((a, b) => a.localeCompare(b, "ru"));
        }
        if ((get().catProject ?? {})[name] !== name) patch.catProject = { ...(get().catProject ?? {}), [name]: name };
        if (Object.keys(patch).length) set(patch);
      },
      addHabit: (title, days = [1, 2, 3, 4, 5, 6, 7]) => {
        const clean = title.trim();
        if (!clean) return;
        get().ensureHabits();
        set({
          habits: [{ id: uid(), title: clean, days, done: [], best: 0, created: new Date().toISOString() }, ...get().habits],
        });
      },
      updateHabit: (id, patch) =>
        set({
          habits: get().habits.map((habit) =>
            habit.id === id ? { ...habit, ...patch, title: patch.title?.trim() || habit.title } : habit,
          ),
        }),
      deleteHabit: (id) => set({ habits: get().habits.filter((habit) => habit.id !== id) }),
      toggleHabit: (id, day) => {
        get().ensureHabits();
        const habit = get().habits.find((item) => item.id === id);
        if (!habit) return null;
        const today = dayKey();
        const target = day && day <= today ? day : today;
        const live = target === today;
        const undone = habit.done.includes(target);
        const done = undone ? habit.done.filter((item) => item !== target) : [...habit.done, target];
        const best = Math.max(habit.best || 0, habitBest(done));
        const habits = get().habits.map((item) => (item.id === id ? { ...item, done, best } : item));
        if (undone || !live) {
          set({ habits });
          return { undone, allDone: false, quiet: !live };
        }
        const allDone =
          habits.some((item) => habitDue(item, today)) &&
          habits.every((item) => !habitDue(item, today) || item.done.includes(today));
        const open = get().spans.find((span) => span.day === today && !span.end);
        if (open?.category !== "Привычки") get().startSpan("Привычки");
        const gained = award(get().xp, 8, best > 1 ? `Серия ${best}` : "Привычка закрыта");
        set({ habits, ...gained, burst: get().burst + (allDone ? 2 : 1) });
        return { undone: false, allDone };
      },
      focusHabit: (id) => {
        if (!get().habits.some((item) => item.id === id)) return;
        get().ensureHabits();
        const today = dayKey();
        const open = get().spans.find((span) => span.day === today && !span.end);
        if (open?.category !== "Привычки") get().startSpan("Привычки");
        get().startPomo(25, id);
      },
      startPomo: (minutes, taskId = "", mode = "focus") =>
        set({
          pomo: {
            running: true,
            mode,
            minutes,
            remaining: minutes * 60,
            endsAt: Date.now() + minutes * 60 * 1000,
            taskId,
          },
        }),
      focusTask: (id, minutes = 25) => {
        const task = get().tasks.find((item) => item.id === id);
        if (!task) {
          get().startPomo(minutes, id);
          return;
        }
        const category = task.category || (get().timeCats.includes(task.project) ? task.project : "");
        if (category) get().startSpan(category);
        if (task.status !== "Выполнено" && task.status !== "В процессе") get().updateTask(id, { status: "В процессе" });
        get().startPomo(minutes, id);
      },
      pausePomo: () => {
        const pomo = get().pomo;
        if (!pomo.running) {
          set({ pomo: { ...pomo, running: true, endsAt: Date.now() + pomo.remaining * 1000 } });
          return;
        }
        const remaining = Math.max(0, Math.round((pomo.endsAt - Date.now()) / 1000));
        set({ pomo: { ...pomo, running: false, remaining, endsAt: 0 } });
      },
      stopPomo: () => set({ pomo: emptyPomo() }),
      finishPomo: () => {
        const pomo = get().pomo;
        if (pomo.mode === "break") {
          set({ pomo: emptyPomo() });
          return;
        }
        const taskId = pomo.taskId;
        const gained = award(get().xp, 10, "Помидор закрыт");
        set({
          pomo: { ...emptyPomo(), mode: "break", remaining: 5 * 60, minutes: 5, taskId, running: false },
          tasks: get().tasks.map((task) => (task.id === taskId ? { ...task, pomodoros: task.pomodoros + 1 } : task)),
          ...gained,
          burst: get().burst + 1,
        });
      },
      deleteRoutine: (id) => set({ routine: (get().routine ?? []).filter((block) => block.id !== id) }),
      addRoutine: (category, start, end) => {
        const name = category.trim();
        if (!name || !clockOk(start) || !clockOk(end)) return;
        set({ routine: [...(get().routine ?? []), { id: uid(), category: name, start, end }] });
      },
      updateRoutine: (id, patch) =>
        set({
          routine: (get().routine ?? []).map((block) => (block.id === id ? { ...block, ...patch } : block)),
        }),
      moveRoutine: (id, direction) => {
        const list = [...(get().routine ?? [])];
        const index = list.findIndex((block) => block.id === id);
        const next = index + direction;
        if (index < 0 || next < 0 || next >= list.length) return;
        const [item] = list.splice(index, 1);
        list.splice(next, 0, item!);
        set({ routine: list });
      },
      placeRoutine: (id, targetId, after) => {
        const list = [...(get().routine ?? [])];
        const from = list.findIndex((block) => block.id === id);
        if (from < 0 || id === targetId) return;
        const [item] = list.splice(from, 1);
        let to = list.findIndex((block) => block.id === targetId);
        if (to < 0 || !item) return;
        if (after) to += 1;
        list.splice(to, 0, item);
        set({ routine: list });
      },
      toggleRoutineDone: (id) => {
        const day = dayKey();
        const done = { ...(get().routineDone ?? {}) };
        const ids = new Set(done[day] ?? []);
        if (ids.has(id)) ids.delete(id);
        else ids.add(id);
        done[day] = [...ids];
        const cutoff = shiftDay(day, -14);
        for (const key of Object.keys(done)) if (key < cutoff) delete done[key];
        set({ routineDone: done });
      },
      clearReward: () => set({ reward: null }),
    }),
    {
      name: "poryadok-v1",
      merge: (persisted, current) => {
        const saved = (persisted ?? {}) as Partial<State>;
        try {
          const projects = saved.projects?.length ? saved.projects : current.projects;
          const cats = saved.timeCats?.length ? saved.timeCats : current.timeCats;
          const tasks = (saved.tasks ?? []).map((task) => withGuessedCategory(task, cats));
          return {
            ...current,
            ...saved,
            projects,
            boards: saved.boards?.length ? saved.boards : makeBoards(projects),
            labels: saved.labels?.length ? saved.labels : current.labels,
            routine: saved.routine ?? [],
            routineDone: saved.routineDone ?? {},
            catProject: saved.catProject ?? {},
            scoreOff: saved.scoreOff ?? quietCategories(cats),
            tasks: saved.tasks ? tasks : current.tasks,
            habits: saved.habits ?? [],
            personNotes: saved.personNotes ?? [],
            burst: 0,
            reward: null,
            undo: null,
          };
        } catch {
          return { ...current, ...saved, burst: 0, reward: null, undo: null };
        }
      },
    },
  ),
);

function remapProject(map: Record<string, string> | undefined, from: string, to: string) {
  const next: Record<string, string> = {};
  for (const [category, project] of Object.entries(map ?? {})) next[category] = project === from ? to : project;
  return next;
}

const CATEGORY_HINTS: [RegExp, string][] = [
  [/ак-?\s*12|автомат|сборк|разборк|военкомат|прописк|квартир|надым|усть-?донец|документ|справк|учёт|учет/, "решен"],
  [/безопаст|проверк/, "планир"],
  [/англий|устав|книг|чтени|изуч/, "чтен"],
  [/тренир|спорт|пробежк|тренаж/, "спорт"],
  [/йог|медитац/, "йога"],
  [/торгов|стратег|акци|бюджет|деньг|инвест/, "финанс"],
  [/todo|програм|devops|код\b|сайт|приложен/, "програм"],
  [/философ|психол/, "философ"],
  [/уборк/, "убор"],
  [/душ|туалет/, "туалет"],
  [/соцсет|instagram|телеграм/, "соцсет"],
  [/покер/, "покер"],
  [/еда|обед|ужин|завтрак|готовк/, "еда"],
  [/(^|[^а-яё])сон([^а-яё]|$)/, "сон"],
  [/дорог|поездк|машин/, "дорог"],
  [/написать|позвон|сообщ|созвон|письм/, "общен"],
  [/отдых|кино|фильм/, "отдых"],
  [/здоров|врач|анализ|аптек/, "здоров"],
  [/план|продума/, "планир"],
  [/(?<![а-яё])работ/i, "работ"],
];

export function guessCategory(title: string, cats: string[]) {
  const text = title.toLowerCase();
  for (const [pattern, hint] of CATEGORY_HINTS) {
    if (!pattern.test(text)) continue;
    const found = cats.find((name) => name.toLowerCase().includes(hint));
    if (found) return found;
  }
  return cats.find((name) => name.toLowerCase().includes("решен")) ?? "";
}

export function withGuessedCategory<T extends { title?: string; category?: string }>(task: T, cats: string[]) {
  if (task.category || !task.title) return task;
  const category = guessCategory(task.title, cats);
  return category ? { ...task, category } : task;
}

function shiftDay(key: string, delta: number) {
  const [y, m, d] = key.split("-").map(Number);
  const date = new Date(y, (m ?? 1) - 1, d);
  date.setDate(date.getDate() + delta);
  return dayKey(date);
}

function clockOk(value: string) {
  return /^([01]?\d|2[0-3]):[0-5]\d$/.test(value.trim());
}

function quietCategory(name: string) {
  const value = name.toLowerCase();
  return ["дорога", "уборк", "туалет", "душ"].some((part) => value.includes(part));
}

function quietCategories(names: string[]) {
  return names.filter(quietCategory);
}

function bookKey(title: string, author: string) {
  return `${title.trim().toLowerCase()}|${author.trim().toLowerCase()}`;
}

export function weekdayOf(day: string) {
  const value = new Date(`${day}T12:00:00`).getDay();
  return value === 0 ? 7 : value;
}

export function habitDue(habit: Pick<Habit, "days">, day = dayKey()) {
  return !habit.days?.length || habit.days.includes(weekdayOf(day));
}

export function habitBest(done: string[]) {
  const days = [...new Set(done)].sort();
  let best = 0;
  let run = 0;
  let prev = "";
  for (const day of days) {
    if (prev && addDays(prev, 1) === day) run += 1;
    else run = 1;
    if (run > best) best = run;
    prev = day;
  }
  return best;
}
export function habitStreak(done: string[], today = dayKey()) {
  const set = new Set(done);
  let cursor = set.has(today) ? today : addDays(today, -1);
  if (!set.has(cursor)) return 0;
  let count = 0;
  while (set.has(cursor)) {
    count += 1;
    cursor = addDays(cursor, -1);
  }
  return count;
}

function award(xp: number, amount: number, text: string): Pick<State, "xp" | "reward"> {
  const before = levelInfo(xp).level;
  const next = xp + amount;
  return {
    xp: next,
    reward: { id: uid(), amount, text, levelUp: levelInfo(next).level > before },
  };
}

export function useHydrated() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (usePlanner.persist.hasHydrated()) setReady(true);
    return usePlanner.persist.onFinishHydration(() => setReady(true));
  }, []);
  return ready;
}
