import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Field, inputClass, Modal } from "@/components/modal";
import { dayKey, monthDayLabel, nextCelebration, parseCelebration } from "@/lib/dates";
import {
  birthdayFromDateInput,
  birthdayToDateInput,
  contactCelebrationMonth,
  contactKind,
  contactKindLabel,
  DEFAULT_PEOPLE_FILTERS,
  matchesPeopleFilters,
  PEOPLE_MONTHS,
  peopleFiltersActive,
  parsePeopleKind,
  parsePeopleMonth,
  resetPeopleFilters,
  validateContactDraft,
  validateNoteText,
  type PeopleEventKind,
  type PeopleFilters,
} from "@/lib/people";
import { usePlanner, type Book, type BookKind, type BookStatus, type Contact, type PersonNote, type Priority } from "@/lib/store";
import { KremlinBadge, kremlinProjectClass } from "@/lib/kremlin-mark";

const TITLES = {
  time: "Время",
  project: "Проекты",
  people: "Люди",
  ideas: "Идеи",
  books: "Книги",
} as const;

export function TimeCategories() {
  const timeCats = usePlanner((s) => s.timeCats);
  const projects = usePlanner((s) => s.projects);
  const boards = usePlanner((s) => s.boards);
  const catProject = usePlanner((s) => s.catProject ?? {});
  const addCategory = usePlanner((s) => s.addCategory);
  const renameCategory = usePlanner((s) => s.renameCategory);
  const deleteCategory = usePlanner((s) => s.deleteCategory);
  const placeCategory = usePlanner((s) => s.placeCategory);
  const scoreOff = usePlanner((s) => s.scoreOff ?? []);
  const setCategoryScore = usePlanner((s) => s.setCategoryScore);
  const [name, setName] = useState("");
  const [project, setProject] = useState("");
  const [edit, setEdit] = useState<string | null>(null);
  const [next, setNext] = useState("");
  const [nextProject, setNextProject] = useState("");
  return (
    <div>
      <Field label="Название">
        <input className={inputClass} placeholder="Новая категория" value={name} onChange={(event) => setName(event.target.value)} />
      </Field>
      <Field label="Проект">
        <select className={inputClass} value={project} onChange={(event) => setProject(event.target.value)}>
          <option value="">Выбери проект</option>
          {projects.map((item) => (
            <option key={item} className={kremlinProjectClass(item, boards)}>
              {item}
            </option>
          ))}
        </select>
      </Field>
      <button
        type="button"
        className="mb-4 w-full rounded-full bg-gold py-3 text-ink disabled:opacity-40"
        disabled={!name.trim() || !project}
        onClick={() => {
          addCategory("time", name, project);
          setName("");
        }}
      >
        Добавить в проект
      </button>
      <ul className="space-y-2">
        {timeCats.map((item) => (
          <li key={item} className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-panel px-3 py-3">
            <span>
              {item}
              <span className={`mt-0.5 block text-xs ${kremlinProjectClass(catProject[item] ?? "", boards) || (catProject[item] ? "text-mist" : "text-ember")}`}>
                {catProject[item] ? `Проект: ${catProject[item]}` : "Проект не назначен"}
              </span>
            </span>
            <span className="flex shrink-0 items-center gap-3 text-sm">
              <label className="flex items-center gap-1.5 text-xs text-mist" title="Нужна ли оценка этого действия">
                <input
                  type="checkbox"
                  className="size-4 accent-gold"
                  checked={!scoreOff.includes(item)}
                  onChange={(event) => setCategoryScore(item, event.target.checked)}
                />
                Оценка
              </label>
              <button
                type="button"
                className="text-gold"
                onClick={() => {
                  setEdit(item);
                  setNext(item);
                  setNextProject(catProject[item] || projects[0] || "Прочее");
                }}
              >
                Править
              </button>
              <button type="button" className="text-ember" onClick={() => deleteCategory("time", item)}>
                Удалить
              </button>
            </span>
          </li>
        ))}
      </ul>
      {edit ? (
        <Modal title="Категория" onClose={() => setEdit(null)}>
          <Field label="Название">
            <input className={inputClass} value={next} onChange={(event) => setNext(event.target.value)} />
          </Field>
          <Field label="Проект">
            <select className={inputClass} value={nextProject} onChange={(event) => setNextProject(event.target.value)}>
              {projects.map((item) => (
                <option key={item} className={kremlinProjectClass(item, boards)}>
                  {item}
                </option>
              ))}
            </select>
          </Field>
          <button
            type="button"
            className="w-full rounded-full bg-gold py-3 text-ink"
            onClick={() => {
              if (next.trim() && next.trim() !== edit) renameCategory("time", edit, next);
              placeCategory(next.trim() || edit, nextProject);
              setEdit(null);
            }}
          >
            Сохранить
          </button>
        </Modal>
      ) : null}
    </div>
  );
}

export function LibraryView({ section, shelf = "lists" }: { section: keyof typeof TITLES; shelf?: "lists" | "queue" | "read" }) {
  const projects = usePlanner((s) => s.projects);
  const boards = usePlanner((s) => s.boards);
  const timeCats = usePlanner((s) => s.timeCats);
  const catProject = usePlanner((s) => s.catProject ?? {});
  const addCategory = usePlanner((s) => s.addCategory);
  const renameCategory = usePlanner((s) => s.renameCategory);
  const deleteCategory = usePlanner((s) => s.deleteCategory);
  const contacts = usePlanner((s) => s.contacts);
  const personNotes = usePlanner((s) => s.personNotes ?? []);
  const ideas = usePlanner((s) => s.ideas);
  const books = usePlanner((s) => s.books);
  const addContact = usePlanner((s) => s.addContact);
  const updateContact = usePlanner((s) => s.updateContact);
  const deleteContact = usePlanner((s) => s.deleteContact);
  const addPersonNote = usePlanner((s) => s.addPersonNote);
  const updatePersonNote = usePlanner((s) => s.updatePersonNote);
  const deletePersonNote = usePlanner((s) => s.deletePersonNote);
  const addIdea = usePlanner((s) => s.addIdea);
  const addBook = usePlanner((s) => s.addBook);
  const addBooks = usePlanner((s) => s.addBooks);
  const updateBook = usePlanner((s) => s.updateBook);
  const deleteBook = usePlanner((s) => s.deleteBook);
  const assignBookTask = usePlanner((s) => s.assignBookTask);
  const addBookEntry = usePlanner((s) => s.addBookEntry);
  const deleteBookEntry = usePlanner((s) => s.deleteBookEntry);

  return (
    <div>
      <header className="mb-4">
        <p className="text-sm text-mist">Справочник</p>
        <h1 className="font-display text-4xl">{section === "books" ? "Чтение" : TITLES[section]}</h1>
      </header>
      {section === "time" ? (
        <Cats kind="time" names={timeCats} onAdd={addCategory} onRename={renameCategory} onDelete={deleteCategory} />
      ) : null}
      {section === "project" ? (
        <Cats
          kind="project"
          names={projects}
          boards={boards}
          notes={Object.fromEntries(
            projects.map((project) => [project, timeCats.filter((name) => (catProject[name] || "Прочее") === project).join(", ")]),
          )}
          onAdd={addCategory}
          onRename={renameCategory}
          onDelete={deleteCategory}
        />
      ) : null}
      {section === "people" ? (
        <People
          contacts={contacts}
          notes={personNotes}
          onAdd={addContact}
          onUpdate={updateContact}
          onDelete={deleteContact}
          onAddNote={addPersonNote}
          onUpdateNote={updatePersonNote}
          onDeleteNote={deletePersonNote}
        />
      ) : null}
      {section === "ideas" ? <Ideas ideas={ideas} onAdd={addIdea} /> : null}
      {section === "books" ? (
        <Books
          books={books}
          shelf={shelf}
          onAdd={addBook}
          onImport={addBooks}
          onUpdate={updateBook}
          onDelete={deleteBook}
          onTask={assignBookTask}
          onEntry={addBookEntry}
          onDeleteEntry={deleteBookEntry}
        />
      ) : null}
    </div>
  );
}

function Cats({
  kind,
  names,
  notes,
  boards = [],
  onAdd,
  onRename,
  onDelete,
}: {
  kind: "time" | "project";
  names: string[];
  notes?: Record<string, string>;
  boards?: { name: string; source?: string }[];
  onAdd: (kind: "time" | "project", name: string) => void;
  onRename: (kind: "time" | "project", from: string, to: string) => void;
  onDelete: (kind: "time" | "project", name: string) => void;
}) {
  const [name, setName] = useState("");
  const [edit, setEdit] = useState<string | null>(null);
  const [next, setNext] = useState("");
  return (
    <div>
      <div className="mb-3 flex gap-2">
        <input className={inputClass} placeholder="Новая категория" value={name} onChange={(event) => setName(event.target.value)} />
        <button
          type="button"
          className="rounded-full bg-gold px-4 text-ink"
          onClick={() => {
            onAdd(kind, name);
            setName("");
          }}
        >
          Добавить
        </button>
      </div>
      <ul className="space-y-2">
        {names.map((item) => {
          const marked = kind === "project" && kremlinProjectClass(item, boards);
          return (
          <li
            key={item}
            data-source={marked ? "kremlin" : "local"}
            className={
              marked
                ? "kremlin-source flex items-center justify-between gap-3 rounded-2xl border border-line border-l-4 px-3 py-3"
                : "flex items-center justify-between rounded-2xl border border-line bg-panel px-3 py-3"
            }
          >
            <span className={marked ? "flex min-w-0 flex-wrap items-center gap-2 kremlin-project" : "min-w-0"}>
              <span className="min-w-0">{item}</span>
              {marked ? KremlinBadge() : null}
              {notes?.[item] ? <span className="mt-0.5 block w-full text-xs text-mist">{notes[item]}</span> : null}
            </span>
            <span className="flex gap-3 text-sm">
              <button
                type="button"
                className="text-gold"
                onClick={() => {
                  setEdit(item);
                  setNext(item);
                }}
              >
                Править
              </button>
              <button type="button" className="text-ember" onClick={() => onDelete(kind, item)}>
                Удалить
              </button>
            </span>
          </li>
          );
        })}
      </ul>
      {edit ? (
        <Modal title="Категория" onClose={() => setEdit(null)}>
          <Field label="Название">
            <input className={inputClass} value={next} onChange={(event) => setNext(event.target.value)} />
          </Field>
          <button
            type="button"
            className="w-full rounded-full bg-gold py-3 text-ink"
            onClick={() => {
              onRename(kind, edit, next);
              setEdit(null);
            }}
          >
            Сохранить
          </button>
        </Modal>
      ) : null}
    </div>
  );
}

function People({
  contacts,
  notes,
  onAdd,
  onUpdate,
  onDelete,
  onAddNote,
  onUpdateNote,
  onDeleteNote,
}: {
  contacts: Contact[];
  notes: PersonNote[];
  onAdd: (contact: { name: string; group: string; birthday: string; kind?: PeopleEventKind }) => void;
  onUpdate: (id: string, patch: Partial<Omit<Contact, "id">>) => void;
  onDelete: (id: string) => void;
  onAddNote: (text: string, contactId?: string) => void;
  onUpdateNote: (id: string, patch: { text?: string; contactId?: string }) => void;
  onDeleteNote: (id: string) => void;
}) {
  const today = dayKey();
  const [eventName, setEventName] = useState("");
  const [kind, setKind] = useState<PeopleEventKind>("birthday");
  const [eventDate, setEventDate] = useState("");
  const [note, setNote] = useState("");
  const [notePerson, setNotePerson] = useState("");
  const [sort, setSort] = useState<"soon" | "asc" | "desc">("soon");
  const [tab, setTab] = useState<"dates" | "notes">("dates");
  const [filters, setFilters] = useState<PeopleFilters>(DEFAULT_PEOPLE_FILTERS);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState("");
  const [draftKind, setDraftKind] = useState<PeopleEventKind>("birthday");
  const [draftGroup, setDraftGroup] = useState("");
  const [draftDate, setDraftDate] = useState("");
  const [draftNotes, setDraftNotes] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  const [editingNote, setEditingNote] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState("");
  const [notePersonDraft, setNotePersonDraft] = useState("");
  const [noteError, setNoteError] = useState("");
  const filtered = contacts.filter((person) => matchesPeopleFilters(person, filters));
  const rows = filtered.map((person) => ({ person, next: nextCelebration(person.birthday, today) }));
  const listed = [...rows].sort((a, b) => comparePeople(a, b, sort));
  const soon = rows
    .filter(
      (item): item is { person: Contact; next: NonNullable<ReturnType<typeof nextCelebration>> } =>
        item.next != null && item.next.days <= 14,
    )
    .sort((a, b) => a.next.days - b.next.days || a.person.name.localeCompare(b.person.name, "ru"));
  const editing = contacts.find((person) => person.id === editingId) ?? null;
  const editingNotes = editing ? notes.filter((item) => item.contactId === editing.id) : [];
  const monthLabel = PEOPLE_MONTHS.find((item) => item.id === filters.month)?.label;

  function openEdit(person: Contact) {
    setEditingId(person.id);
    setDraftName(person.name);
    setDraftKind(contactKind(person));
    setDraftGroup(person.group);
    setDraftDate(birthdayToDateInput(person.birthday));
    setDraftNotes(Object.fromEntries(notes.filter((item) => item.contactId === person.id).map((item) => [item.id, item.text])));
    setFormError("");
  }

  function chooseDraftKind(next: PeopleEventKind) {
    setDraftKind(next);
    setDraftGroup((current) => {
      const trimmed = current.trim();
      if (!trimmed || trimmed === "День рождения" || trimmed === "Праздник") return contactKindLabel(next);
      return current;
    });
  }

  return (
    <div className="space-y-6">
      <nav className="flex flex-wrap gap-2">
        {(
          [
            ["dates", "Дни рождения и праздники"],
            ["notes", "Заметки"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`rounded-full px-4 py-2 text-sm ${tab === id ? "bg-gold text-ink" : "border border-line text-mist"}`}
          >
            {label}
          </button>
        ))}
      </nav>
      {tab === "dates" ? (
      <>
      <PeopleFiltersBar filters={filters} onChange={setFilters} />
      <section className="rounded-card border border-line bg-panel p-4">
        <h2 className="font-display text-2xl">Ближайшие 2 недели</h2>
        {soon.length === 0 ? (
          <p className="mt-2 text-sm text-mist">
            {peopleFiltersActive(filters) ? "В выбранном фильтре ближайших дат нет." : "В ближайшие 14 дней дней рождения и праздников нет."}
          </p>
        ) : null}
        <ul className="mt-3 space-y-2">
          {soon.map(({ person, next }) => (
            <li key={person.id} className="flex items-center justify-between gap-3 text-sm">
              <span>
                {person.name}
                <span className="text-mist"> · {personMeta(person)}</span>
              </span>
              <span className="shrink-0 text-gold">{whenLabel(next.days)}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="rounded-card border border-line bg-panel p-4">
        <h2 className="font-display text-2xl">
          Дни рождения и праздники
          {monthLabel ? <span className="text-gold"> · {monthLabel}</span> : null}
        </h2>
        <form
          className="mt-3 space-y-3"
          onSubmit={(event) => {
            event.preventDefault();
            if (!eventName.trim() || !eventDate) return;
            onAdd({
              name: eventName.trim(),
              group: kind === "holiday" ? "Праздник" : "День рождения",
              birthday: eventDate,
              kind,
            });
            setEventName("");
            setEventDate("");
          }}
        >
          <input className={inputClass} placeholder="Кого поздравить" value={eventName} onChange={(event) => setEventName(event.target.value)} />
          <div className="flex flex-wrap gap-2">
            <button type="button" className={`rounded-full px-3 py-1 text-sm ${kind === "birthday" ? "bg-gold text-ink" : "bg-panel-2 text-mist"}`} onClick={() => setKind("birthday")}>
              День рождения
            </button>
            <button type="button" className={`rounded-full px-3 py-1 text-sm ${kind === "holiday" ? "bg-gold text-ink" : "bg-panel-2 text-mist"}`} onClick={() => setKind("holiday")}>
              Праздник
            </button>
          </div>
          <input className={inputClass} type="date" value={eventDate} onChange={(event) => setEventDate(event.target.value)} aria-label="Дата" />
          <button type="submit" className="rounded-full bg-gold px-4 py-2 text-ink">
            Добавить
          </button>
        </form>
        <div className="mt-4 flex flex-wrap gap-2">
          {(
            [
              ["soon", "Ближайшие"],
              ["asc", "По возрастанию"],
              ["desc", "По убыванию"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setSort(id)}
              className={`rounded-full px-3 py-1 text-sm ${sort === id ? "bg-gold text-ink" : "bg-panel-2 text-mist"}`}
            >
              {label}
            </button>
          ))}
        </div>
        <ul className="mt-4 space-y-2">
          {listed.map(({ person, next }) => (
            <li key={person.id} className="flex flex-col gap-2 rounded-2xl border border-line px-3 py-3 sm:flex-row sm:items-center sm:justify-between">
              <span className="min-w-0">
                {person.name}
                <span className="mt-0.5 block text-xs text-mist">
                  {personMeta(person)}
                  {sort === "soon" && next ? ` · ${whenLabel(next.days)}` : ""}
                  {next?.year && contactKind(person) !== "holiday" && next.days === 0 ? ` · исполняется ${Number(today.slice(0, 4)) - next.year}` : ""}
                </span>
              </span>
              <span className="flex shrink-0 gap-4">
                <button type="button" className="min-h-11 text-sm text-gold" data-testid="people-edit" onClick={() => openEdit(person)}>
                  Править
                </button>
                <button type="button" className="min-h-11 text-sm text-ember" onClick={() => onDelete(person.id)}>
                  Удалить
                </button>
              </span>
            </li>
          ))}
        </ul>
        {listed.length === 0 ? (
          <p className="mt-4 text-sm text-mist" data-testid="people-empty">
            {peopleFiltersActive(filters) ? "Никого не нашлось. Смените месяц или сбросьте фильтр." : "Пока никого нет."}
          </p>
        ) : null}
      </section>
      </>
      ) : null}

      {tab === "notes" ? (
      <section className="rounded-card border border-line bg-panel p-4">
        <h2 className="font-display text-2xl">Заметки</h2>
        <form
          className="mt-3 space-y-3"
          onSubmit={(event) => {
            event.preventDefault();
            if (!note.trim()) return;
            onAddNote(note, notePerson);
            setNote("");
          }}
        >
          <select className={inputClass} value={notePerson} onChange={(event) => setNotePerson(event.target.value)}>
            <option value="">Без привязки к человеку</option>
            {[...contacts].sort((a, b) => a.name.localeCompare(b.name, "ru")).map((person) => (
              <option key={person.id} value={person.id}>
                {person.name}
              </option>
            ))}
          </select>
          <textarea className={inputClass} rows={3} placeholder="Заметка" value={note} onChange={(event) => setNote(event.target.value)} />
          <button type="submit" className="rounded-full bg-gold px-4 py-2 text-ink">
            Добавить
          </button>
        </form>
        <ul className="mt-4 space-y-2">
          {notes.map((item) => {
            const person = contacts.find((contact) => contact.id === item.contactId);
            const open = editingNote === item.id;
            return (
              <li key={item.id} className="rounded-2xl border border-line px-3 py-3">
                <p className="text-xs text-mist">
                  {person?.name ?? "Без привязки"} · {new Date(item.created).toLocaleString("ru-RU", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                </p>
                {open ? (
                  <form
                    className="mt-2 space-y-2"
                    data-testid="people-note-edit"
                    onSubmit={(event) => {
                      event.preventDefault();
                      const error = validateNoteText(noteDraft);
                      if (error) {
                        setNoteError(error);
                        return;
                      }
                      onUpdateNote(item.id, { text: noteDraft, contactId: notePersonDraft });
                      setEditingNote(null);
                      setNoteError("");
                    }}
                  >
                    <select className={inputClass} aria-label="Привязка заметки" value={notePersonDraft} onChange={(event) => setNotePersonDraft(event.target.value)}>
                      <option value="">Без привязки к человеку</option>
                      {[...contacts].sort((a, b) => a.name.localeCompare(b.name, "ru")).map((personOption) => (
                        <option key={personOption.id} value={personOption.id}>
                          {personOption.name}
                        </option>
                      ))}
                    </select>
                    <textarea className={inputClass} rows={3} aria-label="Текст заметки" value={noteDraft} onChange={(event) => setNoteDraft(event.target.value)} />
                    {noteError ? <p className="text-sm text-ember">{noteError}</p> : null}
                    <div className="flex gap-4">
                      <button type="submit" className="min-h-11 text-sm text-gold">
                        Сохранить
                      </button>
                      <button type="button" className="min-h-11 text-sm text-mist" onClick={() => setEditingNote(null)}>
                        Отмена
                      </button>
                    </div>
                  </form>
                ) : (
                  <>
                    <p className="mt-1 whitespace-pre-wrap">{item.text}</p>
                    <span className="mt-2 flex gap-4">
                      <button
                        type="button"
                        className="min-h-11 text-sm text-gold"
                        data-testid="people-note-edit-open"
                        onClick={() => {
                          setEditingNote(item.id);
                          setNoteDraft(item.text);
                          setNotePersonDraft(item.contactId);
                          setNoteError("");
                        }}
                      >
                        Править
                      </button>
                      <button type="button" className="min-h-11 text-sm text-ember" onClick={() => onDeleteNote(item.id)}>
                        Удалить
                      </button>
                    </span>
                  </>
                )}
              </li>
            );
          })}
        </ul>
      </section>
      ) : null}
      {editing ? (
        <Modal title="Карточка" onClose={() => setEditingId(null)}>
          <form
            className="space-y-3"
            data-testid="people-edit-form"
            onSubmit={(event) => {
              event.preventDefault();
              const birthday = birthdayFromDateInput(draftDate, editing.birthday);
              const error = validateContactDraft({ name: draftName, group: draftGroup, birthday, kind: draftKind });
              if (error) {
                setFormError(error);
                return;
              }
              const blankNote = editingNotes.find((item) => validateNoteText(draftNotes[item.id] ?? ""));
              if (blankNote) {
                setFormError("Заметка не может быть пустой");
                return;
              }
              onUpdate(editing.id, {
                name: draftName,
                group: draftGroup,
                birthday,
                kind: draftKind,
              });
              for (const item of editingNotes) onUpdateNote(item.id, { text: draftNotes[item.id] ?? item.text });
              setEditingId(null);
            }}
          >
            <Field label="Имя">
              <input className={inputClass} aria-label="Имя" value={draftName} onChange={(event) => setDraftName(event.target.value)} />
            </Field>
            <Field label="Тип">
              <div className="flex flex-wrap gap-2">
                <button type="button" className={`min-h-11 rounded-full px-3 py-1 text-sm ${draftKind === "birthday" ? "bg-gold text-ink" : "bg-panel-2 text-mist"}`} onClick={() => chooseDraftKind("birthday")}>
                  День рождения
                </button>
                <button type="button" className={`min-h-11 rounded-full px-3 py-1 text-sm ${draftKind === "holiday" ? "bg-gold text-ink" : "bg-panel-2 text-mist"}`} onClick={() => chooseDraftKind("holiday")}>
                  Праздник
                </button>
              </div>
            </Field>
            <Field label="Категория">
              <input className={inputClass} aria-label="Категория" value={draftGroup} onChange={(event) => setDraftGroup(event.target.value)} />
            </Field>
            <Field label="Дата">
              <input className={inputClass} type="date" aria-label="Дата события" value={draftDate} onChange={(event) => setDraftDate(event.target.value)} />
            </Field>
            {editingNotes.length ? (
              <div className="space-y-2">
                <p className="text-sm text-mist">Заметки</p>
                {editingNotes.map((item) => (
                  <textarea
                    key={item.id}
                    className={inputClass}
                    rows={2}
                    aria-label="Заметка карточки"
                    value={draftNotes[item.id] ?? ""}
                    onChange={(event) => setDraftNotes((current) => ({ ...current, [item.id]: event.target.value }))}
                  />
                ))}
              </div>
            ) : (
              <p className="text-sm text-mist">Заметок пока нет. Их можно добавить на вкладке «Заметки».</p>
            )}
            {formError ? (
              <p className="text-sm text-ember" data-testid="people-edit-error">
                {formError}
              </p>
            ) : null}
            <button type="submit" className="min-h-11 w-full rounded-full bg-gold py-3 text-ink" data-testid="people-save">
              Сохранить
            </button>
          </form>
        </Modal>
      ) : null}
    </div>
  );
}

function PeopleFiltersBar({ filters, onChange }: { filters: PeopleFilters; onChange: (filters: PeopleFilters) => void }) {
  return (
    <div className="grid gap-2 sm:grid-cols-2" data-testid="people-filters">
      <label className="block text-sm text-mist">
        Месяц
        <select
          className={`${inputClass} mt-1`}
          data-testid="people-month-filter"
          aria-label="Месяц"
          value={String(filters.month)}
          onChange={(event) => onChange({ ...filters, month: parsePeopleMonth(event.target.value) })}
        >
          <option value="0">Все месяцы</option>
          {PEOPLE_MONTHS.map((item) => (
            <option key={item.id} value={item.id}>
              {item.label}
            </option>
          ))}
        </select>
      </label>
      <label className="block text-sm text-mist">
        Тип
        <select
          className={`${inputClass} mt-1`}
          data-testid="people-kind-filter"
          aria-label="Тип события"
          value={filters.kind}
          onChange={(event) => onChange({ ...filters, kind: parsePeopleKind(event.target.value) })}
        >
          <option value="all">Все</option>
          <option value="birthday">Дни рождения</option>
          <option value="holiday">Праздники</option>
        </select>
      </label>
      <label className="block text-sm text-mist sm:col-span-2">
        Поиск
        <input
          className={`${inputClass} mt-1`}
          data-testid="people-search"
          aria-label="Поиск по имени или категории"
          placeholder="Имя или категория"
          value={filters.query}
          onChange={(event) => onChange({ ...filters, query: event.target.value })}
        />
      </label>
      {peopleFiltersActive(filters) ? (
        <button type="button" className="min-h-11 justify-self-start text-sm text-gold sm:col-span-2" data-testid="people-filter-reset" onClick={() => onChange(resetPeopleFilters())}>
          Сбросить фильтр
        </button>
      ) : null}
    </div>
  );
}

function personMeta(person: Contact) {
  const kind = contactKind(person);
  const label = contactKindLabel(kind);
  const date = contactCelebrationMonth(person.birthday) == null ? "дата не указана" : monthDayLabel(person.birthday);
  const group = person.group.trim() && person.group.trim() !== label ? ` · ${person.group.trim()}` : "";
  return `${label}${group} · ${date}`;
}

function whenLabel(days: number) {
  if (days === 0) return "сегодня";
  if (days === 1) return "завтра";
  return `через ${days} дн.`;
}

function comparePeople(
  a: { person: Contact; next: ReturnType<typeof nextCelebration> },
  b: { person: Contact; next: ReturnType<typeof nextCelebration> },
  sort: "soon" | "asc" | "desc",
) {
  if (sort === "soon") {
    const left = a.next?.days ?? 99999;
    const right = b.next?.days ?? 99999;
    return left - right || a.person.name.localeCompare(b.person.name, "ru");
  }
  const emptyLeft = contactCelebrationMonth(a.person.birthday) == null;
  const emptyRight = contactCelebrationMonth(b.person.birthday) == null;
  if (emptyLeft !== emptyRight) return emptyLeft ? 1 : -1;
  const left = calendarOrder(a.person.birthday);
  const right = calendarOrder(b.person.birthday);
  return sort === "asc" ? left - right || a.person.name.localeCompare(b.person.name, "ru") : right - left || a.person.name.localeCompare(b.person.name, "ru");
}

function calendarOrder(raw: string) {
  const parsed = parseCelebration(raw);
  if (!parsed) return 0;
  return parsed.month * 32 + parsed.day;
}

function Ideas({
  ideas,
  onAdd,
}: {
  ideas: { id: string; title: string; note: string }[];
  onAdd: (idea: { title: string; note: string }) => void;
}) {
  const [title, setTitle] = useState("");
  const [note, setNote] = useState("");
  return (
    <div>
      <input className={`${inputClass} mb-2`} placeholder="Идея" value={title} onChange={(e) => setTitle(e.target.value)} />
      <textarea className={`${inputClass} mb-2`} rows={3} placeholder="Суть" value={note} onChange={(e) => setNote(e.target.value)} />
      <button
        type="button"
        className="rounded-full bg-gold px-4 py-2 text-ink"
        onClick={() => {
          if (!title.trim()) return;
          onAdd({ title: title.trim(), note });
          setTitle("");
          setNote("");
        }}
      >
        Записать
      </button>
      <ul className="mt-4 space-y-2">
        {ideas.map((idea) => (
          <li key={idea.id} className="rounded-2xl border border-line bg-panel px-3 py-3">
            <p className="font-display text-xl">{idea.title}</p>
            <p className="text-sm text-mist">{idea.note}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}

const BOOK_KINDS: { id: BookKind; label: string }[] = [
  { id: "book", label: "Книга" },
  { id: "poem", label: "Стихотворение" },
  { id: "article", label: "Статья" },
  { id: "author", label: "Автор" },
];
const BOOK_STATUSES: { id: BookStatus; label: string }[] = [
  { id: "queue", label: "На прочтение" },
  { id: "reading", label: "Читаю" },
  { id: "later", label: "Отложено" },
  { id: "done", label: "Прочитано" },
  { id: "analyzed", label: "Проанализировано" },
];
const ENTRY_KINDS = [
  { id: "thought", label: "Мысль" },
  { id: "comment", label: "Комментарий" },
  { id: "review", label: "Рецензия" },
] as const;
const BOOK_ACTIONS: Record<BookKind, string[]> = {
  book: ["Прочитать", "Законспектировать", "Выписать цитаты"],
  poem: ["Проанализировать", "Выучить наизусть"],
  article: ["Прочитать", "Выписать главное"],
  author: ["Собрать произведения", "Прочитать главную вещь"],
};
const PRIORITIES: Priority[] = ["Срочно", "Высокий", "Средний", "Низкий"];

function Books({
  books,
  shelf,
  onAdd,
  onImport,
  onUpdate,
  onDelete,
  onTask,
  onEntry,
  onDeleteEntry,
}: {
  books: Book[];
  shelf: "lists" | "queue" | "read";
  onAdd: (book: Omit<Book, "id" | "date">) => void;
  onImport: (books: { title: string; author: string }[]) => number;
  onUpdate: (id: string, patch: Partial<Omit<Book, "id" | "date">>) => void;
  onDelete: (id: string) => void;
  onTask: (id: string, action: string, comment?: string) => boolean;
  onEntry: (id: string, entry: { kind: "thought" | "comment" | "review"; text: string; source?: string }) => void;
  onDeleteEntry: (id: string, entryId: string) => void;
}) {
  const [title, setTitle] = useState("");
  const [author, setAuthor] = useState("");
  const [kind, setKind] = useState<BookKind>("book");
  const [priority, setPriority] = useState<Priority>("Средний");
  const [deadline, setDeadline] = useState("");
  const [note, setNote] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState("");
  const [draftAuthor, setDraftAuthor] = useState("");
  const [draftDeadline, setDraftDeadline] = useState("");
  const [draftNote, setDraftNote] = useState("");
  const [draftPriority, setDraftPriority] = useState<Priority>("Средний");
  const [draftKind, setDraftKind] = useState<BookKind>("book");
  const [notice, setNotice] = useState("");
  const [paste, setPaste] = useState("");
  const [sort, setSort] = useState<"priority" | "new" | "old" | "title" | "author" | "deadline">("priority");
  const [status, setStatus] = useState<BookStatus | "all">("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [taskNote, setTaskNote] = useState<Record<string, string>>({});
  const [entryKind, setEntryKind] = useState<Record<string, "thought" | "comment" | "review">>({});
  const [entryText, setEntryText] = useState<Record<string, string>>({});
  const [entrySource, setEntrySource] = useState<Record<string, string>>({});
  const [taskToast, setTaskToast] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  useEffect(() => {
    if (!taskToast) return;
    const timer = window.setTimeout(() => setTaskToast(""), 4000);
    return () => window.clearTimeout(timer);
  }, [taskToast]);
  const shelfStatuses: BookStatus[] = shelf === "read" ? ["done", "analyzed"] : shelf === "queue" ? ["queue", "reading", "later"] : ["list"];
  function takeList(text: string, empty: string) {
    const parsed = parseBookList(text);
    const added = onImport(parsed);
    setNotice(added ? `Добавлено книг: ${added}` : parsed.length ? "Эти книги уже есть в списке" : empty);
    return added;
  }
  const shown = books
    .filter((book) => shelfStatuses.includes(book.status ?? "queue"))
    .filter((book) => status === "all" || (book.status ?? "queue") === status)
    .filter((book) => (!from || book.date >= from) && (!to || book.date <= to))
    .sort((a, b) => {
      if (sort === "title") return a.title.localeCompare(b.title, "ru");
      if (sort === "author") return a.author.localeCompare(b.author, "ru") || a.title.localeCompare(b.title, "ru");
      if (sort === "priority") return priorityRank(a.priority) - priorityRank(b.priority) || (a.deadline || "9999").localeCompare(b.deadline || "9999");
      if (sort === "deadline") return (a.deadline || "9999").localeCompare(b.deadline || "9999") || a.title.localeCompare(b.title, "ru");
      const byDate = a.date.localeCompare(b.date) || a.title.localeCompare(b.title, "ru");
      return sort === "old" ? byDate : -byDate;
    });
  return (
    <div>
      <nav className="mb-4 flex flex-wrap gap-2">
        {(
          [
            ["lists", "Списки литературы"],
            ["queue", "На прочтение"],
            ["read", "Прочитано"],
          ] as const
        ).map(([id, label]) => {
          const count = books.filter((book) => (id === "read" ? ["done", "analyzed"] : id === "queue" ? ["queue", "reading", "later"] : ["list"]).includes(book.status ?? "queue")).length;
          return (
            <Link
              key={id}
              to="/books"
              search={{ shelf: id }}
              className={`rounded-full px-4 py-2 text-sm ${shelf === id ? "bg-gold text-ink" : "border border-line text-mist"}`}
            >
              {label} · {count}
            </Link>
          );
        })}
      </nav>
      <p className="text-sm text-mist">
        {shelf === "lists"
          ? "Сюда попадает всё интересное сразу списком. Отметь важное и отправь на прочтение."
          : shelf === "queue"
            ? "Это выбранное к чтению. После книги отправь её в прочитанное — мысли и рецензии сохранятся."
            : "Здесь произведение живёт дальше: мысли, комментарии, рецензии и отметка «проанализировано»."}
      </p>
      {picked.length ? (
        <div className="flex flex-wrap items-center gap-3 rounded-card border border-gold bg-panel px-3 py-3">
          <span className="text-sm">Выбрано {picked.length}</span>
          <button
            type="button"
            className="rounded-full bg-gold px-4 py-2 text-sm text-ink"
            onClick={() => {
              const next = shelf === "lists" ? "queue" : shelf === "queue" ? "done" : "analyzed";
              picked.forEach((id) => onUpdate(id, { status: next }));
              setNotice(shelf === "lists" ? "Отправлено на прочтение" : shelf === "queue" ? "Отправлено в прочитанное" : "Отмечено как проанализированное");
              setPicked([]);
            }}
          >
            {shelf === "lists" ? "На прочтение" : shelf === "queue" ? "В прочитано" : "Проанализировано"}
          </button>
          <button type="button" className="text-sm text-mist" onClick={() => setPicked([])}>
            Снять выбор
          </button>
        </div>
      ) : null}
      {shelf === "lists" ? (
      <>
      <div className="mb-3 space-y-2 rounded-card border border-line bg-panel p-3">
        <input
          className={inputClass}
          placeholder="Название, автор или ссылка"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
        <div className="flex flex-col gap-2 sm:flex-row">
          <input className={inputClass} placeholder="Автор" value={author} onChange={(e) => setAuthor(e.target.value)} />
          <select className={inputClass} value={priority} onChange={(event) => setPriority(event.target.value as Priority)}>
            {PRIORITIES.map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
          <input className={inputClass} type="date" value={deadline} onChange={(event) => setDeadline(event.target.value)} aria-label="Срок прочтения" />
        </div>
        <div className="flex flex-wrap gap-2">
          {BOOK_KINDS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setKind(item.id)}
              className={`rounded-full px-3 py-1 text-sm ${kind === item.id ? "bg-gold text-ink" : "bg-panel-2 text-mist"}`}
            >
              {item.label}
            </button>
          ))}
        </div>
        <textarea className={inputClass} rows={2} placeholder="Зачем читать, что заметить" value={note} onChange={(event) => setNote(event.target.value)} />
        <button
          type="button"
          className="rounded-full bg-gold px-4 py-2 text-ink"
          onClick={() => {
            const captured = captureWork(title);
            if (!captured.title.trim() && !author.trim()) return;
            onAdd({
              title: captured.title.trim() || author.trim(),
              author: author.trim(),
              kind,
              priority,
              deadline,
              note: note.trim(),
              link: captured.link,
              status: "list",
            });
            setTitle("");
            setAuthor("");
            setNote("");
            setDeadline("");
          }}
        >
          В очередь
        </button>
      </div>
      <div className="mb-3 rounded-card border border-line bg-panel p-3">
        <textarea
          className={`${inputClass} min-h-32`}
          rows={6}
          placeholder={"Вставь список целиком, по одной книге в строке:\nТихий Дон — Шолохов\nМастер и Маргарита — Булгаков"}
          value={paste}
          onChange={(event) => setPaste(event.target.value)}
        />
        <button
          type="button"
          className="mt-2 rounded-full bg-gold px-4 py-2 text-ink"
          onClick={() => {
            if (!paste.trim()) return;
            if (takeList(paste, "В тексте не нашлось строк с книгами")) setPaste("");
          }}
        >
          Вставить список
        </button>
      </div>
      <label className="mb-4 flex cursor-pointer flex-col gap-2 rounded-card border border-dashed border-line bg-panel px-4 py-3 text-sm text-mist sm:flex-row sm:items-center sm:justify-between">
        <span>Список литературы: файл .txt или .csv, строка «Название — Автор»</span>
        <span className="rounded-full bg-gold px-4 py-2 text-center text-ink">Загрузить список</span>
        <input
          type="file"
          accept=".txt,.csv,.tsv,text/plain,text/csv"
          className="sr-only"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (!file) return;
            const reader = new FileReader();
            reader.onload = () => {
              const text = String(reader.result ?? "");
              if (text.startsWith("PK") || text.includes("\u0000")) {
                setNotice("Excel так не читается. Сохрани список как .txt или .csv: каждая строка — «Название — Автор»");
                return;
              }
              takeList(text, "В файле не нашлось строк с книгами");
            };
            reader.readAsText(file);
          }}
        />
      </label>
      </>
      ) : null}
      {notice ? <p className="mb-3 text-sm text-gold">{notice}</p> : null}
      <div className="mb-3 flex flex-wrap gap-2">
        <button type="button" onClick={() => setStatus("all")} className={`rounded-full px-3 py-1 text-sm ${status === "all" ? "bg-gold text-ink" : "bg-panel-2 text-mist"}`}>
          Все
        </button>
        {BOOK_STATUSES.filter((item) => shelfStatuses.includes(item.id)).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setStatus(item.id)}
            className={`rounded-full px-3 py-1 text-sm ${status === item.id ? "bg-gold text-ink" : "bg-panel-2 text-mist"}`}
          >
            {item.label}
          </button>
        ))}
      </div>
      <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center">
        <select className={inputClass} value={sort} onChange={(event) => setSort(event.target.value as typeof sort)} aria-label="Сортировка">
          <option value="priority">Сначала важные</option>
          <option value="deadline">По сроку прочтения</option>
          <option value="new">Сначала новые</option>
          <option value="old">Сначала старые</option>
          <option value="title">По названию</option>
          <option value="author">По автору</option>
        </select>
        <label className="flex items-center gap-2 text-sm text-mist">
          С
          <input className={inputClass} type="date" value={from} onChange={(event) => setFrom(event.target.value)} aria-label="Дата добавления с" />
        </label>
        <label className="flex items-center gap-2 text-sm text-mist">
          По
          <input className={inputClass} type="date" value={to} onChange={(event) => setTo(event.target.value)} aria-label="Дата добавления по" />
        </label>
        {from || to ? (
          <button type="button" className="text-sm text-gold" onClick={() => { setFrom(""); setTo(""); }}>
            Сбросить даты
          </button>
        ) : null}
      </div>
      <ul className="space-y-2">
        {shown.map((book) => (
          <li key={book.id} className="rounded-2xl border border-line bg-panel px-3 py-3">
            {editing === book.id ? (
              <form
                className="space-y-2"
                onSubmit={(event) => {
                  event.preventDefault();
                  if (!draftTitle.trim()) return;
                  onUpdate(book.id, { title: draftTitle, author: draftAuthor, deadline: draftDeadline, note: draftNote, priority: draftPriority, kind: draftKind });
                  setEditing(null);
                }}
              >
                <input className={inputClass} value={draftTitle} onChange={(event) => setDraftTitle(event.target.value)} />
                <input className={inputClass} value={draftAuthor} onChange={(event) => setDraftAuthor(event.target.value)} />
                <div className="flex flex-col gap-2 sm:flex-row">
                  <select className={inputClass} value={draftKind} onChange={(event) => setDraftKind(event.target.value as BookKind)}>
                    {BOOK_KINDS.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.label}
                      </option>
                    ))}
                  </select>
                  <select className={inputClass} value={draftPriority} onChange={(event) => setDraftPriority(event.target.value as Priority)}>
                    {PRIORITIES.map((item) => (
                      <option key={item}>{item}</option>
                    ))}
                  </select>
                  <input className={inputClass} type="date" value={draftDeadline} onChange={(event) => setDraftDeadline(event.target.value)} aria-label="Срок прочтения" />
                </div>
                <textarea className={inputClass} rows={2} value={draftNote} onChange={(event) => setDraftNote(event.target.value)} placeholder="Комментарий" />
                <div className="flex gap-3">
                  <button type="submit" className="text-sm text-gold">
                    Сохранить
                  </button>
                  <button type="button" className="text-sm text-ember" onClick={() => onDelete(book.id)}>
                    Удалить
                  </button>
                </div>
              </form>
            ) : (
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 gap-3">
                    <input
                      type="checkbox"
                      className="mt-1 size-4 accent-gold"
                      checked={picked.includes(book.id)}
                      onChange={(event) =>
                        setPicked((current) => (event.target.checked ? [...current, book.id] : current.filter((id) => id !== book.id)))
                      }
                      aria-label="Выбрать произведение"
                    />
                    <div>
                    <p>
                      {book.title}
                      {book.author ? ` — ${book.author}` : ""}
                    </p>
                    <p className="mt-1 text-xs text-mist">
                      {BOOK_KINDS.find((item) => item.id === (book.kind ?? "book"))?.label} · {book.priority ?? "Средний"}
                      {book.deadline ? ` · прочитать до ${book.deadline}` : ""} · добавлена {book.date}
                    </p>
                    {book.note ? <p className="mt-1 text-sm text-mist">{book.note}</p> : null}
                    {book.link ? (
                      <a className="mt-1 block truncate text-sm text-gold" href={book.link} target="_blank" rel="noreferrer">
                        {book.link}
                      </a>
                    ) : null}
                  </div>
                  </div>
                  <span className="flex shrink-0 flex-col items-end gap-2">
                    <button
                      type="button"
                      className="rounded-full bg-gold px-3 py-1 text-xs text-ink"
                      onClick={() => onUpdate(book.id, { status: shelf === "lists" ? "queue" : shelf === "queue" ? "done" : "analyzed" })}
                    >
                      {shelf === "lists" ? "На прочтение" : shelf === "queue" ? "В прочитано" : "Проанализировано"}
                    </button>
                    {shelf !== "lists" ? (
                      <button type="button" className="text-xs text-mist" onClick={() => onUpdate(book.id, { status: shelf === "read" ? "queue" : "list" })}>
                        Вернуть назад
                      </button>
                    ) : null}
                  <button
                    type="button"
                    className="shrink-0 text-sm text-gold"
                    onClick={() => {
                      setEditing(book.id);
                      setDraftTitle(book.title);
                      setDraftAuthor(book.author);
                      setDraftDeadline(book.deadline ?? "");
                      setDraftNote(book.note ?? "");
                      setDraftPriority(book.priority ?? "Средний");
                      setDraftKind(book.kind ?? "book");
                    }}
                  >
                    Править
                  </button>
                  </span>
                </div>
                <div className="mt-2 flex flex-wrap gap-2">
                  {BOOK_STATUSES.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onUpdate(book.id, { status: item.id })}
                      className={`rounded-full px-3 py-1 text-xs ${(book.status ?? "queue") === item.id ? "bg-gold text-ink" : "bg-panel-2 text-mist"}`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
                <div className="mt-2 flex flex-wrap gap-2">
                  {BOOK_ACTIONS[book.kind ?? "book"].map((action) => (
                    <button
                      key={action}
                      type="button"
                      className="rounded-full border border-line px-3 py-1 text-xs text-cream"
                      onClick={() => {
                        const created = onTask(book.id, action, taskNote[book.id] ?? "");
                        if (action === "Прочитать") onUpdate(book.id, { status: "queue" });
                        setTaskToast(
                          created
                            ? `«${action}: ${book.title}» назначена и попала в раздел «Задачи», категория «Чтение».${action === "Прочитать" ? " Произведение перенесено в «На прочтение»." : ""}`
                            : `«${action}: ${book.title}» уже есть в разделе «Задачи», категория «Чтение».${action === "Прочитать" ? " Произведение перенесено в «На прочтение»." : ""}`,
                        );
                      }}
                    >
                      {action}
                    </button>
                  ))}
                </div>
                <input
                  className={`${inputClass} mt-2`}
                  placeholder="Комментарий к задаче, затем нажми действие"
                  value={taskNote[book.id] ?? ""}
                  onChange={(event) => setTaskNote((current) => ({ ...current, [book.id]: event.target.value }))}
                />
                <ReadingLog
                  bookId={book.id}
                  entries={book.entries ?? []}
                  kind={entryKind[book.id] ?? "thought"}
                  text={entryText[book.id] ?? ""}
                  source={entrySource[book.id] ?? ""}
                  onKind={(value) => setEntryKind((current) => ({ ...current, [book.id]: value }))}
                  onText={(value) => setEntryText((current) => ({ ...current, [book.id]: value }))}
                  onSource={(value) => setEntrySource((current) => ({ ...current, [book.id]: value }))}
                  onAdd={() => {
                    onEntry(book.id, { kind: entryKind[book.id] ?? "thought", text: entryText[book.id] ?? "", source: entrySource[book.id] });
                    setEntryText((current) => ({ ...current, [book.id]: "" }));
                    setEntrySource((current) => ({ ...current, [book.id]: "" }));
                  }}
                  onDelete={(entryId) => onDeleteEntry(book.id, entryId)}
                />
              </div>
            )}
          </li>
        ))}
      </ul>
      {shown.length === 0 ? <p className="text-sm text-mist">В этом фильтре книг нет.</p> : null}
      {taskToast ? (
        <div className="fixed bottom-24 left-1/2 z-40 w-[min(24rem,calc(100vw-2rem))] -translate-x-1/2 rounded-card border border-gold bg-panel px-5 py-4 shadow-xl">
          <p className="font-display text-xl text-gold">Задача назначена</p>
          <p className="mt-1 text-sm">{taskToast}</p>
          <button type="button" className="mt-3 text-sm text-mist" onClick={() => setTaskToast("")}>
            Закрыть
          </button>
        </div>
      ) : null}
    </div>
  );
}

function priorityRank(priority?: Priority) {
  return { Срочно: 0, Высокий: 1, Средний: 2, Низкий: 3 }[priority ?? "Средний"];
}

function ReadingLog({
  bookId,
  entries,
  kind,
  text,
  source,
  onKind,
  onText,
  onSource,
  onAdd,
  onDelete,
}: {
  bookId: string;
  entries: { id: string; kind: "thought" | "comment" | "review"; text: string; source: string; created: string }[];
  kind: "thought" | "comment" | "review";
  text: string;
  source: string;
  onKind: (kind: "thought" | "comment" | "review") => void;
  onText: (value: string) => void;
  onSource: (value: string) => void;
  onAdd: () => void;
  onDelete: (id: string) => void;
}) {
  const counts = ENTRY_KINDS.map((item) => `${item.label.toLowerCase()}: ${entries.filter((entry) => entry.kind === item.id).length}`).join(" · ");
  return (
    <div className="mt-3 border-t border-line pt-3">
      <p className="text-xs text-mist">{counts}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {ENTRY_KINDS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => onKind(item.id)}
            className={`rounded-full px-3 py-1 text-xs ${kind === item.id ? "bg-gold text-ink" : "bg-panel-2 text-mist"}`}
          >
            {item.label}
          </button>
        ))}
      </div>
      {kind === "review" ? (
        <input className={`${inputClass} mt-2`} placeholder="Критик или источник" value={source} onChange={(event) => onSource(event.target.value)} />
      ) : null}
      <textarea className={`${inputClass} mt-2`} rows={2} placeholder="Текст останется у этого произведения" value={text} onChange={(event) => onText(event.target.value)} />
      <button type="button" className="mt-2 text-sm text-gold" onClick={onAdd}>
        Добавить в карточку
      </button>
      <ul className="mt-2 space-y-2">
        {entries.map((entry) => (
          <li key={`${bookId}-${entry.id}`} className="rounded-xl bg-panel-2 px-3 py-2 text-sm">
            <p className="text-xs text-mist">
              {ENTRY_KINDS.find((item) => item.id === entry.kind)?.label}
              {entry.source ? ` · ${entry.source}` : ""} · {new Date(entry.created).toLocaleString("ru-RU", { day: "numeric", month: "short" })}
            </p>
            <p className="mt-1 whitespace-pre-wrap">{entry.text}</p>
            <button type="button" className="mt-1 text-xs text-ember" onClick={() => onDelete(entry.id)}>
              Удалить
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function captureWork(raw: string) {
  const found = raw.match(/https?:\/\/\S+/);
  const link = found?.[0] ?? "";
  const title = raw.replace(link, "").trim();
  return { title: title || link, link };
}

function parseBookList(raw: string) {
  const lines = raw
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  if (!lines.length) return [];
  const head = lines[0].toLowerCase();
  const header = /(книга|название|title)/.test(head) && /(автор|author)/.test(head);
  return (header ? lines.slice(1) : lines).flatMap((line) => {
    const pair = splitBookLine(line);
    return pair.title ? [pair] : [];
  });
}

function splitBookLine(line: string) {
  const comma = line.split(/[;\t]/);
  if (comma.length >= 2) return { title: cleanCell(comma[0]), author: cleanCell(comma.slice(1).join(" ")) };
  const dash = line.split(/\s+[—–]\s+|\s+-\s+/);
  if (dash.length >= 2) return { title: cleanCell(dash[0]), author: cleanCell(dash.slice(1).join(" — ")) };
  const csv = line.split(",");
  if (csv.length === 2) return { title: cleanCell(csv[0]), author: cleanCell(csv[1]) };
  return { title: cleanCell(line), author: "" };
}

function cleanCell(value: string) {
  return value.trim().replace(/^["']|["']$/g, "");
}
