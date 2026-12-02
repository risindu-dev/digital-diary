import type { Metadata } from "next";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { next } = await searchParams;
  const nextPath = typeof next === "string" ? next : "/";

  return (
    <main className="min-h-screen grid lg:grid-cols-[1.1fr_1fr]">
      <section className="relative hidden lg:flex flex-col justify-between overflow-hidden bg-ink p-14 text-paper">
        <span className="font-display text-lg font-bold">Digital Diary</span>
        <div>
          <p className="font-display text-[3.25rem] font-bold leading-[1.02] tracking-tight max-w-[14ch]">
            Every hour you work, written down once.
          </p>
          <p className="mt-6 max-w-[42ch] text-paper/70 text-lg">
            Log the day as it happens. At month end the invoice is already written: review it, approve it, send it.
          </p>
        </div>
        {/* A week of work, drawn as the diary draws it */}
        <div aria-hidden className="flex items-end gap-3">
          {[6.5, 8, 7.25, 9, 5.5, 0, 0].map((h, i) => (
            <div key={i} className="flex flex-1 flex-col items-center gap-2">
              <div className="flex h-36 w-full max-w-10 flex-col justify-end">
                <div
                  className={i === 3 ? "rounded-t bg-highlight" : "rounded-t bg-paper/20"}
                  style={{ height: `${(h / 9) * 100}%` }}
                />
              </div>
              <span className="text-xs text-paper/50">{["M", "T", "W", "T", "F", "S", "S"][i]}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="flex items-center justify-center px-6 py-16">
        <div className="w-full max-w-sm">
          <h1 className="font-display text-3xl font-bold">Sign in</h1>
          <p className="mt-2 text-ink-soft">This diary is private. Enter your password to open it.</p>
          <LoginForm next={nextPath} />
        </div>
      </section>
    </main>
  );
}
