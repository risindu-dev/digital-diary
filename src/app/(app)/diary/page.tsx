import type { Metadata } from "next";
import Link from "next/link";
import { MonthNav, resolveMonth } from "@/components/month-nav";
import { ButtonLink, cx, PageHeader } from "@/components/ui";
import { getSettings, listCategories, monthSummary } from "@/lib/data";
import { datesOfMonth, formatDateLong, formatMonthLabel, monthOf, todayInZone, weekdayMondayFirst } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { formatDuration } from "@/lib/time";

export const metadata: Metadata = { title: "Diary" };

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export default async function DiaryPage({ searchParams }: PageProps<"/diary">) {
  const settings = await getSettings();
  const today = todayInZone(settings.timeZone);
  const month = resolveMonth((await searchParams).month, monthOf(today));
  const [summary, categories] = await Promise.all([monthSummary(month), listCategories({ includeArchived: true })]);
  const colorOf = new Map(categories.map((c) => [c.id, c.color]));

  const dates = datesOfMonth(month);
  const leading = weekdayMondayFirst(dates[0]);

  return (
    <div>
      <PageHeader
        title={formatMonthLabel(month)}
        description={
          summary.totalMinutes > 0 ? (
            <>
              <span className="num font-semibold text-ink">{formatDuration(summary.totalMinutes)}</span> over{" "}
              {summary.daysWorked} {summary.daysWorked === 1 ? "day" : "days"},{" "}
              <span className="num font-semibold text-ink">{formatMoney(summary.amountCents, settings.currency)}</span>{" "}
              billable
            </>
          ) : (
            "Nothing logged this month yet. Pick a day to add work."
          )
        }
        actions={
          <>
            <MonthNav basePath="/diary" month={month} currentMonth={monthOf(today)} />
            <ButtonLink href={`/overview?month=${month}`} variant="quiet" size="sm">
              Overview
            </ButtonLink>
          </>
        }
      />

      <div className="overflow-hidden rounded-[var(--radius-panel)] border border-rule bg-rule">
        <div className="grid grid-cols-7 gap-px" aria-hidden>
          {WEEKDAYS.map((d) => (
            <div
              key={d}
              className="bg-paper-deep px-2 py-2 text-center text-xs font-semibold text-ink-soft sm:text-left sm:px-3"
            >
              {d}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-px">
          {Array.from({ length: leading }, (_, i) => (
            <div key={`pad-${i}`} className="bg-paper min-h-20 sm:min-h-28" aria-hidden />
          ))}
          {dates.map((date) => {
            const day = summary.days.get(date);
            const isToday = date === today;
            const isFuture = date > today;
            const weekend = weekdayMondayFirst(date) >= 5;
            return (
              <Link
                key={date}
                href={`/diary/${date}`}
                aria-label={`${formatDateLong(date)}${day ? `, ${formatDuration(day.minutes)} logged` : ", nothing logged"}`}
                className={cx(
                  "group relative flex min-h-20 flex-col justify-between p-2 sm:min-h-28 sm:p-3 transition-colors focus-visible:z-10",
                  weekend ? "bg-[#f7f8fa]" : "bg-surface",
                  "hover:bg-highlight-soft",
                )}
              >
                <span
                  className={cx(
                    "num self-start text-sm font-semibold",
                    isToday && "rounded-full bg-highlight px-2 -mx-1",
                    isFuture && !isToday && "text-ink-faint",
                  )}
                >
                  {Number(date.slice(8))}
                </span>
                {day ? (
                  <div>
                    <p className="num font-display text-sm sm:text-lg font-bold leading-none">
                      {formatDuration(day.minutes)}
                    </p>
                    <div className="mt-1.5 flex h-1.5 gap-[2px] overflow-hidden rounded-full" aria-hidden>
                      {day.byCategory.map((c) => (
                        <span
                          key={c.categoryId}
                          className="h-full"
                          style={{ flexGrow: c.minutes, backgroundColor: colorOf.get(c.categoryId) ?? "#8a94a3" }}
                        />
                      ))}
                    </div>
                  </div>
                ) : null}
              </Link>
            );
          })}
          {Array.from({ length: (7 - ((leading + dates.length) % 7)) % 7 }, (_, i) => (
            <div key={`tail-${i}`} className="bg-paper min-h-20 sm:min-h-28" aria-hidden />
          ))}
        </div>
      </div>

      {summary.categories.length > 0 ? (
        <ul className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-sm text-ink-soft" aria-label="Category colors">
          {summary.categories.map((c) => (
            <li key={c.categoryId} className="inline-flex items-center gap-1.5">
              <span aria-hidden className="size-2.5 rounded-full" style={{ backgroundColor: c.color }} />
              {c.name}
              <span className="num font-semibold text-ink">{formatDuration(c.minutes)}</span>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
