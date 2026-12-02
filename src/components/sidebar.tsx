"use client";

import { BookOpenText, ChartColumnBig, FileText, LogOut, Settings, Sun, Tags } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { logout } from "@/app/actions/auth";
import { cx } from "./ui";

const NAV = [
  { href: "/", label: "Today", icon: Sun, match: (p: string) => p === "/" },
  { href: "/diary", label: "Diary", icon: BookOpenText, match: (p: string) => p.startsWith("/diary") },
  { href: "/overview", label: "Overview", icon: ChartColumnBig, match: (p: string) => p.startsWith("/overview") },
  { href: "/invoices", label: "Invoices", icon: FileText, match: (p: string) => p.startsWith("/invoices") },
  { href: "/categories", label: "Categories", icon: Tags, match: (p: string) => p.startsWith("/categories") },
  { href: "/settings", label: "Settings", icon: Settings, match: (p: string) => p.startsWith("/settings") },
];

export function Sidebar({ timerRunning }: { timerRunning: boolean }) {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Main"
      className="no-print fixed inset-x-0 bottom-0 z-30 border-t border-white/10 bg-ink text-paper lg:inset-y-0 lg:left-0 lg:right-auto lg:w-60 lg:border-t-0 lg:border-r"
    >
      <div className="hidden lg:flex items-center gap-3 px-6 pt-7 pb-8">
        <span aria-hidden className="relative block h-9 w-7 rounded-[5px] bg-[#2b3a55]">
          <span className="absolute left-2 top-2.5 h-1.5 w-4 rounded-full bg-highlight" />
          <span className="absolute left-2 top-5 h-1 w-3 rounded-full bg-paper/70" />
        </span>
        <span className="font-display text-lg font-bold leading-tight">
          Digital
          <br />
          Diary
        </span>
      </div>

      <ul className="flex justify-around lg:flex-col lg:gap-1 lg:px-3">
        {NAV.map(({ href, label, icon: Icon, match }) => {
          const active = match(pathname);
          return (
            <li key={href} className="min-w-0 flex-1 lg:flex-none">
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cx(
                  "group flex flex-col items-center gap-1 px-3 py-2.5 text-[0.6875rem] font-semibold lg:flex-row lg:gap-3 lg:rounded-[var(--radius-control)] lg:px-3 lg:py-2.5 lg:text-[0.9375rem]",
                  active
                    ? "text-highlight lg:bg-highlight lg:text-ink"
                    : "text-paper/70 hover:text-paper lg:hover:bg-white/8",
                )}
              >
                <Icon className="size-5 lg:size-[18px]" aria-hidden />
                <span>{label}</span>
                {href === "/" && timerRunning ? <span className="sr-only">(timer running)</span> : null}
                {href === "/" && timerRunning ? (
                  <span
                    aria-hidden
                    className={cx("live-dot size-2 rounded-full lg:ml-auto", active ? "bg-ink" : "bg-highlight")}
                  />
                ) : null}
              </Link>
            </li>
          );
        })}
      </ul>

      <form action={logout} className="hidden lg:block absolute bottom-6 left-3 right-3">
        <button
          type="submit"
          className="flex w-full items-center gap-3 rounded-[var(--radius-control)] px-3 py-2.5 text-[0.9375rem] font-semibold text-paper/60 hover:bg-white/8 hover:text-paper"
        >
          <LogOut className="size-[18px]" aria-hidden />
          Sign out
        </button>
      </form>
    </nav>
  );
}
