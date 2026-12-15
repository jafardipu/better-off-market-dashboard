# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Admin dashboard for BetterOffMarket, an off-market real-estate platform. Admins review property listings, monitor offers and user-to-user conversations, chat with users directly, manage users, FAQs and legal content. It is a frontend only: all data comes from a separate REST + socket.io backend.

`README.md` is unmodified create-next-app boilerplate. Its port (3000) is wrong, and the `"yumquick"` package name is left over from a template.

## Commands

The project uses pnpm (`pnpm-lock.yaml`, `node_modules/.pnpm`). `package-lock.json` is stale, so don't use npm to install.

```bash
pnpm install
pnpm dev           # next dev on http://localhost:3005
pnpm build
pnpm start         # serves the production build on port 3005
pnpm lint          # next lint; currently passes with warnings only
npx tsc --noEmit   # typecheck (no script for it); currently passes clean
```

There is no test framework or test suite.

ESLint deliberately turns off `no-explicit-any`, `no-unused-vars`, `ban-ts-comment` and `ban-types` (`.eslintrc.json`), and `any` is used freely, especially for API response data.

## Environment

Env vars are read only through `envConfig` in `src/config/index.ts`:

- `NEXT_PUBLIC_BASE_URL`: REST API base URL
- `NEXT_PUBLIC_SOCKET_URL`: socket.io server
- `NEXT_PUBLIC_GOOGLE_MAP_KEY`: listing location map
- `NEXT_PUBLIC_FIREBASE_VAPID_KEY`: FCM web push

`NEXT_PUBLIC_*` values are inlined at build time. A missing one is only fixed by setting it and rebuilding, not by a refresh. Without `NEXT_PUBLIC_SOCKET_URL` no socket is created, and `/user-messages` can't send ("chat server address isn't set up"). Production: dashboard `https://admin.betteroffmarket.com`, API `https://api.betteroffmarket.com/api/v1`, socket `https://socket.betteroffmarket.com` (the backend serves socket.io on its own port, so it can't be derived from the API URL).

Remote images used with `next/image` must have their host listed in `images.domains` in `next.config.mjs`. Uploaded files are served from DigitalOcean Spaces.

## Architecture

Next.js 14 App Router. Almost every page is a client component.

### Routing and auth

- `src/app/(auth)/` contains login, forgot-password, verify-otp and reset-password. `src/app/(adminDashboard)/` contains everything else, inside an antd `Layout` with a sidebar and header. `/` redirects to `/dashboard`.
- `src/middleware.ts` guards every route using the `betteroffmarket-dashboard-access-token` cookie. A new public route must be added to `src/lib/authRoutes.ts`, or the middleware will redirect it to `/login`. Cookie names and `isTokenExpired` (JWT `exp` only, not verified) are in `src/lib/authToken.ts`, which must stay Edge-safe.
  - No access-token cookie: redirect to `/login`. The middleware never refreshes in this case, for the same logout reason as below.
  - Valid token: continue. On an auth route, redirect to `/`.
  - Expired or unreadable token, on a full page load (`Sec-Fetch-Dest: document`) only:
    - If the request carries the `refreshToken` cookie, the middleware calls `POST /auth/refresh-token` and forwards the cookie. A 2xx writes the new access-token cookie. A non-2xx ends the session: it clears the cookie, sets a one-time session-expired cookie, and redirects to `/login`. A network error lets the page load.
    - If there's no `refreshToken` cookie, the session ends only when the request's `Host` matches the API host. The cookie is host-scoped and ports don't matter, so on that host its absence is real. On another host the middleware can't see the cookie, so it lets the page load and leaves the refresh to the browser.
  - Client-side navigations and prefetches (`Sec-Fetch-Dest: empty`) are never refreshed in the middleware. They can fire several at once, and Next.js hides its RSC/prefetch headers from middleware.
  - Afterwards, `syncTokenFromCookie` (in `sessionRefresh.ts`) brings Redux in line with the cookie. It runs in PersistGate `onBeforeLift` and before every baseQuery request. It adopts a renewed token, or logs out if the cookie was removed.
- The token lives in two places that must stay in sync:
  - the Redux `auth` slice, persisted to localStorage by redux-persist;
  - that cookie.
  `setUser` and `logout` in `src/redux/features/authSlice.ts` write both. Always go through those actions rather than setting either one directly.
- Sidebar items are defined in `src/utils/navLinks.tsx`. The active item is derived from the first URL segment, which must equal the item's `key`; exceptions go in `ROUTE_NAV_KEYS` in `SidebarContainer.tsx`.

### Data layer (RTK Query)

- There is a single `baseApi` (`src/redux/api/baseApi.ts`). Each domain file in `src/redux/api/` calls `baseApi.injectEndpoints(...)` and exports the generated hooks.
- `baseQuery` sends `Authorization: Bearer <token>`. During the OTP, forgot-password and reset-password flows it also sends a `token` header, read from sessionStorage keys (`token`, `forgotPasswordToken`, `resetPasswordToken`, `signUpToken`).
- Token refresh lives in `src/redux/api/sessionRefresh.ts` and is shared by the base query and the socket. The refresh token is an httpOnly cookie on the API's domain. Two consequences:
  - Every request must use `credentials: "include"`, which is set on `fetchBaseQuery`.
  - Refresh normally happens in the browser. Next.js middleware sees that cookie only when the dashboard is served from the API's host (or the API scopes it to a shared parent domain); see the middleware notes above.
- On a 401 from a request that carried an access token, the base query refreshes and retries once. Login, refresh, forgot/reset password and `/otp/` routes are excluded. Concurrent 401s share one refresh. A second 401 is treated as a permission error, not an expiry.
- If the refresh is rejected, the user is logged out and redirected to `/login?callbackUrl=...`, which shows "session expired" once.
- Never call refresh when no token is stored. The cookie outlives logout and would sign the previous user back in.
- `SocketProvider` rebuilds the socket whenever the token changes. If the server rejects a connection because the token expired, it triggers a refresh.
- Local dev: open the dashboard on the same host as the API (`NEXT_PUBLIC_BASE_URL`). If the hosts differ, the browser won't send the refresh cookie, and refresh returns 400.
- Cache invalidation uses tags from `src/redux/tagTypes.ts`. A new tag must be added to both the `tagTypes` object and the `tagTypesList` array.
- List responses have the shape `{ data, meta }` (`IApiResponse` in `src/types/api-response.ts`). Components read `data?.data`.
- To show an API error to the user, use `errorModification(error)` (`src/lib/errors/errorModification.ts`) to get a readable message, then pass it to a sonner `toast`.

### List and table pattern

Pagination and filter state lives in URL search params, not in component state:

- Tables read `page` and `limit` with `useSearchParams()`, debounce search input with `use-debounce`, and pass the result as `params` to the RTK query hook.
- `src/utils/DataTable.tsx` wraps the antd `Table` and writes page changes back to the URL through `useUpdateSearchParams` (`src/hooks/useUpdateSearchParams.tsx`).
- A table embedded in another page (e.g. Buyer Activity on a listing or profile) passes `currentPage`/`onPageChange` to `DataTable` to keep its page in state; otherwise it would move the host page's own `?page`.

### Realtime and notifications

Providers are nested in `src/lib/Provider/Provider.tsx` in this order: Redux, then PersistGate, then `SocketProvider`, then `FirebaseProvider`.

- `useSocket()` (`src/context/SocketContextApi.tsx`) returns a socket.io connection authenticated with the auth token. It connects only once a token exists.
- The two messaging routes are different features:
  - `/user-messages` is the admin's own direct chat with users. It is fully socket-driven (`my_chat_list`, `message_page`, `send_message`, `seen`, `typing`, `onlineUser`) and lives in `user-messages/_components/MessagesPage.tsx`.
    - `send_message` waits for the server's ack, with a 10s timeout. The saved message replaces the local one. A first message adopts the new chat's id from the ack.
    - No ack, or `success: false`: the message is marked "Not sent", with a Retry button and a toast giving the reason.
    - Same approach as the user website's chat (`better-off-market`, `src/app/(private)/message/`), which is the reference when the two drift.
  - `/messages` (labelled "Conversations" in the sidebar) is read-only monitoring of chats between two users (`partyA`/`partyB`). It uses REST through `chatApi`.
- Firebase Cloud Messaging uses the service worker `public/firebase-messaging-sw.js`. In the foreground, `FirebaseProvider` invalidates the `Notifications` tag and shows a `CustomToast`.

### UI

- Ant Design is the main component library (layout, tables, modals, forms, menus). Its theme is in `src/theme/antTheme.ts`, and the admin layout applies some component-level overrides.
- shadcn/ui components (new-york style, `components.json`) live in `src/components/ui/` and are used alongside antd.
- Brand colors are CSS variables in `src/app/globals.css` (`--color-main`, `--color-text-color`, ...). Tailwind exposes them as `main-color`, `text-color`, `section-bg`, `primary-gray`, and so on. `globals.css` also contains many `!important` overrides of antd styles.
- Toasts use `sonner` (the `<Toaster>` is mounted in the root layout).
- Placement of components:
  - Components used by one route go in a `_components/` folder next to its `page.tsx`.
  - Dashboard components used by several routes go in `src/components/(adminDashboard)/`.
  - Generic components go in `src/components/shared/`.

## Gotchas

- **Contracts / e-signing are disabled on attorney advice.** Anything for agreements, contracts to sign, authorized signers or signed documents gets commented out, never deleted, under `// OLD FLOW (contracts / e-signing) — disabled for now on attorney advice.` (`{/* */}` in JSX). New code for the replacement goes under `// NEW FLOW: <description>`. The replacement is Buyer Activity (first view/save/RSVP/message/offer/negotiation per buyer and listing) plus the seller's certified answer on Property Contracts, which admins use to decide whether the 2% Buyer Platform Fee is owed. Property Contracts itself is not part of the old flow.
  - The dashboard only displays the Buyer Activity timestamps. The backend records them as side effects: saving a favorite, RSVPing, sending an offer or counter offer, viewing a listing, and sending a chat message that carries the listing (`propertyInfo`). Events from before tracking went live come only from the backend's `backfill:buyer-activity` script. So a missing timestamp is a backend or website problem, never a dashboard one.
- The listing detail page's Admin Actions card (`listings/[listing-id]/_components/AdminDecisionCard.tsx`) gives admins the same status buttons sellers have (`STATUS_ACTIONS`). An Active listing gets Mark Under Contract. An Under Contract listing gets Mark as Active and Mark as Sold. Both send `PATCH /properties/:id` with JSON `{ status }`. Not yet confirmed with the backend: that admins may call it with a JSON body, and whether an admin marking a listing Under Contract creates a Property Contracts record.
- `/listings/<id>/edit` is a port of the seller website's listing form (`better-off-market`, `src/app/(seller)/user/my-listings/property-listing/`), which is the reference when the two drift. Same zod schema, property-type config and multipart `PATCH /properties/:id` body (`data` JSON + `photos`/`documents` files, `photoOrder`, document names), sent via `updatePropertyListing`. The older `updateProperty` mutation sends JSON and is only for the status buttons. The edit never sends `seller` or `status`. Website-only parts left out: create mode and the Google Drive photo import.
- Listing Management's "Deleted" tab shows soft-deleted listings (`isDeleted: true`): `GET /properties/dashboard?status=Deleted`, counted in `statusCounts.Deleted`. A deleted listing keeps its last `status`. `deletedAt`/`deletedBy` are missing on deletions from before the backend recorded them. Deleted listings are view-only: no Admin Actions card, no Edit, no Delete. The backend returns them from `GET /properties/:id` only to admins.
- `/subscribers` lists people who filled in the website's "notify me about new listings" form (`GET /get-in-touch`, `getInTouchApi`). They are not user accounts, so keep them out of Users. Read-only. Rows are in `data.data.subscribers`, not `data.data`. `statusCounts` (the cards) are always overall totals; `meta.total` matches the current search and status. `status` is left out of the URL for the default, Active. Unlike the other tables, its search box follows the URL on back/forward.
- The Analytics tab's "Website Page Visits" card (`PageVisitsCard.tsx`) reads `GET /dashboard/page-views`. The date filter is in the URL (`visitsRange`, plus `visitsFrom`/`visitsTo` for a custom range) and is sent as `from`/`to`, plain `YYYY-MM-DD` dates, both included. Days are US Eastern, as the backend counts them, so compute "today" with `getToday()` (`pageVisitsRange.ts`), never the browser's date. The API returns the `from`/`to` it applied; if they're missing, the card says the filter isn't available instead of showing all-time counts.
- There is no per-user page except `/seller-profile?seller=<id>`, which works for buyers too (`?tab=buyer-activity` opens that tab). Shared property/person display parts and formatters for Property Contracts and Buyer Activity live in `src/components/(adminDashboard)/property-records/` and `src/components/(adminDashboard)/buyer-activity/`.

- Backend emails and push notifications link straight into dashboard routes, so renaming either path or query param breaks those links:
  - `/property-contracts?contractId=<id>` opens that contract's details modal (fetched by id, so it works even when the contract is not on page 1);
  - `/listings/<id>`.
  The backend builds the email links from its `ADMIN_DASHBOARD_URL` env var. If that var is unset, it falls back to `CLIENT_URL`, the user website, and the links 404.
- **`offers/` and `orders/` are near-duplicate route trees.**
  - The sidebar links to `/offers` (the list).
  - Its table rows link to `/orders/[order-id]`, so `orders/[order-id]` is the live offer detail page.
  - `offers/[order-id]` is an older, unreachable copy without the null-safety fixes.
  - Make detail-page changes in `orders/[order-id]`. Make list changes in `offers/_components`, and mirror them into `orders/_components` if that list is still used.
  - On that detail page, a counter offer (any round after the first) is compared with the round before it. Changed fields show the old value struck through next to the highlighted new one, under a "N terms changed" summary. The comparison is in `getOfferDisplayValues`/`getOfferChanges` (`orders/[order-id]/_components/utils.offer-received.ts`) and works on display text. A new offer term field must be added there and to `OFFER_DIFF_LABELS` to be compared. Notes to buyer/seller are per-round messages and are deliberately not compared.
- `messages/[id]/_components` and `user-messages/_components` contain separately maintained copies of the chat components (`ChatHeader`, `MessageBubble`, `AttachmentGrid`, `Chatfileutils`, ...). Edit the copy that belongs to the feature you are changing.
- `src/lib/utils.ts` and `src/lib/utils.tsx` both define `cn()`. TypeScript and webpack can resolve `@/lib/utils` to different files, so keep the two identical.
