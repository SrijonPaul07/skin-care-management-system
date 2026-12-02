import { Logo } from "./AppShell";
import { SceneShade, SkyScene } from "./Scene";

/** Login/register layout: the daisy-field scene behind a white form card. */
export function AuthCard({ title, subtitle, children }: { title: string; subtitle: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="relative isolate flex min-h-screen flex-col">
      <SkyScene className="fixed inset-0 -z-10" />
      <div className="fixed inset-0 -z-10">
        <SceneShade />
      </div>
      <header className="mx-auto flex h-20 w-full max-w-6xl items-center px-4 sm:h-24 sm:px-6">
        <Logo light />
      </header>
      <main className="mx-auto grid w-full max-w-6xl flex-1 items-center gap-10 px-4 pb-12 sm:px-6 lg:grid-cols-[minmax(0,1fr)_28rem]">
        <div className="hidden lg:block">
          <p className="text-xs font-semibold tracking-[0.2em] text-white/85 uppercase">Track · Care · Improve · Glow</p>
          <p className="mt-4 max-w-md font-display text-6xl leading-[1.02] font-medium tracking-tight text-white">
            Your skin, your routine, your notes.
          </p>
        </div>
        <div className="w-full rounded-3xl bg-white/95 p-6 shadow-2xl shadow-sage-950/30 ring-1 ring-white/60 backdrop-blur-xl sm:p-8">
          <h1 className="font-display text-4xl font-medium tracking-tight">{title}</h1>
          <p className="mt-2 text-sand-600">{subtitle}</p>
          <div className="mt-6">{children}</div>
        </div>
      </main>
    </div>
  );
}
