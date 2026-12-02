import type { Metadata } from "next";
import { DailyHoursChart } from "@/components/charts/daily-hours-chart";
import { MonthNav, resolveMonth } from "@/components/month-nav";
import { ButtonLink, EmptyState, PageHeader, Panel } from "@/components/ui";
import { getSettings, listCategories, monthSummary } from "@/lib/data";
import { datesOfMonth, formatMonthLabel, fromISODate, monthOf, todayInZone } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { formatDuration } from "@/lib/time";

export const metadata: Metadata = { title: "Overview" };

const dayLabel = new Intl.DateTimeFormat("en-US", {
  weekday: "short",
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});

export default async function OverviewPage({ searchParams }: PageProps<"/overview">) {
  const settings = await getSettings();
  const today = todayInZone(settings.timeZone);
  const month = resolveMonth((await searchParams).month, monthOf(today));
  const [summary, categories] = await Promise.all([monthSummary(month), listCategories({ includeArchived: true })]);
  const byId = new Map(categories.map((c) => [c.id, c]));

  const points = datesOfMonth(month).map((date) => {
    const day = summary.days.get(date);
    return {
      date,
      label: dayLabel.format(fromISODate(date)),
      minutes: day?.minutes ?? 0,
      parts: (day?.byCategory ?? [])
        .map((p) => ({
          name: byId.get(p.categoryId)?.name ?? "Unknown",
          color: byId.get(p.categoryId)?.color ?? "#8a94a3",
          minutes: p.minutes,
        }))
        .sort((a, b) => b.minutes - a.minutes),
    };
  });

  const avg = summary.daysWorked > 0 ? Math.round(summary.totalMinutes / summary.daysWorked) : 0;
  const nonBillable = summary.totalMinutes - summary.billableMinutes;
  const maxCat = Math.max(1, ...summary.categories.map((c) => c.minutes));

  return (
    <div>
      <PageHeader
        title={formatMonthLabel(month)}
        description="How the month's hours and earnings add up."
        actions={<MonthNav basePath="/overview" month={month} currentMonth={monthOf(today)} />}
      />

      {summary.totalMinutes === 0 ? (
        <EmptyState
          title="No work logged this month"
          action={
            <ButtonLink href="/" variant="primary">
              Log today&apos;s work
            </ButtonLink>
          }
        >
          Once you log time, this page shows your hours per day and what each category earned.
        </EmptyState>
      ) : (
        <div className="flex flex-col gap-8">
          {/* Figures: earnings lead, the rest support it. */}
          <section aria-label="Month totals" className="grid gap-6 sm:grid-cols-[1.4fr_1fr_1fr_1fr] items-end">
            <div>
              <p className="text-sm font-semibold text-ink-soft">Billable this month</p>
              <p className="font-display num text-[2.75rem] leading-none font-extrabold tracking-tight mt-1">
                {formatMoney(summary.amountCents, settings.currency)}
              </p>
            </div>
            <div>
              <p className="text-sm font-semibold text-ink-soft">Hours logged</p>
              <p className="font-display num text-2xl font-bold mt-1">{formatDuration(summary.totalMinutes)}</p>
              {nonBillable > 0 ? (
                <p className="text-xs text-ink-soft num">{formatDuration(nonBillable)} not billable</p>
              ) : null}
            </div>
            <div>
              <p className="text-sm font-semibold text-ink-soft">Days worked</p>
              <p className="font-display num text-2xl font-bold mt-1">{summary.daysWorked}</p>
            </div>
            <div>
              <p className="text-sm font-semibold text-ink-soft">Average day</p>
              <p className="font-display num text-2xl font-bold mt-1">{formatDuration(avg)}</p>
            </div>
          </section>

          <Panel className="p-5 sm:p-7" aria-labelledby="daily-heading">
            <div className="mb-6 flex flex-wrap items-baseline justify-between gap-2">
              <h2 id="daily-heading" className="text-lg font-bold">
                Hours per day
              </h2>
              <p className="text-sm text-ink-soft">
                Dashed line: your {formatDuration(settings.dailyTargetMinutes)} daily target
              </p>
            </div>
            <DailyHoursChart points={points} targetMinutes={settings.dailyTargetMinutes} today={today} />
          </Panel>

          <Panel className="p-5 sm:p-7" aria-labelledby="cat-heading">
            <div className="mb-6 flex flex-wrap items-baseline justify-between gap-3">
              <h2 id="cat-heading" className="text-lg font-bold">
                Where the time went
              </h2>
              <ButtonLink href="/invoices" variant="quiet" size="sm">
                Go to invoices
              </ButtonLink>
            </div>
            <table className="w-full text-left">
              <thead className="sr-only">
                <tr>
                  <th>Category</th>
                  <th>Share of hours</th>
                  <th>Hours</th>
                  <th>Billable amount</th>
                </tr>
              </thead>
              <tbody>
                {summary.categories.map((c) => (
                  <tr key={c.categoryId} className="align-middle">
                    <td className="py-2.5 pr-4 w-40 sm:w-52">
                      <span className="inline-flex items-center gap-2 font-semibold">
                        <span
                          aria-hidden
                          className="size-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: c.color }}
                        />
                        <span className="truncate">{c.name}</span>
                      </span>
                    </td>
                    <td className="py-2.5 pr-4 hidden sm:table-cell">
                      <div
                        className="h-3 rounded-r-[4px]"
                        style={{ width: `${(c.minutes / maxCat) * 100}%`, backgroundColor: c.color }}
                      >
                        <span className="sr-only">{Math.round((c.minutes / summary.totalMinutes) * 100)}%</span>
                      </div>
                    </td>
                    <td className="py-2.5 pr-4 text-right num font-semibold w-24">{formatDuration(c.minutes)}</td>
                    <td className="py-2.5 text-right num text-ink-soft w-32">
                      {formatMoney(c.amountCents, settings.currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Panel>
        </div>
      )}
    </div>
  );
}
