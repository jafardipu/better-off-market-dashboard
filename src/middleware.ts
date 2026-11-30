// middleware.ts
import { NextRequest, NextResponse } from "next/server";
import { authRoutes } from "./lib/authRoutes";
import {
  ACCESS_TOKEN_COOKIE,
  ACCESS_TOKEN_COOKIE_DAYS,
  isTokenExpired,
  REFRESH_TOKEN_COOKIE,
  SESSION_EXPIRED_COOKIE,
} from "./lib/authToken";

const API_BASE_URL = process.env.NEXT_PUBLIC_BASE_URL;
// Renew a token that is about to expire instead of starting the page with it.
const EXPIRY_LEEWAY_SECONDS = 30;
const REFRESH_TIMEOUT_MS = 8000;

const API_HOSTNAME = (() => {
  try {
    return API_BASE_URL ? new URL(API_BASE_URL).hostname : null;
  } catch {
    return null;
  }
})();

type TRefreshResult =
  | { status: "renewed"; token: string }
  | { status: "rejected" } // the API said the session is over
  | { status: "unavailable" }; // no answer: not proof the session is over

/** POST /auth/refresh-token on the admin's behalf, forwarding their cookie. */
async function requestNewAccessToken(
  refreshToken: string,
): Promise<TRefreshResult> {
  if (!API_BASE_URL) return { status: "unavailable" };

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REFRESH_TIMEOUT_MS);
  try {
    const response = await fetch(`${API_BASE_URL}/auth/refresh-token`, {
      method: "POST",
      headers: {
        cookie: `${REFRESH_TOKEN_COOKIE}=${encodeURIComponent(refreshToken)}`,
      },
      cache: "no-store",
      signal: controller.signal,
    });
    // Any non-2xx (missing/expired cookie, deleted user, ...) ends the session.
    if (!response.ok) return { status: "rejected" };

    const body = await response.json().catch(() => null);
    const token = body?.data?.accessToken;
    return typeof token === "string" && token
      ? { status: "renewed", token }
      : { status: "rejected" };
  } catch {
    return { status: "unavailable" };
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * The API sets the refreshToken cookie for its own host. Cookies ignore the
 * port, so it reaches this middleware only when the dashboard is served from
 * the same host as the API (or the API scopes it to a shared parent domain).
 */
const canSeeRefreshCookie = (req: NextRequest) => {
  // The host the browser used. req.nextUrl reports the server's own hostname.
  const host =
    req.headers.get("x-forwarded-host")?.split(",")[0].trim() ||
    req.headers.get("host");
  if (!API_HOSTNAME || !host) return false;
  try {
    return new URL(`http://${host}`).hostname === API_HOSTNAME;
  } catch {
    return false;
  }
};

// Full page loads only. Client-side navigations and link prefetches are fetch()
// calls (Sec-Fetch-Dest: empty) that can fire several at once, and Next.js
// hides its own RSC/prefetch headers from middleware. For those, the browser
// renews the token itself, one refresh at a time, on its first 401.
const isPageLoad = (req: NextRequest) => {
  const dest = req.headers.get("sec-fetch-dest");
  return !dest || dest === "document";
};

const redirectToLogin = (req: NextRequest) => {
  const loginUrl = new URL("/login", req.url);
  loginUrl.searchParams.set(
    "callbackUrl",
    req.nextUrl.pathname + req.nextUrl.search,
  );
  return NextResponse.redirect(loginUrl);
};

// Same cookie authSlice's setUser writes; the browser adopts it on load
// (syncTokenFromCookie) so Redux and the socket use the new token too.
const setAccessTokenCookie = (res: NextResponse, token: string) => {
  res.cookies.set(ACCESS_TOKEN_COOKIE, token, {
    path: "/",
    maxAge: ACCESS_TOKEN_COOKIE_DAYS * 24 * 60 * 60,
    sameSite: "lax",
  });
};

/**
 * Logs the admin out: removes the access-token cookie and sends them to login.
 * The browser clears the rest of the session (Redux user/token, persisted copy,
 * socket) on load, when it sees the cookie is gone.
 */
const endSession = (req: NextRequest, isAuthRoute: boolean) => {
  const res = isAuthRoute ? NextResponse.next() : redirectToLogin(req);
  res.cookies.set(ACCESS_TOKEN_COOKIE, "", { path: "/", maxAge: 0 });
  // One-time "session expired" message on the login page.
  res.cookies.set(SESSION_EXPIRED_COOKIE, "1", { path: "/", maxAge: 60 });
  return res;
};

export default async function middleware(req: NextRequest) {
  const isAuthRoute = authRoutes.includes(req.nextUrl.pathname);
  const accessToken = req.cookies.get(ACCESS_TOKEN_COOKIE)?.value;
  const refreshToken = req.cookies.get(REFRESH_TOKEN_COOKIE)?.value;

  // Signed-in admins skip the auth pages; everyone else may continue.
  const continueSignedIn = () =>
    isAuthRoute
      ? NextResponse.redirect(new URL("/", req.url))
      : NextResponse.next();

  // No access token: never signed in, or logged out. Don't revive the session
  // from the refresh cookie: there is no logout endpoint, so that cookie
  // outlives logout and would sign the previous admin back in.
  if (!accessToken) {
    return isAuthRoute ? NextResponse.next() : redirectToLogin(req);
  }

  if (!isTokenExpired(accessToken, EXPIRY_LEEWAY_SECONDS)) {
    return continueSignedIn();
  }

  // From here on the access token is expired or unreadable.
  if (!isPageLoad(req)) return NextResponse.next();

  if (refreshToken) {
    const result = await requestNewAccessToken(refreshToken);
    if (result.status === "renewed") {
      const res = continueSignedIn();
      setAccessTokenCookie(res, result.token);
      return res;
    }
    if (result.status === "rejected") return endSession(req, isAuthRoute);
    // API unreachable: let the page load; the browser retries the refresh on
    // its first 401 and logs out if that is rejected.
    return continueSignedIn();
  }

  // No refresh token. If this request would carry it, it really is gone.
  if (canSeeRefreshCookie(req)) return endSession(req, isAuthRoute);

  // The API is on another host, so its cookie never reaches here. The browser
  // can still send it: its first 401 refreshes the token (baseQuery), or logs
  // out if the refresh is rejected.
  return continueSignedIn();
}

export const config = {
  matcher: ["/((?!api|_next|.*\\..*).*)"],
};
