"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { DaisyMark } from "./Daisy";
import { SkyScene } from "./Scene";
import { Loading } from "./ui";

const userLinks = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/profile", label: "Skin profile" },
  { href: "/products", label: "Products" },
  { href: "/my-products", label: "My cabinet" },
  { href: "/routines", label: "Routines" },
  { href: "/progress", label: "Progress" },
  { href: "/appointments", label: "Appointments" },
];

const adminLinks = [
  { href: "/admin", label: "Overview" },
  { href: "/admin/users", label: "Users" },
  { href: "/admin/products", label: "Products" },
  { href: "/admin/categories", label: "Categories" },
  { href: "/admin/appointments", label: "Appointments" },
  { href: "/admin/audit-logs", label: "Audit log" },
];

function isActive(pathname: string, href: string) {
  if (href === "/admin") return pathname === "/admin";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function Logo({ light = false }: { light?: boolean }) {
  return (
    <Link
      href="/"
      className={`flex items-center gap-2.5 rounded-full focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-sage-600 ${
        light ? "text-white" : "text-sand-950"
      }`}
    >
      <span
        aria-hidden="true"
        className={`grid h-10 w-10 place-items-center rounded-full ${light ? "bg-white/20 ring-1 ring-white/60" : "bg-sage-400"}`}
      >
        <DaisyMark size={22} />
      </span>
      <span className="font-display text-2xl leading-none font-medium tracking-tight">
        skincare<span className="sr-only"> management system</span>
      </span>
    </Link>
  );
}

/**
 * Page frame for logged-in pages: header, navigation, and an auth guard.
 * The guard redirects visitors to /login, and non-admins away from admin pages.
 * (The API enforces the same rules; this only keeps the UI tidy.)
 */
export function AppShell({ children, admin = false }: { children: React.ReactNode; admin?: boolean }) {
  const { user, loading, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  // The mobile menu remembers which page it was opened on, so it closes by itself after navigating.
  const [menuOpenOn, setMenuOpenOn] = useState<string | null>(null);
  const menuOpen = menuOpenOn === pathname;

  useEffect(() => {
    if (loading) return;
    if (!user) router.replace(`/login?next=${encodeURIComponent(pathname)}`);
    else if (admin && user.role !== "ADMIN") router.replace("/dashboard");
  }, [loading, user, admin, router, pathname]);

  if (loading || !user || (admin && user.role !== "ADMIN")) {
    return (
      <div className="min-h-screen bg-sand-50">
        <Loading label="Checking your session…" />
      </div>
    );
  }

  const links = user.role === "ADMIN" && (admin || pathname.startsWith("/admin")) ? adminLinks : userLinks;

  async function handleLogout() {
    await logout();
    router.replace("/login");
  }

  const glass = "bg-white/15 ring-1 ring-white/35 backdrop-blur-md";
  const switchHref = pathname.startsWith("/admin") ? "/products" : "/admin";
  const switchLabel = pathname.startsWith("/admin") ? "View catalog" : "Admin panel";

  return (
    <div className="relative isolate flex min-h-screen flex-col">
      <SkyScene className="fixed inset-0 -z-10" />
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:shadow"
      >
        Skip to content
      </a>
      <header className="relative z-30">
        <div className="mx-auto flex h-20 max-w-7xl items-center justify-between gap-3 px-4 sm:h-24 sm:px-6">
          <Logo light />
          <nav aria-label="Main" className="hidden xl:block">
            <ul className={`flex items-center gap-0.5 rounded-full p-1 ${glass}`}>
              {links.map((l) => (
                <li key={l.href}>
                  <Link
                    href={l.href}
                    aria-current={isActive(pathname, l.href) ? "page" : undefined}
                    className="block whitespace-nowrap rounded-full px-3.5 py-2 text-sm font-medium text-white hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-white aria-[current=page]:bg-white aria-[current=page]:text-sage-900 aria-[current=page]:shadow-sm"
                  >
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <div className="hidden items-center gap-2 xl:flex">
            {user.role === "ADMIN" && (
              <Link
                href={switchHref}
                className={`rounded-full px-4 py-2.5 text-sm font-semibold text-white hover:bg-white/25 focus-visible:outline-2 focus-visible:outline-white ${glass}`}
              >
                {switchLabel}
              </Link>
            )}
            <span
              title={`${user.full_name} (${user.email})`}
              className={`grid h-11 w-11 place-items-center rounded-full font-display text-lg font-semibold text-white ${glass}`}
            >
              <span aria-hidden="true">{user.full_name.trim().charAt(0).toUpperCase()}</span>
              <span className="sr-only">Signed in as {user.full_name}</span>
            </span>
            <button
              type="button"
              onClick={handleLogout}
              className="min-h-11 rounded-full bg-white px-5 text-sm font-semibold text-sage-900 shadow-sm hover:bg-sand-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              Log out
            </button>
          </div>
          <button
            type="button"
            className={`grid h-11 w-11 place-items-center rounded-full text-white xl:hidden ${glass}`}
            aria-expanded={menuOpen}
            aria-controls="mobile-nav"
            onClick={() => setMenuOpenOn(menuOpen ? null : pathname)}
          >
            <span className="sr-only">{menuOpen ? "Close menu" : "Open menu"}</span>
            <span aria-hidden="true" className="text-xl">
              {menuOpen ? "✕" : "☰"}
            </span>
          </button>
        </div>
        {menuOpen && (
          <nav
            id="mobile-nav"
            aria-label="Main"
            className="mx-3 mb-4 rounded-3xl bg-white p-3 shadow-xl sm:mx-6 xl:hidden"
          >
            <ul>
              {links.map((l) => (
                <li key={l.href}>
                  <Link
                    href={l.href}
                    aria-current={isActive(pathname, l.href) ? "page" : undefined}
                    className="block rounded-2xl px-4 py-3 font-medium text-sand-700 aria-[current=page]:bg-sage-50 aria-[current=page]:text-sage-800"
                  >
                    {l.label}
                  </Link>
                </li>
              ))}
              {user.role === "ADMIN" && (
                <li>
                  <Link href={switchHref} className="block rounded-2xl px-4 py-3 font-semibold text-sage-800">
                    {switchLabel}
                  </Link>
                </li>
              )}
            </ul>
            <div className="mt-2 flex items-center justify-between gap-3 border-t border-sand-200 px-1 pt-3">
              <span className="truncate text-sm text-sand-600">{user.email}</span>
              <button
                type="button"
                onClick={handleLogout}
                className="min-h-11 rounded-full border border-sand-300 bg-white px-5 text-sm font-semibold"
              >
                Log out
              </button>
            </div>
          </nav>
        )}
      </header>
      <main id="main" className="relative mx-auto mb-8 w-full max-w-6xl flex-1 px-3 sm:px-6">
        <div className="rounded-[2rem] bg-sand-50/85 p-4 shadow-2xl ring-1 shadow-sage-950/25 ring-white/60 backdrop-blur-2xl sm:p-8">
          {children}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}

export function SiteFooter() {
  return (
    <footer className="relative">
      <div className="mx-auto max-w-6xl px-3 pb-6 sm:px-6">
        <div className="flex items-start gap-3 rounded-3xl bg-white/75 px-5 py-4 text-sm text-sage-950 ring-1 ring-white/60 backdrop-blur-md">
          <DaisyMark size={18} color="#7b9d55" />
          <p>
            SkinCare MS records what you report and gives general information only. It does not diagnose or treat any
            condition. For persistent or severe skin problems, see a dermatologist.
          </p>
        </div>
      </div>
    </footer>
  );
}
