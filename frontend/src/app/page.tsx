"use client";

import Link from "next/link";
import { Logo, SiteFooter } from "@/components/AppShell";
import { DaisyMark } from "@/components/Daisy";
import { BrandTile, CreamJar, DaisyMeadow } from "@/components/LandingArt";
import { ButtonLink } from "@/components/ui";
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

export default function HomePage() {
  const { user, loading } = useAuth();
  const home = user?.role === "ADMIN" ? "/admin" : "/dashboard";

  return (
    <div className="flex min-h-screen flex-col bg-sand-50">
      <header>
        <div className="mx-auto flex h-20 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <Logo />
          <nav aria-label="Account" className="flex items-center gap-2">
            {!loading && user ? (
              <ButtonLink href={home}>Open my dashboard</ButtonLink>
            ) : (
              <>
                <Link href="/login" className="rounded-full px-4 py-2 text-sm font-semibold text-sand-800 hover:bg-sand-100">
                  Log in
                </Link>
                <ButtonLink href="/register">Create account</ButtonLink>
              </>
            )}
          </nav>
        </div>
      </header>

      <main className="flex-1">
        <section className="mx-auto grid max-w-6xl gap-8 px-4 pb-14 pt-4 sm:px-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-center lg:pt-8">
          <div>
            <h1 className="font-display text-5xl leading-[1.02] font-medium tracking-tight text-balance text-sand-950 sm:text-6xl">
              Gentle care, kept in one place
            </h1>
            <p className="mt-5 max-w-lg text-lg text-sand-700">
              Track your skin type, allergies, products, routines and progress, and book a consultation. The app
              warns you when a product contains something you react to.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <ButtonLink href={user ? home : "/register"} className="px-6">
                {user ? "Go to my dashboard" : "Get started, it's free"}
              </ButtonLink>
              {!user && (
                <ButtonLink href="/login" variant="secondary" className="px-6">
                  I already have an account
                </ButtonLink>
              )}
            </div>
          </div>

          {/* Collage: meadow with a sample routine, a cream jar, and the brand tile */}
          <div className="grid h-[34rem] grid-cols-2 grid-rows-[minmax(0,1fr)_minmax(0,0.8fr)] gap-3 sm:h-[38rem] sm:gap-4">
            <div className="relative row-span-2 overflow-hidden rounded-3xl">
              <DaisyMeadow />
              <div className="absolute inset-x-3 bottom-3 rounded-2xl bg-white/90 p-4 shadow-lg backdrop-blur sm:inset-x-4 sm:bottom-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-display text-lg font-semibold">Morning routine</p>
                  <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-semibold text-rose-800">1 warning</span>
                </div>
                <ol className="mt-3 space-y-1.5">
                  {sampleSteps.map((s) => (
                    <li key={s.n} className={`flex items-center gap-2.5 rounded-xl px-2 py-1.5 ${s.warn ? "bg-rose-50" : ""}`}>
                      <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-sage-400 text-xs font-bold text-sage-950">
                        {s.n}
                      </span>
                      <span className="min-w-0 flex-1 truncate text-sm font-medium">{s.name}</span>
                      {s.warn && <span className="hidden text-xs font-semibold text-rose-800 sm:inline">Fragrance</span>}
                    </li>
                  ))}
                </ol>
                <p className="mt-2 text-xs text-sand-600">Example data</p>
              </div>
            </div>
            <div className="overflow-hidden rounded-3xl bg-linear-to-b from-sand-200 to-sand-300">
              <CreamJar />
            </div>
            <div className="overflow-hidden rounded-3xl">
              <BrandTile />
            </div>
          </div>
        </section>

        <section className="bg-white">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
            <h2 className="font-display text-4xl font-medium tracking-tight">What you can do</h2>
            <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {features.map((f) => (
                <li key={f.title} className="rounded-3xl bg-sand-50 p-6">
                  <span className="grid h-10 w-10 place-items-center rounded-full bg-sage-400">
                    <DaisyMark size={20} />
                  </span>
                  <h3 className="mt-4 font-display text-xl font-semibold">{f.title}</h3>
                  <p className="mt-1 text-sand-700">{f.text}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="bg-sage-400">
          <div className="mx-auto flex max-w-6xl flex-col gap-5 px-4 py-12 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <p className="max-w-2xl text-sage-950">
              <strong className="font-display text-xl font-semibold">Not medical advice.</strong>{" "}
              This app stores what you tell it and gives general information. It never diagnoses a condition. See a
              dermatologist for anything persistent or severe.
            </p>
            {!user && (
              <Link
                href="/register"
                className="inline-flex min-h-11 shrink-0 items-center rounded-full bg-white px-6 text-sm font-semibold text-sage-900 hover:bg-sand-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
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
