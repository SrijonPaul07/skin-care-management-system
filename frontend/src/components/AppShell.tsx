"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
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

export function Logo() {
  return (
    <Link
      href="/"
      className="flex items-center gap-2 rounded-lg font-extrabold tracking-tight text-stone-950 focus-visible:outline-2 focus-visible:outline-emerald-600"
    >
      <span
        aria-hidden="true"
        className="grid h-9 w-9 place-items-center rounded-lg bg-emerald-700 text-sm text-white"
      >
        SC
      </span>
      <span className="text-lg">SkinCare MS</span>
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
      <div className="min-h-screen bg-stone-50">
        <Loading label="Checking your session…" />
      </div>
    );
  }

  const links = user.role === "ADMIN" && (admin || pathname.startsWith("/admin")) ? adminLinks : userLinks;

  async function handleLogout() {
    await logout();
    router.replace("/login");
  }

  return (
    <div className="flex min-h-screen flex-col bg-stone-50">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:shadow"
      >
        Skip to content
      </a>
      <header className="sticky top-0 z-30 border-b border-stone-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <Logo />
          <div className="hidden items-center gap-3 lg:flex">
            {user.role === "ADMIN" && (
              <Link
                href={pathname.startsWith("/admin") ? "/products" : "/admin"}
                className="rounded-lg px-3 py-2 text-sm font-semibold text-emerald-800 hover:bg-emerald-50"
              >
                {pathname.startsWith("/admin") ? "View catalog" : "Admin panel"}
              </Link>
            )}
            <span className="max-w-48 truncate text-sm text-stone-600" title={user.email}>
              {user.full_name}
            </span>
            <button
              type="button"
              onClick={handleLogout}
              className="min-h-11 rounded-lg border border-stone-300 px-4 text-sm font-semibold hover:bg-stone-50 focus-visible:outline-2 focus-visible:outline-emerald-600"
            >
              Log out
            </button>
          </div>
          <button
            type="button"
            className="grid h-11 w-11 place-items-center rounded-lg border border-stone-300 lg:hidden"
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
        <nav aria-label="Main" className="mx-auto hidden max-w-6xl px-4 sm:px-6 lg:block">
          <ul className="-mb-px flex gap-1 overflow-x-auto">
            {links.map((l) => (
              <li key={l.href}>
                <Link
                  href={l.href}
                  aria-current={isActive(pathname, l.href) ? "page" : undefined}
                  className="block whitespace-nowrap border-b-2 border-transparent px-3 py-3 text-sm font-medium text-stone-600 hover:text-stone-950 aria-[current=page]:border-emerald-700 aria-[current=page]:text-emerald-800"
                >
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        {menuOpen && (
          <nav id="mobile-nav" aria-label="Main" className="border-t border-stone-200 bg-white px-4 pb-4 lg:hidden">
            <ul className="py-2">
              {links.map((l) => (
                <li key={l.href}>
                  <Link
                    href={l.href}
                    aria-current={isActive(pathname, l.href) ? "page" : undefined}
                    className="block rounded-lg px-3 py-3 font-medium text-stone-700 aria-[current=page]:bg-emerald-50 aria-[current=page]:text-emerald-800"
                  >
                    {l.label}
                  </Link>
                </li>
              ))}
              {user.role === "ADMIN" && (
                <li>
                  <Link
                    href={pathname.startsWith("/admin") ? "/products" : "/admin"}
                    className="block rounded-lg px-3 py-3 font-semibold text-emerald-800"
                  >
                    {pathname.startsWith("/admin") ? "View catalog" : "Admin panel"}
                  </Link>
                </li>
              )}
            </ul>
            <div className="flex items-center justify-between gap-3 border-t border-stone-200 pt-3">
              <span className="truncate text-sm text-stone-600">{user.email}</span>
              <button
                type="button"
                onClick={handleLogout}
                className="min-h-11 rounded-lg border border-stone-300 px-4 text-sm font-semibold"
              >
                Log out
              </button>
            </div>
          </nav>
        )}
      </header>
      <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t border-stone-200 bg-white">
      <div className="mx-auto max-w-6xl px-4 py-5 text-sm text-stone-500 sm:px-6">
        SkinCare MS records what you report and gives general information only. It does not diagnose or
        treat any condition. For persistent or severe skin problems, see a dermatologist.
      </div>
    </footer>
  );
}
