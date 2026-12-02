"use client";

import Link from "next/link";
import { Logo, SiteFooter } from "@/components/AppShell";
import { ButtonLink } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";

const features = [
  {
    title: "Skin profile",
    text: "Record your skin type, the concerns you notice and how strong they are.",
  },
  {
    title: "Allergy warnings",
    text: "List the ingredients you react to. Every product that contains one is flagged.",
  },
  {
    title: "Routines",
    text: "Build morning and night routines step by step, and reorder steps any time.",
  },
  {
    title: "Product cabinet",
    text: "Keep track of what you use, since when, how often, and how you rate it.",
  },
  {
    title: "Progress",
    text: "Score your skin from 1 to 5 over time and see the trend on a chart.",
  },
  {
    title: "Appointments",
    text: "Request a free consultation slot. The clinic confirms it for you.",
  },
];

const sampleSteps = [
  { n: 1, name: "Gentle Foam Cleanser", cat: "Cleanser" },
  { n: 2, name: "Niacinamide 10% Serum", cat: "Serum" },
  { n: 3, name: "Oil-Free Water Gel", cat: "Moisturizer", warn: true },
  { n: 4, name: "Mineral Shield SPF 50", cat: "Sunscreen" },
];

export default function HomePage() {
  const { user, loading } = useAuth();
  const home = user?.role === "ADMIN" ? "/admin" : "/dashboard";

  return (
    <div className="flex min-h-screen flex-col bg-white">
      <header className="border-b border-stone-200">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <Logo />
          <nav aria-label="Account" className="flex items-center gap-2">
            {!loading && user ? (
              <ButtonLink href={home}>Open my dashboard</ButtonLink>
            ) : (
              <>
                <Link href="/login" className="rounded-lg px-3 py-2 text-sm font-semibold text-stone-700 hover:bg-stone-100">
                  Log in
                </Link>
                <ButtonLink href="/register">Create account</ButtonLink>
              </>
            )}
          </nav>
        </div>
      </header>

      <main className="flex-1">
        <section className="bg-emerald-700 text-white">
          <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 sm:px-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:items-center lg:py-20">
            <div>
              <h1 className="text-4xl font-extrabold leading-[1.05] tracking-tight text-balance sm:text-5xl">
                Keep your whole skin-care routine in one place
              </h1>
              <p className="mt-5 max-w-xl text-lg text-emerald-50">
                Track your skin type, allergies, products, routines and progress, and book a consultation.
                The app warns you when a product contains something you react to.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link
                  href={user ? home : "/register"}
                  className="inline-flex min-h-11 items-center rounded-lg bg-white px-5 font-semibold text-emerald-800 hover:bg-emerald-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  {user ? "Go to my dashboard" : "Get started, it's free"}
                </Link>
                {!user && (
                  <Link
                    href="/login"
                    className="inline-flex min-h-11 items-center rounded-lg border border-white/60 px-5 font-semibold hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                  >
                    I already have an account
                  </Link>
                )}
              </div>
            </div>

            {/* Sample routine card: shows what the app does */}
            <div className="rounded-2xl bg-white p-5 text-stone-900 shadow-2xl ring-1 ring-black/5 sm:p-6">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm text-stone-500">Morning routine</p>
                  <p className="text-xl font-bold">4 steps · Combination skin</p>
                </div>
                <span className="rounded-full bg-rose-100 px-3 py-1 text-xs font-semibold text-rose-800">
                  1 warning
                </span>
              </div>
              <ol className="mt-5 space-y-2">
                {sampleSteps.map((s) => (
                  <li
                    key={s.n}
                    className={`flex items-center gap-3 rounded-xl border px-3 py-3 ${
                      s.warn ? "border-rose-200 bg-rose-50" : "border-stone-200"
                    }`}
                  >
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-emerald-700 text-sm font-bold text-white">
                      {s.n}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">{s.name}</span>
                      <span className="block text-sm text-stone-500">{s.cat}</span>
                    </span>
                    {s.warn && <span className="text-sm font-semibold text-rose-800">Contains Fragrance</span>}
                  </li>
                ))}
              </ol>
              <p className="mt-4 text-xs text-stone-500">Example data</p>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
          <h2 className="text-3xl font-extrabold tracking-tight">What you can do</h2>
          <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((f) => (
              <li key={f.title} className="rounded-xl border border-stone-200 p-5">
                <h3 className="text-lg font-bold">{f.title}</h3>
                <p className="mt-1 text-stone-600">{f.text}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="bg-rose-50">
          <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-10 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <p className="max-w-2xl text-rose-950">
              <strong>Not medical advice.</strong> This app stores what you tell it and gives general information.
              It never diagnoses a condition. See a dermatologist for anything persistent or severe.
            </p>
            {!user && <ButtonLink href="/register">Create a free account</ButtonLink>}
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
