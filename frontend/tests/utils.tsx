import { render } from "@testing-library/react";
import { vi } from "vitest";
import { AuthProvider } from "@/context/AuthContext";
import { ToastProvider } from "@/context/ToastContext";

type Handler = unknown | ((url: URL, init?: RequestInit) => { status?: number; body: unknown });

/**
 * Replace fetch with fake API answers.
 * Keys are "METHOD /path" (e.g. "GET /auth/me"); the longest matching key wins.
 * Plain values become { success: true, data: value } with status 200.
 */
export function mockApi(routes: Record<string, Handler>) {
  const fetchMock = vi.fn(async (input: string, init?: RequestInit) => {
    const url = new URL(input, "http://localhost");
    const method = (init?.method ?? "GET").toUpperCase();
    const path = url.pathname.replace(/^\/api/, "");
    const key = Object.keys(routes)
      .filter((k) => {
        const [m, p] = k.split(" ");
        return m === method && (path === p || path.startsWith(p + "/"));
      })
      .sort((a, b) => b.length - a.length)[0];
    if (!key) return new Response(JSON.stringify({ success: false, message: `No mock for ${method} ${path}` }), { status: 404 });
    const handler = routes[key];
    const result =
      typeof handler === "function"
        ? (handler as (u: URL, i?: RequestInit) => { status?: number; body: unknown })(url, init)
        : { status: 200, body: { success: true, message: "ok", data: handler } };
    return new Response(JSON.stringify(result.body), { status: result.status ?? 200 });
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

export function renderWithProviders(ui: React.ReactElement) {
  return render(
    <AuthProvider>
      <ToastProvider>{ui}</ToastProvider>
    </AuthProvider>,
  );
}

export const notLoggedIn = { status: 401, body: { success: false, message: "Please log in to continue" } };

export const demoUser = {
  id: 2,
  full_name: "Ayesha Rahman",
  email: "ayesha@example.com",
  role: "USER",
  phone: null,
  date_of_birth: null,
  gender: null,
  is_active: true,
  created_at: "2026-11-01T00:00:00Z",
};
