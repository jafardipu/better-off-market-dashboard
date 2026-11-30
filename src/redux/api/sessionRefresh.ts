import { envConfig } from "@/config";
import {
  ACCESS_TOKEN_COOKIE,
  SESSION_EXPIRED_COOKIE,
} from "@/lib/authToken";
import Cookies from "js-cookie";
import { logout, setUser } from "../features/authSlice";

export { isTokenExpired } from "@/lib/authToken";

// Access-token renewal, shared by the RTK Query baseQuery and the socket.
//
// The backend keeps the refresh token in an httpOnly `refreshToken` cookie on
// the API's host. JavaScript can't read it, so renewal happens here, in the
// browser, with `credentials: "include"`. middleware.ts also renews on page
// requests, but only when the dashboard shares the API's host and so receives
// that cookie; syncTokenFromCookie brings its result into Redux.

type TStoreApi = {
  dispatch: (action: any) => unknown;
  getState: () => unknown;
};

export const SESSION_EXPIRED_MESSAGE =
  "Your session has expired. Please log in again.";
const SESSION_EXPIRED_FLAG = "sessionExpired";

let pendingRefresh: Promise<string | null> | null = null;
let sessionEnded = false;

const getAuth = (getState: TStoreApi["getState"]) =>
  (getState() as any).auth as { token: string | null; user: unknown };

/** Resolves once any refresh already in progress has finished. */
export const waitForPendingRefresh = async () => {
  if (pendingRefresh) await pendingRefresh;
};

export const isSessionEnded = () => sessionEnded;

/**
 * Renews the access token. Only one refresh runs at a time: concurrent callers
 * share the same request and result.
 *
 * Resolves to the new token, or null if it couldn't be renewed. If the backend
 * rejects the refresh, the session is over: the user is logged out and sent to
 * the login page.
 */
export const refreshAccessToken = (store: TStoreApi): Promise<string | null> => {
  // Never refresh without a stored access token. There is no logout endpoint,
  // so the refreshToken cookie outlives logout and would sign the previous
  // user back in.
  if (sessionEnded || !getAuth(store.getState).token) {
    return Promise.resolve(null);
  }

  if (!pendingRefresh) {
    pendingRefresh = requestNewAccessToken(store).finally(() => {
      pendingRefresh = null;
    });
  }
  return pendingRefresh;
};

const requestNewAccessToken = async (store: TStoreApi) => {
  let response: Response;
  try {
    response = await fetch(`${envConfig.baseUrl}/auth/refresh-token`, {
      method: "POST",
      credentials: "include",
    });
  } catch {
    // Network failure: the server never answered, so the session may still be
    // valid. Keep the user logged in; the next 401 will try again.
    return null;
  }

  const body = response.ok ? await response.json().catch(() => null) : null;
  const accessToken: string | undefined = body?.data?.accessToken;

  // Any non-2xx (missing/expired cookie, deleted user, ...) ends the session.
  if (!accessToken) {
    endSession(store);
    return null;
  }

  // setUser updates Redux (persisted to localStorage) and the cookie that
  // middleware.ts checks for route protection.
  store.dispatch(
    setUser({ user: getAuth(store.getState).user, token: accessToken }),
  );
  return accessToken;
};

const endSession = (store: TStoreApi) => {
  if (sessionEnded) return;
  sessionEnded = true;

  // Same as the regular logout: clears token, user and the middleware cookie.
  // Clearing the token also makes SocketProvider disconnect the socket.
  store.dispatch(logout());

  try {
    // Don't let a slow redux-persist write bring the old token back after the
    // reload below.
    localStorage.removeItem("persist:auth");
    sessionStorage.setItem(SESSION_EXPIRED_FLAG, "1");
  } catch {
    // Storage unavailable (private mode): the logout above still applies.
  }

  // Full reload so no cached data from this session survives. The login page
  // returns to callbackUrl after signing in, and shows the message once.
  const callbackUrl = window.location.pathname + window.location.search;
  window.location.replace(
    `/login?callbackUrl=${encodeURIComponent(callbackUrl)}`,
  );
};

/**
 * True once, on the first load after a session ended, whether the browser
 * (sessionStorage flag) or middleware.ts (short-lived cookie) ended it.
 */
export const consumeSessionExpiredFlag = () => {
  let expired = false;
  try {
    if (sessionStorage.getItem(SESSION_EXPIRED_FLAG)) {
      sessionStorage.removeItem(SESSION_EXPIRED_FLAG);
      expired = true;
    }
  } catch {
    // Storage unavailable: fall back to the cookie below.
  }
  if (Cookies.get(SESSION_EXPIRED_COOKIE)) {
    Cookies.remove(SESSION_EXPIRED_COOKIE, { path: "/" });
    expired = true;
  }
  return expired;
};

/**
 * Brings Redux in line with the access-token cookie after middleware.ts
 * changed it: adopts a token it renewed, or logs out if it ended the session
 * (removed the cookie). Without this the browser would keep using the old
 * persisted token.
 */
export const syncTokenFromCookie = (store: TStoreApi) => {
  const { token, user } = getAuth(store.getState);
  if (!token) return;

  const cookieToken = Cookies.get(ACCESS_TOKEN_COOKIE);
  if (cookieToken === token) return;

  store.dispatch(
    cookieToken ? setUser({ user, token: cookieToken }) : logout(),
  );
};
