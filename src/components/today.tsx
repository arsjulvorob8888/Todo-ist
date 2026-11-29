import { Link } from "@tanstack/react-router";
import { Flame, Zap } from "lucide-react";
import { useEffect, useState } from "react";
import { ScorePips } from "@/components/score-pips";
import { dayKey, fmtHm, fmtSpan, formatDay, nextCelebration } from "@/lib/dates";
import { quoteForNow } from "@/lib/quotes";
import { playHabit, playStart, playTap, playWin } from "@/lib/sound";
import { authEnabled } from "@/lib/auth/client";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { SIGN_IN_TASKS_MESSAGE, tasksForSession } from "@/lib/recovery";
import { dayScore, habitDue, habitStreak, levelInfo, spanSeconds, streakCount, usePlanner, type Contact, type Pomo, type Task } from "@/lib/store";
import { TodayBirthdays } from "@/lib/today-birthdays";
import { KremlinAction, KremlinBadge, isKremlinSource, kremlinCardClass, kremlinCardStyle } from "@/lib/kremlin-mark";

export function Today() {
  const habits = usePlanner((s) => s.habits);
  const contacts = usePlanner((s) => s.contacts);
  const storedTasks = usePlanner((s) => s.tasks);
  const { user, isPending } = useCurrentUserState();
  const signedIn = Boolean(user && !user.isDevFallback);
  const tasks = tasksForSession(storedTasks, { signedIn });
  const ensureHabits = usePlanner((s) => s.ensureHabits);
  const toggleHabit = usePlanner((s) => s.toggleHabit);
  const spans = usePlanner((s) => s.spans);
  const xp = usePlanner((s) => s.xp);
  const scoreOff = usePlanner((s) => s.scoreOff ?? []);
  const timeCats = usePlanner((s) => s.timeCats);
  const completeTask = usePlanner((s) => s.completeTask);
  const startSpan = usePlanner((s) => s.startSpan);
  const stopSpan = usePlanner((s) => s.stopSpan);
  const updateSpan = usePlanner((s) => s.updateSpan);
  const startPomo = usePlanner((s) => s.startPomo);
  const focusTask = usePlanner((s) => s.focusTask);
  const pausePomo = usePlanner((s) => s.pausePomo);
  const stopPomo = usePlanner((s) => s.stopPomo);
  const pomo = usePlanner((s) => s.pomo);
  const [pomoTask, setPomoTask] = useState("");
  const [sessionReady, setSessionReady] = useState(false);
  useEffect(() => setSessionReady(true), []);
  const today = dayKey();
  const [, setTick] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setTick((n) => n + 1), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    ensureHabits();
  }, [ensureHabits]);

  const open = spans.find((span) => span.day === today && !span.end);
  const finished = spans.filter((span) => span.day === today && span.end).sort((a, b) => new Date(b.start).getTime() - new Date(a.start).getTime());
  const unrated = finished.filter((span) => !span.score && !scoreOff.includes(span.category));
  const score = dayScore(spans, today);
  const seconds = spans.filter((span) => span.day === today).reduce((sum, span) => sum + spanSeconds(span), 0);
  const done = tasks.filter((task) => task.completed.slice(0, 10) === today).length;
  const pomos = tasks.reduce((sum, task) => sum + (task.completed.slice(0, 10) === today ? task.pomodoros : 0), 0);
  const openTasks = tasks
    .filter((task) => task.status !== "Выполнено")
    .sort(byUrgency)
    .slice(0, 5);
  const level = levelInfo(xp);
  const streak = streakCount(tasks, spans);
  const [thought, setThought] = useState<ReturnType<typeof quoteForNow> | null>(null);
  useEffect(() => {
    const refresh = () => setThought(quoteForNow());
    refresh();
    const id = window.setInterval(refresh, 60_000);
    return () => window.clearInterval(id);
  }, []);

  return (
    <div className="space-y-6">
      <header>
        <p className="text-sm tracking-wide text-mist uppercase">Сегодня</p>
        <h1 className="font-display text-4xl capitalize">{formatDay(today)}</h1>
      </header>

      <Celebrations contacts={contacts} today={today} />

      <section className="grid gap-3 md:grid-cols-3">
        <div className="grid gap-3 md:col-span-2">
          <article className="rounded-card border border-gold/40 bg-panel p-5">
            <p className="text-xs tracking-wide text-gold uppercase">{thought?.period ?? "Мысль"}</p>
            {thought ? (
              <>
                <blockquote className="mt-2 font-display text-lg leading-relaxed text-cream md:text-xl">«{thought.text}»</blockquote>
                <p className="mt-3 text-sm text-mist">{thought.author}</p>
              </>
            ) : (
              <p className="mt-3 h-16 text-mist">...</p>
            )}
          </article>
          <TodayBirthdays contacts={contacts} today={today} />
          <div className="grid gap-3 sm:grid-cols-2">
        <article className="rounded-card border border-line bg-panel p-4">
          <div className="flex items-center gap-2 text-ember">
            <Flame className="size-5" />
            <span className="text-sm">Серия</span>
          </div>
          <p className="mt-2 font-display text-5xl">{streak}</p>
          <p className="text-sm text-mist">{streak ? "дней без пропуска" : "закрой дело — серия начнётся"}</p>
        </article>
        <article className="rounded-card border border-line bg-panel p-4">
          <div className="flex items-center gap-2 text-gold">
            <Zap className="size-5" />
            <span className="text-sm">Уровень {level.level}</span>
          </div>
          <p className="mt-3 font-display text-2xl">{xp} XP</p>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-panel-2">
            <div className="h-full bg-gold" style={{ width: `${(level.into / level.need) * 100}%` }} />
          </div>
          <p className="mt-1 text-xs text-mist">
            {level.into} / {level.need} до следующего
          </p>
        </article>
          </div>
        </div>
        <article className="flex h-full flex-col justify-between rounded-card border border-line bg-panel p-4">
          <div className="flex items-center gap-4">
            <Rings time={Math.min(1, seconds / (8 * 3600))} tasks={Math.min(1, done / 3)} pomos={Math.min(1, pomos / 4)} />
            <div className="text-sm text-mist">
              <p>
                <span className="text-gold">Время</span> {fmtHm(seconds)} / 8:00
              </p>
              <p>
                <span className="text-ember">Дела</span> {done} / 3
              </p>
              <p>
                <span className="text-cream">Помидоры</span> {pomos} / 4
              </p>
            </div>
          </div>
          <div className="mt-4 border-t border-line pt-3">
            <p className="text-xs tracking-wide text-mist uppercase">Оценка дня</p>
            <p className="font-display text-4xl text-cream">{score ?? "—"}</p>
            <p className="text-xs text-mist">
              {score != null ? `среднее из ${finished.length - unrated.length} этапов` : "оцени закрытые этапы"}
            </p>
          </div>
        </article>
      </section>

      <section className="rounded-card border border-line bg-panel p-4">
        {open ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs tracking-wide text-gold uppercase">Сейчас</p>
              <p className="font-display text-3xl">{open.category}</p>
              <p className="text-mist">{fmtSpan(spanSeconds(open))}</p>
            </div>
            <button type="button" onClick={() => { playTap(); stopSpan(today); }} className="animate-[live_1.4s_ease-out_infinite] rounded-full bg-ember px-4 py-2 text-ink">
              Стоп
            </button>
          </div>
        ) : (
          <p className="text-mist">Выбери, чем занят. Следующая категория сама закроет эту.</p>
        )}
        <div className="mt-4 flex flex-wrap gap-2">
          {timeCats.map((name) => (
            <button
              key={name}
              type="button"
              onClick={() => {
                playStart();
                startSpan(name);
              }}
              className={`rounded-full px-3 py-2 text-sm ${open?.category === name ? "bg-gold text-ink" : "bg-panel-2 text-cream"}`}
            >
              {name}
            </button>
          ))}
        </div>
        {unrated.length > 0 ? (
          <div className="mt-4 space-y-3 border-t border-line pt-4">
            <p className="text-sm text-mist">Как прошёл этап</p>
            {unrated.map((span) => (
              <div key={span.id}>
                <p className="mb-2 text-sm">{span.category}</p>
                <ScorePips value={span.score} onPick={(value) => updateSpan(span.id, { score: value })} />
              </div>
            ))}
          </div>
        ) : null}
        <p className="mt-4 text-sm text-mist">
          Оценка дня{" "}
          <span className="font-display text-2xl text-cream">{score ?? "—"}</span>
          {score != null ? ` из ${finished.filter((span) => span.score).length} этапов` : " — оцени закрытые этапы"}
        </p>
      </section>

      <Pomodoro
        tasks={tasks.filter((task) => task.status !== "Выполнено")}
        taskId={pomoTask}
        onTask={setPomoTask}
        pomo={pomo}
        now={Date.now()}
        onStart={(minutes) => {
          playStart();
          if (pomoTask) focusTask(pomoTask, minutes);
          else startPomo(minutes, "", "focus");
        }}
        onBreak={() => startPomo(5, pomo.taskId, "break")}
        onPause={pausePomo}
        onStop={stopPomo}
      />

      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-2xl">Привычки</h2>
          <Link to="/habits" className="text-sm text-gold">
            Все
          </Link>
        </div>
        {habits.filter((habit) => habitDue(habit, today)).length === 0 ? (
          <p className="rounded-card border border-dashed border-line p-4 text-sm text-mist">Добавь привычку — отметка сама включит категорию «Привычки» в тайминге.</p>
        ) : (
          <ul className="space-y-2">
            {habits
              .filter((habit) => habitDue(habit, today))
              .map((habit) => {
                const done = habit.done.includes(today);
                return (
                  <li key={habit.id}>
                    <button
                      type="button"
                      onClick={() => {
                        const result = toggleHabit(habit.id);
                        if (!result) return;
                        if (result.undone) playTap();
                        else if (result.allDone) playWin();
                        else playHabit();
                      }}
                      className={`flex w-full items-start gap-3 rounded-card border px-3 py-3 text-left ${done ? "border-gold bg-gold/10" : "border-line bg-panel"}`}
                    >
                      <span className={`flex size-7 shrink-0 items-center justify-center rounded-full border-2 text-sm ${done ? "border-gold bg-gold text-ink" : "border-gold"}`}>
                        {done ? "✓" : ""}
                      </span>
                      <span className={`min-w-0 flex-1 text-sm ${done ? "text-mist line-through" : ""}`}>{habit.title}</span>
                      <span className="shrink-0 text-xs text-mist">{habitStreak(habit.done, today)} дн.</span>
                    </button>
                  </li>
                );
              })}
          </ul>
        )}
      </section>

      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-2xl">Ближайшие дела</h2>
          <Link to="/tasks" className="text-sm text-gold">
            Все задачи
          </Link>
        </div>
        {openTasks.length === 0 ? (
          <p className="rounded-card border border-dashed border-line p-6 text-mist">
            {sessionReady && authEnabled && !isPending && !signedIn && tasks.length === 0
              ? SIGN_IN_TASKS_MESSAGE
              : "Список пуст. Добавь одно дело — и закрой его."}
          </p>
        ) : (
          <ul className="space-y-2">
            {openTasks.map((task) => {
              const urgent = task.priority === "Срочно";
              const high = task.priority === "Высокий";
              const kremlin = isKremlinSource(task);
              return (
              <li
                key={task.id}
                data-source={kremlin ? "kremlin" : "local"}
                style={kremlinCardStyle(task)}
                className={`flex items-center gap-3 rounded-card border border-line border-l-4 px-3 py-3 ${kremlin ? kremlinCardClass(task) : urgent ? "border-l-ember bg-ember/10" : high ? "border-l-gold bg-panel" : "border-l-line bg-panel"}`}
              >
                <button
                  type="button"
                  aria-label="Выполнить"
                  onClick={() => completeTask(task.id)}
                  className={`size-8 shrink-0 rounded-full border-2 ${urgent ? "border-ember" : "border-gold"}`}
                />
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2">
                    <span className="min-w-0">{task.title}</span>
                    {kremlin ? KremlinBadge() : null}
                    <span className={`rounded-full px-2 py-0.5 text-[11px] leading-none font-semibold ${urgent ? "bg-ember text-ink" : high ? "border border-gold text-gold" : "bg-panel-2 text-mist"}`}>
                      {task.priority}
                    </span>
                  </p>
                  <p className="text-xs text-mist">
                    Поставлена {new Date(task.created).toLocaleString("ru-RU", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                    {" · "}
                    дедлайн {task.deadline ? new Date(task.deadline + "T00:00:00").toLocaleDateString("ru-RU", { day: "numeric", month: "short" }) : "не задан"}
                  </p>
                  <KremlinAction source={task.source} actionUrl={task.actionUrl} actionHint={task.actionHint} className="mt-2" />
                </div>
                <button
                  type="button"
                  onClick={() => {
                    playStart();
                    focusTask(task.id, 25);
                  }}
                  className="rounded-full bg-gold px-3 py-2 text-sm text-ink"
                >
                  25 мин
                </button>
              </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}

function byUrgency(a: Task, b: Task) {
  const weight: Record<string, number> = { Срочно: 0, Высокий: 1, Средний: 2, Низкий: 3 };
  const leftUrgent = a.priority === "Срочно" ? 0 : 1;
  const rightUrgent = b.priority === "Срочно" ? 0 : 1;
  if (leftUrgent !== rightUrgent) return leftUrgent - rightUrgent;
  const leftDay = a.deadline || "9999-99-99";
  const rightDay = b.deadline || "9999-99-99";
  if (leftDay !== rightDay) return leftDay < rightDay ? -1 : 1;
  return (weight[a.priority] ?? 2) - (weight[b.priority] ?? 2);
}

function Pomodoro({
  tasks,
  taskId,
  onTask,
  pomo,
  now,
  onStart,
  onBreak,
  onPause,
  onStop,
}: {
  tasks: Task[];
  taskId: string;
  onTask: (id: string) => void;
  pomo: Pomo;
  now: number;
  onStart: (minutes: number) => void;
  onBreak: () => void;
  onPause: () => void;
  onStop: () => void;
}) {
  const left = pomo.running ? Math.max(0, Math.round((pomo.endsAt - now) / 1000)) : pomo.remaining;
  const active = pomo.running || pomo.mode === "break";
  const linked = tasks.find((task) => task.id === (pomo.running || pomo.mode === "break" ? pomo.taskId : taskId));
  return (
    <section className="rounded-card border border-gold bg-panel p-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="flex items-center gap-1.5 text-xs tracking-wide text-gold uppercase">
            <Tomato className="size-4" />
            Pomidorro
          </p>
          <h2 className="font-display text-3xl">{active ? fmtSpan(left) : "25 минут одного дела"}</h2>
          {linked ? <p className="mt-1 font-display text-xl">{linked.title}</p> : null}
          <p className="mt-1 max-w-xl text-sm text-mist">
            {pomo.mode === "break"
              ? "Фокус закрыт. Пять минут не трогай задачу, потом следующий круг."
              : "Один круг: 25 или 50 минут без переключений, затем 5 минут отдыха. Четыре круга за день закрывают кольцо."}
          </p>
        </div>
        {active ? (
          <div className="flex gap-2">
            {pomo.mode === "break" && !pomo.running ? (
              <button type="button" onClick={onBreak} className="rounded-full bg-gold px-4 py-2 text-ink">
                Перерыв 5 мин
              </button>
            ) : (
              <button type="button" onClick={onPause} className="rounded-full bg-panel-2 px-4 py-2">
                {pomo.running ? "Пауза" : "Дальше"}
              </button>
            )}
            <button type="button" onClick={onStop} className="rounded-full bg-ember px-4 py-2 text-ink">
              Сбросить
            </button>
          </div>
        ) : (
          <div className="flex gap-2">
            <button type="button" onClick={() => onStart(25)} className="rounded-full bg-gold px-4 py-2 text-ink">
              Старт 25
            </button>
            <button type="button" onClick={() => onStart(50)} className="rounded-full bg-panel-2 px-4 py-2">
              Старт 50
            </button>
          </div>
        )}
      </div>
      <label className="mt-4 block text-sm text-mist">
        К какой задаче
        <select
          className="mt-1 w-full rounded-xl border border-line bg-panel-2 px-3 py-3 text-cream"
          value={active ? pomo.taskId : taskId}
          onChange={(event) => onTask(event.target.value)}
          disabled={active}
        >
          <option value="">Без задачи</option>
          {tasks.map((task) => (
            <option key={task.id} value={task.id}>
              {task.title}
            </option>
          ))}
        </select>
      </label>
      {linked ? <p className="mt-2 text-sm text-gold">{linked.title}</p> : null}
    </section>
  );
}

function Tomato({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path d="M12 5.2c.6-1.6 2.2-2.6 3.4-2.7-.3 1.7-1.6 2.8-2.8 3.2" fill="#8fbf6a" />
      <path d="M11.2 6.2c1.6-.2 2.8.6 3.4 1.4" fill="none" stroke="#8fbf6a" strokeWidth="1.2" strokeLinecap="round" />
      <ellipse cx="12" cy="14.2" rx="6.4" ry="5.6" fill="#ef5d32" />
      <path d="M9.4 12.2c.3 1.1-.1 1.8-.8 2.2" fill="none" stroke="#f6d27a" strokeWidth="1" strokeLinecap="round" />
    </svg>
  );
}

function Rings({ time, tasks, pomos }: { time: number; tasks: number; pomos: number }) {
  const rings = [
    { r: 46, pct: time, color: "var(--color-gold)" },
    { r: 34, pct: tasks, color: "var(--color-ember)" },
    { r: 22, pct: pomos, color: "var(--color-cream)" },
  ];
  return (
    <svg viewBox="0 0 120 120" className="size-28 shrink-0">
      {rings.map((ring) => {
        const c = 2 * Math.PI * ring.r;
        return (
          <g key={ring.r}>
            <circle cx="60" cy="60" r={ring.r} fill="none" stroke="var(--color-line)" strokeWidth="8" />
            <circle
              cx="60"
              cy="60"
              r={ring.r}
              fill="none"
              stroke={ring.color}
              strokeWidth="8"
              strokeLinecap="round"
              strokeDasharray={`${c * ring.pct} ${c}`}
              transform="rotate(-90 60 60)"
            />
          </g>
        );
      })}
    </svg>
  );
}

function Celebrations({ contacts, today }: { contacts: Contact[]; today: string }) {
  const rows = contacts
    .map((person) => ({ person, next: nextCelebration(person.birthday, today) }))
    .filter((item): item is { person: Contact; next: NonNullable<ReturnType<typeof nextCelebration>> } => item.next != null && item.next.days <= 1)
    .sort((a, b) => a.next.days - b.next.days);
  if (rows.length === 0) return null;
  const todayRows = rows.filter((item) => item.next.days === 0);
  const tomorrowRows = rows.filter((item) => item.next.days === 1);
  return (
    <section className="rounded-card border border-gold bg-panel p-4">
      <p className="text-xs tracking-wide text-gold uppercase">Не забудь поздравить</p>
      {todayRows.length ? <CelebrationLine label="Сегодня" rows={todayRows} /> : null}
      {tomorrowRows.length ? <CelebrationLine label="Завтра" rows={tomorrowRows} /> : null}
    </section>
  );
}

function CelebrationLine({
  label,
  rows,
}: {
  label: string;
  rows: { person: Contact; next: { day: string; year?: number } }[];
}) {
  return (
    <p className="mt-2 text-sm">
      <span className="text-mist">{label}: </span>
      {rows
        .map(({ person, next }) => {
          const kind = person.kind === "holiday" ? "праздник" : "день рождения";
          const age = next.year && person.kind !== "holiday" ? Number(next.day.slice(0, 4)) - next.year : 0;
          return `${person.name} — ${kind}${age > 0 ? `, ${age}` : ""}`;
        })
        .join(" · ")}
    </p>
  );
}
