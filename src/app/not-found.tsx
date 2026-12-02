import { ButtonLink } from "@/components/ui";

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-6 text-center">
      <p className="font-display text-[6rem] font-extrabold leading-none">404</p>
      <h1 className="mt-2 font-display text-2xl font-bold">There&apos;s no page here</h1>
      <p className="mt-2 text-ink-soft">The link may be old, or the invoice may have been deleted.</p>
      <ButtonLink href="/" variant="ink" className="mt-6">
        Go to today
      </ButtonLink>
    </main>
  );
}
