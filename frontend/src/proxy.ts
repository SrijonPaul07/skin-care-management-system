import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

// Optimistic check before a protected page loads: no login cookie -> go to /login.
// This is only for a smooth user experience. The real security check is done by
// the Express API on every request (it verifies the token and the user's role).
export function proxy(request: NextRequest) {
  if (!request.cookies.has("scms_token")) {
    const url = new URL("/login", request.url);
    url.searchParams.set("next", request.nextUrl.pathname);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/profile/:path*",
    "/products/:path*",
    "/my-products/:path*",
    "/routines/:path*",
    "/routine/:path*",
    "/quiz/:path*",
    "/assistant/:path*",
    "/wishlist/:path*",
    "/cart/:path*",
    "/orders/:path*",
    "/progress/:path*",
    "/appointments/:path*",
    "/admin/:path*",
  ],
};
