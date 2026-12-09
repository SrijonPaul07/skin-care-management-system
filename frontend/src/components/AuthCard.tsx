import Link from "next/link";
import { GlowBackdrop, Logo } from "./Brand";
import { HeroArt } from "./HeroArt";

/**
 * Login / sign-up layout from the design: the Glowwy backdrop, the logo, and a
 * white card with "Log in" / "Sign up" tabs. On wide screens the product art
 * sits on the left.
 */
export function AuthCard({
  title,
  subtitle,
  tab,
  children,
}: {
  title: string;
  subtitle?: React.ReactNode;
  /** Which tab is active; leave out on pages that are neither (e.g. forgot password). */
  tab?: "login" | "register";
  children: React.ReactNode;
}) {
  const tabClass =
    "flex min-h-11 flex-1 items-center justify-center rounded-full text-sm font-semibold text-cream-600 hover:text-cream-900 focus-visible:outline-2 focus-visible:outline-blush-600 aria-[current=page]:bg-white aria-[current=page]:text-blush-800 aria-[current=page]:shadow-sm";
  return (
    <div className="relative isolate flex min-h-screen flex-col">
      <GlowBackdrop />
      <header className="mx-auto flex h-20 w-full max-w-6xl items-center px-4 sm:h-24 sm:px-6">
        <Logo />
      </header>
      <main className="mx-auto grid w-full max-w-6xl flex-1 items-center gap-10 px-4 pb-12 sm:px-6 lg:grid-cols-[minmax(0,1fr)_28rem]">
        <div className="hidden lg:block">
          <p className="eyebrow">Your personal skincare assistant</p>
          <p className="mt-3 max-w-md font-display text-6xl leading-[1.02] tracking-tight text-cream-900">
            Skincare, made personal.
          </p>
          <HeroArt className="mt-8 w-full max-w-md" />
        </div>
        <div className="w-full rounded-[2rem] bg-white/90 p-6 shadow-2xl shadow-blush-900/10 ring-1 ring-white backdrop-blur-xl sm:p-8">
          {tab && (
            <nav aria-label="Account" className="mb-6 flex rounded-full bg-blush-50 p-1">
              <Link href="/login" aria-current={tab === "login" ? "page" : undefined} className={tabClass}>
                Log in
              </Link>
              <Link href="/register" aria-current={tab === "register" ? "page" : undefined} className={tabClass}>
                Sign up
              </Link>
            </nav>
          )}
          <h1 className="font-display text-4xl tracking-tight">{title}</h1>
          {subtitle && <p className="mt-2 text-cream-600">{subtitle}</p>}
          <div className="mt-6">{children}</div>
        </div>
      </main>
    </div>
  );
}
