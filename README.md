# 🔨 BidBlitz — Live Auction Bidding Platform

> Interview Task #5 | Stack: Angular 17 (Standalone) + Node.js mock server

---

## Tech Stack Decisions

| Decision | Choice | Why |
|---|---|---|
| Angular style | **Standalone Components** (Angular 17+) | Official best practice since v17 — no NgModules per feature, less boilerplate, simpler testing |
| Styling | **Angular Material + custom SCSS** | Material gives production-quality components (cards, spinners, snackbar) out of the box; custom SCSS for animations and tokens |
| State management | **BehaviorSubject stores** (no NgRx) | SSE event mutations need custom logic (dedup, timestamp comparison) — hand-rolled stores make this explicit and testable |
| Routing | **Separate route** `/auctions/:id` | Deep-linking, native back-button, no extra modal state to manage |
| User identity | **localStorage** `bidblitz_bidder_name` | Prompted once on first bid, remembered across sessions |

---

## Quick Start

```bash
# Terminal 1 — start mock server
node server.js

# Terminal 2 — start Angular app
npm install
ng serve
```

Open http://localhost:4200. Mock server runs on port **3005**.

---

## Architecture Overview

The application is divided into **4 strict layers** with no cross-layer direct calls:

```
[ Browser EventSource ]
        │
        ▼
[ SseService ]          ← owns EventSource lifecycle, reconnect, heartbeat watchdog
        │ Observable<SseEvent>
        ▼
[ AuctionStore ]        ← deduplication, out-of-order protection, single source of truth
[ BidStore    ]         ← bid state transitions, race condition handling, myBids persistence
        │ Observable<State>
        ▼
[ Components ]          ← thin render-only, all OnPush, subscribe via async pipe
```

**Why BehaviorSubject stores instead of NgRx?**
SSE events mutate state in very specific, custom ways (deduplication, timestamp comparison, race condition detection). A hand-rolled store makes this logic explicit and easily testable without NgRx boilerplate overhead.

---

## Project Structure

> Angular 17 Standalone — no NgModules per feature. All components are standalone and imported directly.

```
BidBlitz/
├── server.js                              # Provided mock server (do not modify)
│
├── src/
│   ├── main.ts                            # bootstrapApplication — provideRouter, provideHttpClient
│   ├── app.config.ts                      # ApplicationConfig: routes, httpClient, animations
│   │
│   ├── app/
│   │   ├── app.component.ts               # Root shell: navbar + SSE connection status pill
│   │   ├── app.routes.ts                  # Top-level route definitions (lazy-loaded)
│   │   │
│   │   ├── core/                          # Singleton services injected at root
│   │   │   ├── api/
│   │   │   │   ├── auction-api.service.ts # GET /api/auctions, GET /api/auctions/:id
│   │   │   │   ├── bid-api.service.ts     # POST /api/bid
│   │   │   │   └── api.types.ts           # Raw server response interfaces
│   │   │   │
│   │   │   ├── sse/
│   │   │   │   ├── sse.service.ts         # EventSource lifecycle, reconnect, heartbeat watchdog
│   │   │   │   └── sse-event.types.ts     # Typed SSE event union (new_bid | auction_ended | ...)
│   │   │   │
│   │   │   └── state/
│   │   │       ├── auction.store.ts       # BehaviorSubject store: auction list, detail, SSE mutations
│   │   │       ├── bid.store.ts           # BehaviorSubject store: pending bids, myBids, errors
│   │   │       └── store.types.ts         # Internal state shape interfaces
│   │   │
│   │   ├── shared/                        # Standalone presentational components, pipes, directives
│   │   │   ├── components/
│   │   │   │   ├── countdown-timer/
│   │   │   │   │   └── countdown-timer.component.ts   # Ticks from server endsAt; emits (expired)
│   │   │   │   ├── bid-badge/
│   │   │   │   │   └── bid-badge.component.ts         # "NEW BID" flash badge
│   │   │   │   └── snipe-shield/
│   │   │   │       └── snipe-shield.component.ts      # [Bonus] Snipe alert indicator
│   │   │   │
│   │   │   ├── pipes/
│   │   │   │   ├── currency-ils.pipe.ts               # "₪1,234" formatting
│   │   │   │   └── time-remaining.pipe.ts             # "2h 34m" display (for non-active status)
│   │   │   │
│   │   │   └── directives/
│   │   │       └── pulse-on-change.directive.ts       # Adds pulse CSS class when @Input value changes
│   │   │
│   │   └── features/
│   │       ├── auction-catalog/                       # Route: /auctions
│   │       │   ├── auction-catalog.component.ts       # Smart: subscribes to AuctionStore.auctions$
│   │       │   └── auction-card/
│   │       │       └── auction-card.component.ts      # Dumb: @Input() auction — card, timer, badge
│   │       │
│   │       └── auction-detail/                        # Route: /auctions/:id
│   │           ├── auction-detail.component.ts        # Smart: resolves :id, subscribes to store
│   │           ├── bid-form/
│   │           │   └── bid-form.component.ts          # Smart: all bid states + race condition UI
│   │           └── bid-history/
│   │               └── bid-history.component.ts       # Dumb: @Input() bids — deduplicated list
│   │
│   ├── environments/
│   │   ├── environment.ts                 # { apiBaseUrl: 'http://localhost:3005' }
│   │   └── environment.prod.ts
│   │
│   └── styles/
│       ├── _variables.scss                # Design tokens: colors, spacing, animation timings
│       ├── _animations.scss               # Keyframes: pulse, flash-green, flash-orange, shimmer
│       └── styles.scss                    # Global styles + Angular Material theme
│
├── PROMPTS.md                             # All AI prompts used during development
├── proxy.conf.json                        # Dev proxy: /api → localhost:3005 (avoids CORS)
├── package.json
├── angular.json
└── tsconfig.json                          # strict: true, strictTemplates: true
```

### Why Standalone Components?
In Angular 17+, each component declares its own `imports: []` array — no need for a shared `NgModule`. This means:
- `AuctionCardComponent` imports `CountdownTimerComponent` directly — the dependency is visible at the component level
- Lazy loading is per-component (or per-route), not per-module
- `TestBed` setup is simpler — just `imports: [ComponentUnderTest]`

---

## Implementation Plan — Step by Step

### Step 1: Project Setup

**Goal:** Scaffold Angular app, connect to mock server manually, verify all endpoints.

**Tasks:**
1. `ng new bidblitz --routing --style=scss --strict`
   - Angular 17 generates standalone by default — no extra flags needed
2. Copy `server.js` to project root, run `node server.js`
3. Manually test all endpoints with browser or curl:
   - `GET http://localhost:3005/api/auctions`
   - `GET http://localhost:3005/api/auctions/a1`
   - `POST http://localhost:3005/api/bid` body: `{ "auctionId":"a1", "bidder":"Test", "amount":150 }`
   - `GET http://localhost:3005/api/stream` — observe raw SSE events in browser
4. Create `environments/environment.ts` with `apiBaseUrl: 'http://localhost:3005'`
5. Configure `app.config.ts`:
   ```typescript
   export const appConfig: ApplicationConfig = {
     providers: [
       provideRouter(routes),
       provideHttpClient(),
       provideAnimations(),  // required for Angular Material
     ]
   };
   ```
6. Install Angular Material: `ng add @angular/material`
   - Choose Indigo/Pink theme (or custom) — we override with own variables anyway
7. Configure `proxy.conf.json` to route `/api` → `localhost:3005` (avoids CORS in dev):
   ```json
   { "/api": { "target": "http://localhost:3005", "secure": false } }
   ```
8. Add to `angular.json` serve options: `"proxyConfig": "proxy.conf.json"`

**Files created:**
- `proxy.conf.json`
- `environments/environment.ts`
- `src/app.config.ts` (modified)
- `src/app/app.routes.ts`

---

### Step 2: Auction Catalog View with Countdown Timers

**Goal:** Show all 6 auctions as cards with live ticking countdowns.

**Tasks:**
1. Define types in `core/api/api.types.ts`:
   ```typescript
   interface Auction {
     id: string; title: string; image: string;
     startPrice: number; currentBid: number;
     currentBidder: string | null; endsAt: number;
     status: 'active' | 'ended'; bidCount: number;
   }
   ```
2. Implement `AuctionApiService.getAuctions()` — `HttpClient.get<Auction[]>()` with `timeout(10_000)` + `retry(1)` to handle the server's 30% latency spikes.
3. Implement `AuctionStore`:
   - Internal `Map<string, Auction>` for O(1) updates by id
   - `BehaviorSubject<Map>` → `auctions$: Observable<Auction[]>` (sorted by `endsAt`)
   - `loadingList$` and `listError$` for UI states
   - `loadAuctions()` method
4. `AuctionCatalogComponent` — subscribes via `async` pipe, shows skeleton cards while loading
5. `AuctionCardComponent` — `OnPush`, `@Input() auction`, shows title, emoji, current bid, bidder, status badge
6. `CountdownTimerComponent`:
   - `@Input() endTime: number` (Unix ms from server)
   - Uses `timer(0, 1000)` RxJS observable (not `setInterval`) to tick
   - Calculates remaining time as `endTime - Date.now()` each tick (handles tab backgrounding and clock drift)
   - Shows `mm:ss` format; shows "Ended" when `<= 0`
   - Emits `@Output() expired: EventEmitter<void>` when it hits zero
   - `ChangeDetectionStrategy.OnPush` + `markForCheck()` on each tick
   - Unsubscribes with `takeUntil(destroy$)` in `ngOnDestroy`
7. CSS status classes:
   - `> 30s` → green border
   - `≤ 30s` → red border + CSS pulse animation
   - `ended` → gray, overlay with winner name

**Key decision:** Timers are calculated against server `endsAt` timestamp, not decremented from a snapshot. This means a user who leaves the tab for 30 seconds sees the correct time when they return.

**Files created/modified:**
- `core/api/api.types.ts`
- `core/api/auction-api.service.ts`
- `core/state/auction.store.ts`
- `core/state/store.types.ts`
- `features/auction-catalog/auction-catalog.component.*`
- `features/auction-catalog/auction-card/auction-card.component.*`
- `shared/components/countdown-timer/countdown-timer.component.*`
- `styles/_animations.scss`

---

### Step 3: Real-Time Bid Updates via SSE (45 min)

**Goal:** Connect to `/api/stream`, update auction cards live, handle all server reliability behaviors.

**Tasks:**
1. Define SSE event types in `core/sse/sse-event.types.ts`:
   ```typescript
   type SseEvent = SseBidEvent | SseAuctionEndedEvent | SseHeartbeatEvent | SseConnectedEvent;
   interface SseBidEvent {
     type: 'new_bid';
     auctionId: string; bidder: string; amount: number;
     previousBid: number; timestamp: number; bid_id: string;
   }
   interface SseAuctionEndedEvent {
     type: 'auction_ended';
     auctionId: string; winner: string | null; finalPrice: number; timestamp: number;
   }
   ```
2. Implement `SseService`:
   - `connectionStatus$: Observable<'connected' | 'disconnected' | 'reconnecting'>`
   - `events$: Subject<SseEvent>` — emits all events (heartbeat included, store will filter)
   - `connect()` — creates `new EventSource(url)`
   - Registers: `eventSource.addEventListener('new_bid', ...)`, `'auction_ended'`, `'heartbeat'`, `'connected'`
   - `onerror` handler → emit `'reconnecting'` → exponential backoff → call `connect()` again
   - Heartbeat watchdog: 20s timeout reset on each heartbeat; fires `onerror` if missed
   - Exponential backoff delays: `[1000, 2000, 4000, 8000, 16000, 30000]` ms
3. `AuctionStore` subscribes to `SseService.events$`:
   - On `new_bid`: call `applyBidEvent()`
   - On `auction_ended`: call `applyAuctionEndedEvent()`
   - On `heartbeat`: ignore (store does not care)
4. `applyBidEvent()` implementation:
   - Check `processedEventIds.has(event.bid_id)` → discard if duplicate
   - Add `bid_id` to `processedEventIds` (FIFO capped at 500)
   - If `event.timestamp < auction.lastEventTimestamp` → apply to history only, don't update `currentBid`
   - Otherwise: update `currentBid`, `currentBidder`, prepend to `bidHistory`, update `lastEventTimestamp`
5. `AppComponent` template — connection status pill:
   ```html
   <div class="connection-status" [class]="sseService.connectionStatus$ | async">
     <span class="dot"></span>
     <span>{{ statusLabel }}</span>
   </div>
   ```
6. After reconnect: call `auctionStore.loadAuctions()` to reconcile any missed bids during disconnect gap
7. `APP_INITIALIZER` in `CoreModule` calls `sseService.connect()` at app startup

**Server behaviors handled:**
- 15% delayed events → timestamp comparison prevents stale data overwriting current bid
- 20% duplicate events → `processedEventIds` Set deduplication
- Heartbeat every 15s → watchdog detects missed heartbeat as dropped connection
- SSE dropped every ~45s → `onerror` triggers exponential backoff reconnect

**Files created/modified:**
- `core/sse/sse.service.ts`
- `core/sse/sse-event.types.ts`
- `core/state/auction.store.ts` (add SSE subscription)
- `app.component.ts` (connection status indicator)

---

### Step 4: Place a Bid with Loading States and Error Handling

**Goal:** Bid form on the detail page with clear UI states and proper validation.

**Tasks:**
1. `AuctionDetailComponent` — lazy-loaded, resolves auction via `GET /api/auctions/:id`, subscribes to `AuctionStore.selectedAuction$` for live updates
2. `BidApiService.placeBid()` — `HttpClient.post<BidResponse>('/api/bid', body)`
3. `BidStore` internal state per auction:
   ```typescript
   interface PendingBid {
     status: 'idle' | 'submitting' | 'accepted' | 'outbid' | 'ended_during_bid' | 'error';
     amount?: number;
     bidder?: string;
     errorMessage?: string;
     outbidAmount?: number;
   }
   ```
4. `BidStore.placeBid(auctionId, bidder, amount)`:
   - Set `status: 'submitting'`
   - Call `BidApiService` with `timeout(10_000)`
   - On success (200): set `status: 'accepted'`, add to `myBids`, persist to localStorage
   - On 400: set `status: 'error'`, message "Bid too low. Current bid: $X"
   - On 409: set `status: 'outbid'`, `outbidAmount = err.body.currentBid`
   - On timeout: set `status: 'error'`, message "Request timed out. Please try again."
5. `BidFormComponent` template states:
   - **idle**: normal form, "Place Bid" button enabled
   - **submitting**: spinner + "Processing..." label, input locked, button disabled
   - **accepted**: green flash message "Bid accepted! ₪X" — auto-resets to idle after 3s
   - **outbid**: orange message "Outbid! Current bid is ₪X. Raise your bid?" — pre-fills amount with currentBid + 1
   - **ended**: hides form, shows "Auction ended. Winner: [name] with ₪X"
   - **error**: red inline error, button re-enabled, amount preserved
6. Client-side validation before POST:
   - Bidder name non-empty
   - Amount is a positive number
   - Amount > `auction.currentBid`
   - If form amount becomes stale (SSE raises currentBid): show inline warning without submitting
7. Bidder name stored in `localStorage` as `bidblitz_bidder_name` — prompt once, remember forever

**Files created/modified:**
- `core/api/bid-api.service.ts`
- `core/state/bid.store.ts`
- `features/auction-detail/auction-detail.component.*`
- `features/auction-detail/bid-form/bid-form.component.*`
- `features/auction-detail/bid-history/bid-history.component.*`

---

### Step 5: Race Condition Handling

**Goal:** Make all 5 race condition scenarios explicitly handled in the state layer.

**Race Condition Catalog:**

| RC | Trigger | Detection Point | Handling |
|---|---|---|---|
| **RC-1** | User submits bid, bot wins during 800-2500ms delay | SSE `new_bid` + pending bid exists | BidStore marks bid `outbid`, updates form instantly |
| **RC-2** | Auction ends while user's bid POST is in-flight | SSE `auction_ended` + pending bid exists | AuctionStore sets `ended`, BidFormComponent hides form |
| **RC-3** | Duplicate SSE events (`20%` server rate) | `bid_id` in `processedEventIds` Set | Discard silently — no double history entries |
| **RC-4** | Out-of-order delayed SSE events (`15%`) | `event.timestamp < auction.lastEventTimestamp` | History sorted; `currentBid` not updated by stale event |
| **RC-5** | Bot raises price while user is typing | SSE updates `currentBid` above typed amount | Reactive form validator re-evaluates on each `selectedAuction$` emission |

**RC-1 implementation detail:**
`AuctionStore.applyBidEvent()` checks if the incoming `bidder` differs from a local "current user" AND `BidStore.pendingBids[auctionId].status === 'submitting'`. If both true, it calls `bidStore.markOutbid(auctionId, event.amount)`. This cross-store notification uses a shared `Subject` injected into both stores at construction.

**RC-2 implementation detail:**
`BidFormComponent` uses `combineLatest([auction$, pendingBid$])` to derive its display state. When auction becomes `ended` regardless of `pendingBid.status`, the `ended` display state wins. The HTTP response (when it eventually arrives) is discarded via `takeUntil(this.destroy$)` or simply stored but not displayed.

**Files modified:**
- `core/state/auction.store.ts` (RC-2, RC-3, RC-4)
- `core/state/bid.store.ts` (RC-1, RC-5 support)
- `features/auction-detail/bid-form/bid-form.component.ts` (RC-1 UI, RC-2 UI, RC-5 UI)

---

### Step 6: SSE Reconnection + Data Reconciliation

**Goal:** Seamless recovery from the server's 45-second connection drops.

**Tasks:**
1. `SseService` reconnect flow (already designed in Step 3)
2. On reconnect: `SseService` emits `connectionStatus$: 'connected'`
3. `AuctionStore` subscribes to `connectionStatus$` — on reconnect, immediately calls `loadAuctions()` to fetch fresh state
4. Why reconciliation matters: during the ~0-45s disconnect window, bot bids may have occurred. SSE will not replay missed events. The fresh REST response fills the gap.
5. `AppComponent` displays reconnection toast: "Connection restored — refreshing auction data..."
6. Manual retry button shown when `status === 'disconnected'` (after max backoff attempts)
7. Tab visibility API: listen to `document.visibilitychange` — when tab becomes visible after being hidden, force a reconnect check and data refresh (handles long-backgrounded tabs)

**Files modified:**
- `core/sse/sse.service.ts` (exponential backoff, max attempts, visibility API)
- `core/state/auction.store.ts` (subscribe to connectionStatus$, trigger loadAuctions on reconnect)
- `app.component.ts` (reconnect toast, manual retry button)

---

### Step 7: Unit Tests

**Goal:** Minimum 5 meaningful unit tests covering logic, not just rendering.

**Test suites:**

#### `sse.service.spec.ts`
1. **Auto-reconnect on error:** Mock `EventSource`, trigger `onerror`, assert new connection created after backoff delay (`fakeAsync` + `tick`)
2. **Heartbeat watchdog:** Fire heartbeat to reset timer, tick 21s without another heartbeat, assert reconnect triggered

#### `auction.store.spec.ts`
3. **Duplicate SSE event discarded:** Call `applyBidEvent()` twice with same `bid_id`, assert `bidHistory.length === 1`
4. **Out-of-order event does not overwrite currentBid:** Set `currentBid = 200`, call `applyBidEvent()` with older timestamp + lower amount, assert `currentBid` still `200`
5. **Auction ended event:** Call `applyAuctionEndedEvent()`, assert `auction.status === 'ended'`

#### `bid.store.spec.ts`
6. **Submitting state during HTTP call:** Use `HttpClientTestingModule`, call `placeBid()`, assert `pendingBid.status === 'submitting'` before flushing
7. **409 response sets outbid state:** Flush with 409, assert `pendingBid.status === 'outbid'`
8. **Successful bid added to myBids and localStorage:** Flush with 200, assert `myBids` contains entry + localStorage key set

#### `countdown-timer.component.spec.ts`
9. **Displays "Ended" for past endTime:** Set `endTime` to `Date.now() - 1000`, assert rendered text contains "Ended"
10. **Ticks down by 1 second:** `fakeAsync`, tick 1000ms, assert displayed seconds decreased by 1
11. **Emits expired output at zero:** Set endTime 2s from now, tick 3000ms, assert `expired.emit()` called once

#### `bid-form.component.spec.ts`
12. **Validation fails when amount below currentBid:** Set `currentBid = 100`, type `50`, assert form invalid + error visible
13. **Auction ended during submission hides form:** Put bid in `submitting`, emit `auction_ended` SSE, assert form hidden
14. **SSE outbid warning while typing:** Emit `new_bid` raising `currentBid` above typed amount, assert inline warning appears

**Run tests:**
```bash
ng test --watch=false --code-coverage
```

**Files created:**
- `core/sse/sse.service.spec.ts`
- `core/state/auction.store.spec.ts`
- `core/state/bid.store.spec.ts`
- `shared/components/countdown-timer/countdown-timer.component.spec.ts`
- `features/auction-detail/bid-form/bid-form.component.spec.ts`

---

### Step 8: UI Polish + Bonus Features (remaining time)

**Goal:** Refine the UI, add bonus features, finalize docs.

**UI polish:**
- Skeleton loading shimmer on catalog cards (CSS `@keyframes shimmer`)
- `trackBy: (i, a) => a.id` on all `*ngFor` — prevents full card re-renders on every SSE event
- Smooth bid amount change animation (`@keyframes flash-green` on accept, `flash-orange` on outbid)
- Connection status pill in header: green/yellow/red dot + label
- Mobile-responsive grid (CSS Grid, auto-fill columns, min 280px)

**Bonus: Bid Snipe Protection UI (`UX`):**
- `SnipeShieldComponent` activates on cards where `timeRemaining < 60s` AND a `new_bid` event just arrived
- Shows "⚡ Snipe Alert!" badge with pulsing animation for 5 seconds
- Bid button disabled for 2s on snipe detection to prevent panic-clicking
- Logic: on `applyBidEvent()` in `AuctionStore`, check `auction.endsAt - Date.now() < 10_000` → set `snipeAlert: true` on the auction; clear after 5s

**Bonus: Sound/Visual notification when outbid:**
- `Web Audio API` — generate a short beep using `AudioContext` (no external files)
- `document.title` alternates "❗ Outbid!" / "BidBlitz" while tab is not focused
- Only triggers for auctions the current user has bid on

> **Note — My Bids Tracker route `/my-bids`:** This bonus feature will be added in a later phase once the core routes (`/auctions`, `/auctions/:id`) are stable. The `BidStore.myBids$` state is already tracked in the core and persisted to localStorage — adding the route is additive with no breaking changes.

**Files created:**
- `shared/components/snipe-shield/snipe-shield.component.ts`

---

## Server Reliability Behaviors & Client Handling

| Server Behavior | Frequency | Client Handling |
|---|---|---|
| Latency on GET /api/auctions | 30% chance +500ms | `timeout(10_000)` + `retry(1)` + skeleton loading state |
| Bid validation delay | 800-2500ms always | Loading spinner, disabled form, `'submitting'` state |
| Duplicate SSE events | 20% of events | `processedEventIds` Set in `AuctionStore` (FIFO cap 500) |
| Out-of-order SSE events | 15% of events | Timestamp comparison; history sorted; currentBid protected |
| SSE connection dropped | Every ~45s | `EventSource.onerror` → exponential backoff reconnect + data reconciliation |
| Heartbeat event | Every 15s | 20s watchdog timer; missed = treated as dropped connection |
| Bot bidders | Every 8-15s | Handled automatically via SSE pipeline; race conditions explicitly detected |

---

## State Management

### AuctionStore State Shape
```typescript
{
  auctions: Map<string, Auction>;        // keyed by id — O(1) updates
  loadingList: boolean;
  listError: string | null;
  selectedId: string | null;
  loadingDetail: boolean;
  detailError: string | null;
  processedEventIds: Set<string>;        // SSE dedup — FIFO capped at 500
}
```

### BidStore State Shape
```typescript
{
  pendingBids: Map<string, PendingBid>;  // auctionId → current bid attempt
  myBids: BidRecord[];                   // persisted to localStorage
  lastBidError: Map<string, string>;     // auctionId → error message
}
```

### localStorage Keys
| Key | Value |
|---|---|
| `bidblitz_bidder_name` | User's chosen display name |
| `bidblitz_my_bids` | JSON array of `BidRecord[]` |

---

## Known Limitations & Trade-offs

1. **No authentication.** Bidder identity is a plain string in localStorage — anyone can claim any name.
2. **Bot outbidding is frequent.** Bots bid every 8-15 seconds across all auctions. This is intentional — it exercises the race condition handling constantly during development.
3. **Snipe protection is UI-only.** The mock server does not extend timers; the "Snipe Alert" is informational only.
4. **SSE dedup Set resets on page refresh.** If the server re-sends old events after a page reload, they could briefly re-appear. Mitigation: on any reconnect (including first load), fetch fresh REST data before applying SSE events.
5. **Auctions expire within 1-6 minutes.** The mock server initializes all auctions fresh on each `node server.js` restart. Refreshing the server is the only way to get new auctions.
6. **No WebSocket.** SSE is one-directional (server → client). Bids are placed via REST POST. This matches real auction systems where write path and read path are intentionally separate.
7. **My Bids route not yet implemented.** `BidStore` already tracks `myBids` and persists to localStorage. The `/my-bids` route will be added in a future phase — the data layer is ready, only the view is pending.

---

## Component Decision: OnPush Everywhere

All components use `ChangeDetectionStrategy.OnPush`. This is critical because:
- Bot bids arrive every 8-15 seconds × 6 auctions = potentially 1 event/second
- Without OnPush, Angular would run full change detection on every SSE event across the entire component tree
- With OnPush + `async` pipe, only the specific auction card whose data changed re-renders

---
