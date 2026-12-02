import { ChevronLeft, ChevronRight } from "lucide-react";
import { shiftMonth, type ISOMonth } from "@/lib/dates";
import { ButtonLink } from "./ui";

export function MonthNav({
  basePath,
  month,
  currentMonth,
}: {
  basePath: string;
  month: ISOMonth;
  currentMonth: ISOMonth;
}) {
  return (
    <nav aria-label="Change month" className="no-print flex items-center gap-1">
      <ButtonLink
        href={`${basePath}?month=${shiftMonth(month, -1)}`}
        variant="ghost"
        size="sm"
        aria-label="Previous month"
      >
        <ChevronLeft className="size-4" aria-hidden />
      </ButtonLink>
      {month !== currentMonth ? (
        <ButtonLink href={basePath} variant="quiet" size="sm">
          This month
        </ButtonLink>
      ) : null}
      <ButtonLink href={`${basePath}?month=${shiftMonth(month, 1)}`} variant="ghost" size="sm" aria-label="Next month">
        <ChevronRight className="size-4" aria-hidden />
      </ButtonLink>
    </nav>
  );
}

export function resolveMonth(param: string | string[] | undefined, fallback: ISOMonth): ISOMonth {
  return typeof param === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(param) ? param : fallback;
}
