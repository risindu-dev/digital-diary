import type { Metadata } from "next";
import { DayView } from "@/components/day/day-view";
import { getSettings } from "@/lib/data";
import { todayInZone } from "@/lib/dates";

export const metadata: Metadata = { title: "Today" };

export default async function TodayPage() {
  const { timeZone } = await getSettings();
  return <DayView date={todayInZone(timeZone)} />;
}
