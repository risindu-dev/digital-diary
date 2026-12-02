import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DayView } from "@/components/day/day-view";
import { formatDateShort, isISODate } from "@/lib/dates";

export async function generateMetadata({ params }: PageProps<"/diary/[date]">): Promise<Metadata> {
  const { date } = await params;
  return { title: isISODate(date) ? formatDateShort(date) : "Diary" };
}

export default async function DayPage({ params }: PageProps<"/diary/[date]">) {
  const { date } = await params;
  if (!isISODate(date)) notFound();
  return <DayView date={date} />;
}
