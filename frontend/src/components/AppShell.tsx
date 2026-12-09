"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { CartProvider, useCart } from "@/context/CartContext";
import { GlowBackdrop, GlowwyMark, Logo } from "./Brand";
import {
  BottleIcon,
  CartIcon,
  ChatIcon,
  CloseIcon,
  HeartIcon,
  HomeIcon,
  JournalIcon,
  MenuIcon,
  SunMoonIcon,
  UserIcon,
} from "./Icons";
import { Loading } from "./ui";

/** Main tabs, as in the design's bottom bar. */
const tabs = [
  { href: "/dashboard", label: "Home", Icon: HomeIcon },
  { href: "/products", label: "Products", Icon: BottleIcon },
  { href: "/routine", label: "Routine", Icon: SunMoonIcon },
  { href: "/progress", label: "Journal", Icon: JournalIcon },
  { href: "/profile", label: "Profile", Icon: UserIcon },
];

const desktopLinks = [
  { href: "/dashboard", label: "Home" },
  { href: "/products", label: "Products" },
  { href: "/routine", label: "Routine" },
  { href: "/progress", label: "Journal" },
  { href: "/assistant", label: "Assistant" },
  { href: "/appointments", label: "Appointments" },
];

/** Everything else lives in the profile menu (desktop) and the full menu (mobile). */
const accountLinks = [
  { href: "/profile", label: "Skin profile" },
  { href: "/quiz", label: "Retake skin quiz" },
  { href: "/my-products", label: "My cabinet" },
  { href: "/routines", label: "Manage routines" },
  { href: "/wishlist", label: "Wishlist" },
  { href: "/cart", label: "Cart" },
  { href: "/orders", label: "My orders" },
];

const adminLinks = [
  { href: "/admin", label: "Overview" },
  { href: "/admin/products", label: "Products" },
  { href: "/admin/categories", label: "Categories" },
  { href: "/admin/users", label: "Users" },
  { href: "/admin/orders", label: "Orders" },
  { href: "/admin/journal", label: "Journal" },
  { href: "/admin/appointments", label: "Appointments" },
  { href: "/admin/audit-logs", label: "Audit log" },
];

function isActive(pathname: string, href: string) {
  if (href === "/admin") return pathname === "/admin";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export { Logo };

/**
 * Page frame for logged-in pages: header, navigation, and an auth guard.
 * The guard redirects visitors to /login, and non-admins away from admin pages.
 * (The API enforces the same rules; this only keeps the UI tidy.)
 */
export function AppShell({ children, admin = false }: { children: React.ReactNode; admin?: boolean }) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (loading) return;
    if (!user) router.replace(`/login?next=${encodeURIComponent(pathname)}`);
    else if (admin && user.role !== "ADMIN") router.replace("/dashboard");
  }, [loading, user, admin, router, pathname]);

  if (loading || !user || (admin && user.role !== "ADMIN")) {
    return (
      <div className="min-h-screen">
        <GlowBackdrop />
        <Loading label="Checking your session…" />
      </div>
    );
  }

  return (
    <CartProvider enabled>
      <Frame admin={admin || pathname.startsWith("/admin")}>{children}</Frame>
    </CartProvider>
  );
}

function Frame({ children, admin }: { children: React.ReactNode; admin: boolean }) {
  const { user, logout } = useAuth();
  const { count } = useCart();
  const router = useRouter();
  const pathname = usePathname();
  // Menus remember which page they were opened on, so they close by themselves after navigating.
  const [menuOpenOn, setMenuOpenOn] = useState<string | null>(null);
  const menuOpen = menuOpenOn === pathname;
  const [profileOpenOn, setProfileOpenOn] = useState<string | null>(null);
  const profileOpen = profileOpenOn === pathname;
  const profileRef = useRef<HTMLDivElement>(null);

  // Close the profile menu on Escape or a click outside it.
  useEffect(() => {
    if (!profileOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setProfileOpenOn(null);
    };
    const onClick = (e: MouseEvent) => {
      if (!profileRef.current?.contains(e.target as Node)) setProfileOpenOn(null);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onClick);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onClick);
    };
  }, [profileOpen]);

  if (!user) return null;
  const isAdmin = user.role === "ADMIN";
  const mainLinks = admin ? adminLinks : desktopLinks;
  const mobileLinks = admin
    ? adminLinks
    : [...desktopLinks, ...accountLinks.filter((a) => !desktopLinks.some((d) => d.href === a.href))];

  async function handleLogout() {
    await logout();
    router.replace("/login");
  }

  const iconButton =
    "relative grid h-11 w-11 place-items-center rounded-full bg-white/70 text-cream-800 ring-1 ring-cream-200 backdrop-blur hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blush-600";

  return (
    <div className="relative isolate flex min-h-screen flex-col">
      <GlowBackdrop />
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:shadow"
      >
        Skip to content
      </a>

      <header className="sticky top-0 z-30 border-b border-white/60 bg-cream-50/75 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:h-20 sm:px-6">
          <Logo href={admin ? "/admin" : "/dashboard"} />

          <nav aria-label="Main" className="hidden lg:block">
            <ul className="flex items-center gap-0.5 rounded-full bg-white/70 p-1 ring-1 ring-cream-200">
              {mainLinks.map((l) => (
                <li key={l.href}>
                  <Link
                    href={l.href}
                    aria-current={isActive(pathname, l.href) ? "page" : undefined}
                    className="block whitespace-nowrap rounded-full px-3.5 py-2 text-sm font-medium text-cream-700 hover:bg-blush-50 hover:text-cream-900 focus-visible:outline-2 focus-visible:outline-blush-600 aria-[current=page]:bg-blush-700 aria-[current=page]:text-white"
                  >
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div className="flex items-center gap-2">
            {!admin && (
              <>
                <Link href="/wishlist" className={`${iconButton} hidden sm:grid`} aria-label="Wishlist">
                  <HeartIcon />
                </Link>
                <Link href="/cart" className={iconButton} aria-label={`Cart, ${count} ${count === 1 ? "item" : "items"}`}>
                  <CartIcon />
                  {count > 0 && (
                    <span
                      aria-hidden="true"
                      className="absolute -right-0.5 -top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-coral-600 px-1 text-[0.7rem] font-bold text-white"
                    >
                      {count > 99 ? "99+" : count}
                    </span>
                  )}
                </Link>
              </>
            )}

            {/* Profile menu (desktop) */}
            <div ref={profileRef} className="relative hidden lg:block">
              <button
                type="button"
                aria-expanded={profileOpen}
                aria-controls="profile-menu"
                onClick={() => setProfileOpenOn(profileOpen ? null : pathname)}
                className="grid h-11 w-11 place-items-center rounded-full bg-blush-200 font-display text-lg text-blush-900 ring-2 ring-white hover:bg-blush-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blush-600"
              >
                <span aria-hidden="true">{user.full_name.trim().charAt(0).toUpperCase()}</span>
                <span className="sr-only">Account menu for {user.full_name}</span>
              </button>
              {profileOpen && (
                <div
                  id="profile-menu"
                  className="absolute right-0 top-full mt-2 w-64 rounded-3xl bg-white p-2 shadow-xl ring-1 shadow-blush-950/10 ring-cream-200"
                >
                  <div className="px-3 py-2">
                    <p className="truncate font-semibold">{user.full_name}</p>
                    <p className="truncate text-sm text-cream-600">{user.email}</p>
                  </div>
                  <ul className="border-t border-cream-100 pt-1">
                    {(admin ? [] : accountLinks).map((l) => (
                      <li key={l.href}>
                        <Link href={l.href} className="block rounded-2xl px-3 py-2 text-sm text-cream-800 hover:bg-blush-50">
                          {l.label}
                        </Link>
                      </li>
                    ))}
                    {isAdmin && (
                      <li>
                        <Link
                          href={admin ? "/products" : "/admin"}
                          className="block rounded-2xl px-3 py-2 text-sm font-semibold text-blush-800 hover:bg-blush-50"
                        >
                          {admin ? "View the shop" : "Admin panel"}
                        </Link>
                      </li>
                    )}
                    <li>
                      <button
                        type="button"
                        onClick={handleLogout}
                        className="block w-full rounded-2xl px-3 py-2 text-left text-sm font-semibold text-cream-800 hover:bg-blush-50"
                      >
                        Log out
                      </button>
                    </li>
                  </ul>
                </div>
              )}
            </div>

            <button
              type="button"
              className={`${iconButton} lg:hidden`}
              aria-expanded={menuOpen}
              aria-controls="mobile-nav"
              onClick={() => setMenuOpenOn(menuOpen ? null : pathname)}
            >
              <span className="sr-only">{menuOpen ? "Close menu" : "Open menu"}</span>
              {menuOpen ? <CloseIcon /> : <MenuIcon />}
            </button>
          </div>
        </div>

        {menuOpen && (
          <nav id="mobile-nav" aria-label="Full menu" className="mx-3 mb-3 rounded-3xl bg-white p-3 shadow-xl sm:mx-6 lg:hidden">
            <ul className="grid grid-cols-2 gap-1">
              {mobileLinks.map((l) => (
                <li key={l.href}>
                  <Link
                    href={l.href}
                    aria-current={isActive(pathname, l.href) ? "page" : undefined}
                    className="block rounded-2xl px-4 py-3 text-sm font-medium text-cream-700 aria-[current=page]:bg-blush-50 aria-[current=page]:text-blush-800"
                  >
                    {l.label}
                  </Link>
                </li>
              ))}
              {isAdmin && (
                <li>
                  <Link href={admin ? "/products" : "/admin"} className="block rounded-2xl px-4 py-3 text-sm font-semibold text-blush-800">
                    {admin ? "View the shop" : "Admin panel"}
                  </Link>
                </li>
              )}
            </ul>
            <div className="mt-2 flex items-center justify-between gap-3 border-t border-cream-200 px-1 pt-3">
              <span className="truncate text-sm text-cream-600">{user.email}</span>
              <button
                type="button"
                onClick={handleLogout}
                className="min-h-11 rounded-full border border-cream-300 bg-white px-5 text-sm font-semibold"
              >
                Log out
              </button>
            </div>
          </nav>
        )}
      </header>

      <main id="main" className={`relative mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8 ${admin ? "" : "pb-28 lg:pb-10"}`}>
        {children}
      </main>
      <SiteFooter className={admin ? "" : "pb-20 lg:pb-0"} />

      {!admin && (
        <>
          {/* Floating "Ask Glowwy" button: the assistant is one tap away on every page. */}
          {!pathname.startsWith("/assistant") && (
            <Link
              href="/assistant"
              className="fixed bottom-20 right-4 z-30 flex min-h-12 items-center gap-2 rounded-full bg-blush-700 px-4 text-sm font-semibold text-white shadow-lg shadow-blush-900/25 hover:bg-blush-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blush-700 lg:bottom-8 lg:right-8"
            >
              <ChatIcon />
              <span>Ask Glowwy</span>
            </Link>
          )}

          {/* Bottom tab bar (phones and tablets), as in the design */}
          <nav aria-label="Tabs" className="fixed inset-x-0 bottom-0 z-30 border-t border-cream-200 bg-white/90 backdrop-blur-xl lg:hidden">
            <ul className="mx-auto grid max-w-lg grid-cols-5">
              {tabs.map(({ href, label, Icon }) => (
                <li key={href}>
                  <Link
                    href={href}
                    aria-current={isActive(pathname, href) ? "page" : undefined}
                    className="flex min-h-16 flex-col items-center justify-center gap-1 text-[0.7rem] font-semibold text-cream-500 aria-[current=page]:text-blush-700"
                  >
                    <Icon className="h-6 w-6" />
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </>
      )}
    </div>
  );
}

export function SiteFooter({ className = "" }: { className?: string }) {
  return (
    <footer className={`relative ${className}`}>
      <div className="mx-auto max-w-6xl px-4 pb-6 sm:px-6">
        <div className="flex items-start gap-3 rounded-3xl bg-white/70 px-5 py-4 text-sm text-cream-700 ring-1 ring-cream-200 backdrop-blur">
          <GlowwyMark size={22} className="shrink-0" />
          <p>
            Glowwy gives general skincare information only. It is not a diagnosis or treatment. For persistent or
            severe skin problems, see a dermatologist.
          </p>
        </div>
      </div>
    </footer>
  );
}
