"use client";

import Link from "next/link";
import { Logo, SiteFooter } from "@/components/AppShell";
import { DaisyMark } from "@/components/Daisy";
import { SceneShade, SkyScene } from "@/components/Scene";
import { useAuth } from "@/context/AuthContext";

const features = [
  { title: "Skin profile", text: "Record your skin type, the concerns you notice and how strong they are." },
  { title: "Allergy warnings", text: "List the ingredients you react to. Every product that contains one is flagged." },
  { title: "Routines", text: "Build morning and night routines step by step, and reorder steps any time." },
  { title: "Product cabinet", text: "Keep track of what you use, since when, how often, and how you rate it." },
  { title: "Progress", text: "Score your skin from 1 to 5 over time and see the trend on a chart." },
  { title: "Appointments", text: "Request a free consultation slot. The clinic confirms it for you." },
];

const sampleSteps = [
  { n: 1, name: "Gentle Foam Cleanser" },
  { n: 2, name: "Niacinamide 10% Serum" },
  { n: 3, name: "Oil-Free Water Gel", warn: true },
  { n: 4, name: "Mineral Shield SPF 50" },
];

const solidPill =
  "inline-flex min-h-11 items-center rounded-full bg-white px-6 text-sm font-semibold text-sage-900 shadow-sm hover:bg-sand-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white";
const glassPill =
  "inline-flex min-h-11 items-center rounded-full bg-white/15 px-6 text-sm font-semibold text-white ring-1 ring-white/50 backdrop-blur-md hover:bg-white/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white";

export default function HomePage() {
  const { user, loading } = useAuth();
  const home = user?.role === "ADMIN" ? "/admin" : "/dashboard";

  return (
    <div className="flex min-h-screen flex-col bg-sand-50">
      <div className="sm:p-3">
        <section className="relative isolate overflow-hidden pb-36 sm:rounded-[2rem] lg:pb-44">
          <SkyScene />
          <SceneShade />
          <header className="relative">
            <div className="mx-auto flex h-20 max-w-6xl items-center justify-between gap-4 px-4 sm:h-24 sm:px-6">
              <Logo light />
              <nav aria-label="Account" className="flex items-center gap-2">
                {!loading && user ? (
                  <Link href={home} className={solidPill}>
                    Open my dashboard
                  </Link>
                ) : (
                  <>
                    <Link href="/login" className={`${glassPill} hidden px-5 sm:inline-flex`}>
                      Log in
                    </Link>
                    <Link href="/register" className={`${solidPill} px-5`}>
                      Create account
                    </Link>
                  </>
                )}
              </nav>
            </div>
          </header>

          <div className="relative mx-auto grid max-w-6xl gap-10 px-4 pt-10 sm:px-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:pt-16">
            <div className="max-w-xl">
              <p className="text-xs font-semibold tracking-[0.2em] text-white/85 uppercase">Track · Care · Improve · Glow</p>
              <h1 className="mt-4 font-display text-5xl leading-[1.02] font-medium tracking-tight text-balance text-white sm:text-7xl">
                Gentle care, kept in one place
              </h1>
              <p className="mt-5 max-w-md text-lg text-white/90">
                Track your skin type, allergies, products, routines and progress, and book a consultation. The app
                warns you when a product contains something you react to.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link href={user ? home : "/register"} className={solidPill}>
                  {user ? "Go to my dashboard" : "Get started, it's free"}
                </Link>
                {!user && (
                  <Link href="/login" className={glassPill}>
                    I already have an account
                  </Link>
                )}
              </div>
            </div>

            {/* Glass card with a sample routine: shows what the app does */}
            <div className="self-start rounded-3xl bg-sage-950/25 p-5 text-white ring-1 ring-white/40 backdrop-blur-md lg:mt-8">
              <div className="flex items-center justify-between gap-2">
                <p className="font-display text-lg font-medium">Morning routine</p>
                <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-semibold text-rose-800">1 warning</span>
              </div>
              <ol className="mt-4 space-y-2">
                {sampleSteps.map((s) => (
                  <li
                    key={s.n}
                    className={`flex items-center gap-3 rounded-2xl px-3 py-2 ${s.warn ? "bg-rose-500/30 ring-1 ring-rose-200/50" : "bg-white/10"}`}
                  >
                    <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-white text-xs font-bold text-sage-900">
                      {s.n}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-sm font-medium">{s.name}</span>
                    {s.warn && <span className="text-xs font-semibold">Fragrance</span>}
                  </li>
                ))}
              </ol>
              <p className="mt-3 text-xs text-white/80">Example data</p>
            </div>
          </div>
        </section>

        {/* White cards overlapping the bottom of the scene */}
        <section aria-labelledby="features" className="relative mx-auto -mt-28 max-w-6xl px-4 sm:px-6 lg:-mt-32">
          <h2 id="features" className="sr-only">
            What you can do
          </h2>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((f) => (
              <li key={f.title} className="rounded-3xl bg-white p-6 shadow-xl shadow-sage-950/10 ring-1 ring-sand-200/70">
                <span className="grid h-10 w-10 place-items-center rounded-full bg-sage-400">
                  <DaisyMark size={20} />
                </span>
                <h3 className="mt-4 font-display text-xl font-semibold">{f.title}</h3>
                <p className="mt-1 text-sand-700">{f.text}</p>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6">
        <div className="flex flex-col gap-5 rounded-3xl bg-sage-400 p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8">
          <p className="max-w-2xl text-sage-950">
            <strong className="font-display text-xl font-semibold">Not medical advice.</strong>{" "}
            This app stores what you tell it and gives general information. It never diagnoses a condition. See a
            dermatologist for anything persistent or severe.
          </p>
          {!user && (
            <Link href="/register" className={`${solidPill} shrink-0`}>
              Create a free account
            </Link>
          )}
        </div>
      </section>
      <SiteFooter />
    </div>
  );
}
