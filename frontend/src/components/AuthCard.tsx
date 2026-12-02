import { Logo } from "./AppShell";
import { DaisyCloseUp } from "./LandingArt";

/** Login/register layout: daisy artwork on the left, the form on the right. */
export function AuthCard({ title, subtitle, children }: { title: string; subtitle: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="grid min-h-screen bg-sand-50 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <div className="relative hidden overflow-hidden lg:block">
        <DaisyCloseUp />
        <div className="absolute left-10 top-8">
          <Logo />
        </div>
        <p className="absolute bottom-10 left-10 max-w-xs font-display text-3xl leading-tight font-medium text-sage-950">
          Your skin, your routine, your notes.
        </p>
      </div>
      <div className="flex flex-col">
        <header className="flex h-20 items-center px-4 sm:px-8 lg:hidden">
          <Logo />
        </header>
        <main className="flex flex-1 items-start justify-center px-4 py-8 sm:items-center">
          <div className="w-full max-w-md rounded-3xl border border-sand-200 bg-white p-6 shadow-sm sm:p-8">
            <h1 className="font-display text-4xl font-medium tracking-tight">{title}</h1>
            <p className="mt-2 text-sand-600">{subtitle}</p>
            <div className="mt-6">{children}</div>
          </div>
        </main>
      </div>
    </div>
  );
}
