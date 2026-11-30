// Auth cookie names and token helpers shared by middleware.ts (Edge runtime)
// and the browser. Keep this file free of browser-only and Redux imports.
import { jwtDecode } from "jwt-decode";

/** Access token copy that middleware.ts reads. Written by authSlice and middleware. */
export const ACCESS_TOKEN_COOKIE = "betteroffmarket-dashboard-access-token";

/** httpOnly cookie the API sets at login. JavaScript can't read it. */
export const REFRESH_TOKEN_COOKIE = "refreshToken";

/** Set by middleware when it ends a session, so the login page can say why. */
export const SESSION_EXPIRED_COOKIE = "betteroffmarket-dashboard-session-expired";

/** Same lifetime authSlice gives the access-token cookie. */
export const ACCESS_TOKEN_COOKIE_DAYS = 30;

/** Reads the token's exp claim without verifying it. */
export const isTokenExpired = (token: string, leewaySeconds = 0) => {
  try {
    const { exp } = jwtDecode(token);
    return !exp || exp * 1000 <= Date.now() + leewaySeconds * 1000;
  } catch {
    return true;
  }
};
