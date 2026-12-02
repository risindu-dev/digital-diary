import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { entriesOn, getSettings, listCategories, runningTimer } from "@/lib/data";
import { addDays, formatDateLong, formatWeekday, fromISODate, todayInZone, type ISODate } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { formatDuration } from "@/lib/time";
import { ButtonLink, EmptyState, Panel } from "../ui";
import { DayRibbon } from "./day-ribbon";
import { EntryForm } from "./entry-form";
import { EntryList } from "./entry-list";
import { TimerPanel } from "./timer-panel";

export async function DayView({ date }: { date: ISODate }) {
  const [settings, categories, rows, timer] = await Promise.all([
    getSettings(),
    listCategories(),
    entriesOn(date),
    runningTimer(),
  ]);
  const today = todayInZone(settings.timeZone);
  const isToday = date === today;
  const isFuture = date > today;

  const total = rows.reduce((s, r) => s + r.minutes, 0);
  const billableCents = rows
    .filter((r) => r.billable)
    .reduce((s, r) => s + Math.round((r.minutes * r.categoryRateCents) / 60), 0);

  const dayNumber = fromISODate(date).getUTCDate();
  const monthYear = new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric", timeZone: "UTC" }).format(
    fromISODate(date),
  );

  return (
    <div className="flex flex-col gap-8">
      {/* Date masthead: the day's number is the largest thing on the page. */}
      <header className="flex flex-wrap items-end justify-between gap-6">
        <div className="flex items-end gap-5">
          <p
            className="font-display num text-[5.5rem] sm:text-[7rem] leading-[0.8] font-extrabold tracking-[-0.04em]"
            aria-hidden
          >
            {dayNumber}
          </p>
          <div className="pb-1">
            <h1 className="font-display text-2xl sm:text-3xl font-bold leading-tight">
              {isToday ? <span className="marker">{formatWeekday(date)}</span> : formatWeekday(date)}
            </h1>
            <p className="text-ink-soft">
              {monthYear}
              {isToday ? ", today" : null}
            </p>
            <span className="sr-only">{formatDateLong(date)}</span>
          </div>
        </div>

        <nav aria-label="Change day" className="no-print flex items-center gap-1">
          <ButtonLink href={`/diary/${addDays(date, -1)}`} variant="ghost" size="sm" aria-label="Previous day">
            <ChevronLeft className="size-4" aria-hidden />
          </ButtonLink>
          {!isToday ? (
            <ButtonLink href="/" variant="quiet" size="sm">
              Today
            </ButtonLink>
          ) : null}
          <ButtonLink href={`/diary/${addDays(date, 1)}`} variant="ghost" size="sm" aria-label="Next day">
            <ChevronRight className="size-4" aria-hidden />
          </ButtonLink>
          <ButtonLink href={`/diary?month=${date.slice(0, 7)}`} variant="ghost" size="sm">
            Month
          </ButtonLink>
        </nav>
      </header>

      {categories.length === 0 ? (
        <EmptyState
          title="Add a category to start logging"
          action={
            <ButtonLink href="/categories" variant="primary">
              Add a category
            </ButtonLink>
          }
        >
          Categories are the kinds of work you bill for, like Development or Design. Each one has its own hourly rate.
        </EmptyState>
      ) : (
        <>
          <section aria-labelledby="day-total">
            <div className="mb-4 flex flex-wrap items-baseline gap-x-8 gap-y-2">
              <p id="day-total" className="font-display text-[2.25rem] leading-none font-bold num">
                {formatDuration(total)}
                <span className="ml-2 text-base font-semibold text-ink-soft">logged</span>
              </p>
              {billableCents > 0 ? (
                <p className="text-ink-soft">
                  <span className="num font-semibold text-ink">{formatMoney(billableCents, settings.currency)}</span>{" "}
                  billable
                </p>
              ) : null}
            </div>
            <DayRibbon
              targetMinutes={settings.dailyTargetMinutes}
              entries={rows.map((r) => ({
                id: r.id,
                title: r.title,
                minutes: r.minutes,
                color: r.categoryColor,
                categoryName: r.categoryName,
              }))}
            />
          </section>

          {isToday ? (
            <TimerPanel
              categories={categories}
              timer={
                timer?.startedAt
                  ? {
                      title: timer.title,
                      categoryName: timer.categoryName,
                      categoryColor: timer.categoryColor,
                      startedAt: timer.startedAt.toISOString(),
                    }
                  : null
              }
            />
          ) : timer ? (
            <p className="text-sm text-ink-soft">
              A timer is running for <span className="font-semibold text-ink">{timer.title}</span>.{" "}
              <Link href="/" className="font-semibold underline underline-offset-4">
                Go to today
              </Link>
            </p>
          ) : null}

          <div className="grid gap-8 lg:grid-cols-[1fr_1fr] xl:grid-cols-[1.1fr_1fr] items-start">
            <Panel className="p-5 sm:p-6" aria-labelledby="log-heading">
              <h2 id="log-heading" className="text-lg font-bold mb-1">
                {isFuture ? "Plan ahead" : "Log work"}
              </h2>
              <p className="text-sm text-ink-soft mb-5">
                {isToday ? "Finished something without the timer? Add it here." : `Adds to ${formatDateLong(date)}.`}
              </p>
              <EntryForm date={date} categories={categories} />
            </Panel>

            <section aria-labelledby="entries-heading">
              <h2 id="entries-heading" className="text-lg font-bold mb-4">
                {rows.length === 0 ? "Entries" : `${rows.length} ${rows.length === 1 ? "entry" : "entries"}`}
              </h2>
              {rows.length === 0 ? (
                <p className="text-ink-soft">Entries you log for this day show up here.</p>
              ) : (
                <EntryList
                  date={date}
                  categories={categories}
                  entries={rows.map((r) => ({
                    id: r.id,
                    title: r.title,
                    notes: r.notes,
                    minutes: r.minutes,
                    billable: r.billable,
                    categoryId: r.categoryId,
                    categoryName: r.categoryName,
                    categoryColor: r.categoryColor,
                  }))}
                />
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
}
