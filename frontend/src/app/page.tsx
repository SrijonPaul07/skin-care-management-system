"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { SiteFooter } from "@/components/AppShell";
import { GlowBackdrop, GlowwyMark, Logo } from "@/components/Brand";
import { HeroArt } from "@/components/HeroArt";
import { useAuth } from "@/context/AuthContext";

const slides = [
  {
    title: "Skincare, made personal",
    text: "Take a 1-minute skin quiz and get a profile, a routine and product matches that fit your skin and your budget.",
  },
  {
    title: "A routine you'll keep",
    text: "Tick off your morning and night steps, keep a streak, and note how your skin feels in your journal.",
  },
  {
    title: "Ask Glowwy anything",
    text: "The Glowwy Assistant answers your skincare questions using your own profile, allergies and routine.",
  },
];

const features = [
  { title: "Skin quiz", text: "Five quick steps: skin type, concerns, sensitivity, goal and budget." },
  { title: "Product finder", text: "Filter by price, skin type and concern. Sort by what matches you best." },
  { title: "Allergy warnings", text: "List the ingredients you react to. Every product that contains one is flagged." },
  { title: "Routine tracker", text: "Morning and night checklists with progress and a daily streak." },
  { title: "Skin journal", text: "Mood, observations, notes and progress photos, plus a trend chart." },
  { title: "Glowwy Assistant", text: "Personal guidance in a chat. General education only, never a diagnosis." },
  { title: "Wishlist & cart", text: "Save favourites, add a whole routine to your cart, pay cash on delivery." },
  { title: "Product cabinet", text: "Keep track of what you use, since when, how often and how you rate it." },
  { title: "Appointments", text: "Request a consultation slot. The clinic confirms it for you." },
];

const SPLASH_KEY = "glowwy-splash-seen";
const noSubscribe = () => () => {};

/** The splash screen from the design, shown once per browser session. */
function Splash() {
  // Server render: show it (so first paint is the splash). Browser: only if not seen this session.
  const seen = useSyncExternalStore(
    noSubscribe,
    () => sessionStorage.getItem(SPLASH_KEY) === "1",
    () => false,
  );
  const [done, setDone] = useState(false);
  if (seen || done) return null;
  return (
    <div
      aria-hidden="true"
      className="animate-splash-out fixed inset-0 z-50 grid place-items-center bg-cream-50"
      onAnimationEnd={(e) => {
        if (e.animationName === "splash-out") {
          sessionStorage.setItem(SPLASH_KEY, "1");
          setDone(true);
        }
      }}
    >
      <GlowBackdrop className="absolute inset-0" />
      <div className="animate-splash-in relative flex flex-col items-center text-center">
        <GlowwyMark size={96} />
        <p className="mt-4 font-display text-6xl tracking-tight text-cream-900">Glowwy</p>
        <p className="mt-2 text-cream-600">Your personal skincare assistant</p>
      </div>
    </div>
  );
}

export default function HomePage() {
  const { user, loading } = useAuth();
  const home = user?.role === "ADMIN" ? "/admin" : "/dashboard";
  const [slide, setSlide] = useState(0);
  const current = slides[slide];

  const primary =
    "inline-flex min-h-12 items-center justify-center rounded-full bg-blush-700 px-7 text-sm font-semibold text-white shadow-lg shadow-blush-900/20 hover:bg-blush-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blush-700";
  const outline =
    "inline-flex min-h-12 items-center justify-center rounded-full border-2 border-coral-500 bg-white/70 px-7 text-sm font-semibold text-coral-700 hover:bg-coral-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-coral-600";

  return (
    <div className="relative isolate flex min-h-screen flex-col">
      <Splash />
      <GlowBackdrop />
      <header className="mx-auto flex h-20 w-full max-w-6xl items-center justify-between gap-4 px-4 sm:h-24 sm:px-6">
        <Logo />
        <nav aria-label="Account" className="flex items-center gap-2">
          {!loading && user ? (
            <Link href={home} className={primary}>
              Open Glowwy
            </Link>
          ) : (
            <Link href="/login" className="rounded-full px-4 py-2.5 text-sm font-semibold text-cream-800 hover:bg-white/70">
              Log in
            </Link>
          )}
        </nav>
      </header>

      <main className="flex-1">
        <section aria-labelledby="welcome" className="mx-auto grid max-w-6xl items-center gap-8 px-4 pb-12 pt-4 sm:px-6 lg:grid-cols-2 lg:pt-10">
          <HeroArt className="mx-auto w-full max-w-md lg:order-2 lg:max-w-none" />
          <div className="text-center lg:text-left">
            <p className="eyebrow">Your personal skincare assistant</p>
            <div aria-live="polite">
              <h1 id="welcome" className="mt-3 font-display text-5xl leading-[1.04] tracking-tight text-balance text-cream-900 sm:text-6xl">
                {current.title}
              </h1>
              <p className="mx-auto mt-4 max-w-md text-lg text-cream-700 lg:mx-0">{current.text}</p>
            </div>

            <div className="mt-6 flex justify-center gap-2 lg:justify-start" role="group" aria-label="Welcome slides">
              {slides.map((s, i) => (
                <button
                  key={s.title}
                  type="button"
                  onClick={() => setSlide(i)}
                  aria-label={`Slide ${i + 1} of ${slides.length}: ${s.title}`}
                  aria-current={i === slide ? "true" : undefined}
                  className="grid h-11 w-8 place-items-center focus-visible:outline-2 focus-visible:outline-blush-600"
                >
                  <span className={`block h-2.5 rounded-full transition-all ${i === slide ? "w-7 bg-blush-500" : "w-2.5 bg-blush-200"}`} />
                </button>
              ))}
            </div>

            <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center lg:justify-start">
              {user ? (
                <Link href={home} className={primary}>
                  Go to my dashboard
                </Link>
              ) : (
                <>
                  <Link href="/register" className={primary}>
                    Get Started
                  </Link>
                  <Link href="/login" className={outline}>
                    Log In
                  </Link>
                </>
              )}
            </div>
          </div>
        </section>

        <section aria-labelledby="features" className="mx-auto max-w-6xl px-4 pb-12 sm:px-6">
          <p className="eyebrow text-center">Everything in one place</p>
          <h2 id="features" className="mt-2 text-center font-display text-4xl tracking-tight">
            What Glowwy does for you
          </h2>
          <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((f) => (
              <li key={f.title} className="rounded-3xl bg-white/85 p-6 shadow-sm ring-1 ring-white backdrop-blur">
                <GlowwyMark size={30} />
                <h3 className="mt-3 font-display text-2xl">{f.title}</h3>
                <p className="mt-1 text-cream-700">{f.text}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="mx-auto w-full max-w-6xl px-4 pb-12 sm:px-6">
          <div className="flex flex-col gap-5 rounded-3xl bg-blush-100/80 p-6 ring-1 ring-white sm:flex-row sm:items-center sm:justify-between sm:p-8">
            <p className="max-w-2xl text-cream-800">
              <strong className="font-display text-xl font-normal">General skincare information only.</strong> Glowwy
              stores what you tell it and gives general guidance. It never diagnoses a condition. See a dermatologist
              for anything persistent or severe.
            </p>
            {!user && (
              <Link href="/register" className={`${primary} shrink-0`}>
                Create a free account
              </Link>
            )}
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
