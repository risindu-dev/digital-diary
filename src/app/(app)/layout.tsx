import { Sidebar } from "@/components/sidebar";
import { requireSession } from "@/lib/auth/session";
import { runningTimer } from "@/lib/data";

// Every page reads the session and live data; never prerender at build time.
export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  await requireSession();
  const timer = await runningTimer();

  return (
    <div className="min-h-screen">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-highlight focus:px-4 focus:py-2 focus:font-semibold"
      >
        Skip to content
      </a>
      <Sidebar timerRunning={Boolean(timer)} />
      <main id="main" className="lg:pl-60 pb-24 lg:pb-0">
        <div className="mx-auto max-w-[1180px] px-5 py-8 sm:px-8 lg:px-12 lg:py-12">{children}</div>
      </main>
    </div>
  );
}
