# PROMPTS.md — AI Prompt Log

> All AI interactions used during development of BidBlitz must be documented here.
> Format: Prompt → What I expected → What I got → What I changed.

---

## Format Template

```
### [Topic]

**Prompt:**
> [exact prompt sent to AI]

**Expected:**
[what I thought the AI would return]

**Got:**
[what the AI actually returned — be honest, include surprises]

**Changes I made:**
[what I accepted, what I rejected, what I modified, and WHY]
```

---

## Planning Phase

### Full Architecture Plan

**Prompt:**
> Read the full BidBlitz interview task below and create a step-by-step implementation plan — no code yet. Break it into phases with folder and file structure. Pay special attention to the SSE requirement: "The server broadcasts bid updates via Server-Sent Events and simulates real-world conditions like network delays, duplicate messages, and dropped connections that you'll need to handle." If anything is unclear or requires design decisions, ask me clarifying questions before proceeding.
>
> [full task text pasted]

**Clarifying questions the AI asked (and my answers):**
- *Angular version / standalone components or NgModules?* → Angular 17.3.7, standalone components
- *State management — NgRx or lighter solution?* → Lighter, BehaviorSubject stores
- *Auction detail — separate route or modal?* → Separate route `/auctions/:id`
- *Bidder name — auth system or simple input?* → localStorage, no auth
- *Bonus features (snipe shield, chart, notifications, my-bids)?* → Implement all 4
- *Styling preference?* → Angular Material + custom SCSS, best practice

**Expected:**
A high-level overview of layers and file structure, maybe 1-2 paragraphs per section.

**Got:**
An extremely detailed plan covering: 4-layer architecture (API / SSE / State / Components), complete folder structure with rationale for each file, service responsibility matrix, component responsibility matrix, BehaviorSubject store pattern with state shapes, all 5 race conditions catalogued with detection points and handling strategies, README structure. The plan also explained WHY BehaviorSubject was chosen over NgRx.

However, the initial plan **did not include a testing plan** — no breakdown of which units to test, what scenarios to cover, or how to handle `fakeAsync` with RxJS timers.

**Changes I made:**
- Accepted: overall 4-layer architecture, store pattern, race condition catalogue, OnPush strategy
- Accepted: deduplication via FIFO array capped at 500 entries
- Accepted: exponential backoff delays [1000, 2000, 4000, 8000, 16000, 30000]ms
- Modified: merged `auction-exists.guard.ts` into the detail component resolver instead — less boilerplate for a single-page detail view
- Rejected: `APP_INITIALIZER` for SSE connect — decided to connect in `AppComponent.ngOnInit()` instead for simpler lifecycle control and easier testing
- **Added later:** followed up with a separate prompt specifically requesting a unit test plan (13 tests across auction store, bid store, and countdown timer) — this should have been part of the original prompt

---

## Development Phase

### SSE Service Implementation

**Prompt:**
> Implement the SSE service as planned. Then explain to me step by step how the reconnect flow works, why exponential backoff is needed, and why a heartbeat watchdog is necessary — I want to understand before we continue.

**Expected:**
Working SSE service code + a short explanation.

**Got:**
Full `SseService` implementation with `EventSource`, exponential backoff (`[1000, 2000, 4000, 8000, 16000, 30000]ms`), heartbeat watchdog (20s timeout), and connection status BehaviorSubject. The explanations were detailed:
- **Reconnect flow**: `onerror` → `scheduleReconnect()` → wait backoff delay → `createEventSource()` → on `connected` event reset attempt counter
- **Exponential backoff**: prevents "thundering herd" — if server drops, all clients reconnecting simultaneously at the same interval would overwhelm it; spreading retries protects the server
- **Heartbeat watchdog**: `EventSource.onerror` doesn't fire on zombie connections (TCP still open but server stopped sending). A 20s watchdog detects silence and forces reconnect.

**Changes I made:**
- Accepted: all three mechanisms as explained — the reasoning was clear and justified
- Understood and approved: circular dependency between `SseService` and `AuctionStore` solved via `setAuctionStore()` lazy injection method
- The explanations confirmed I wanted to keep this complexity rather than simplify it away

---

### Auction Store — Duplicate Event Deduplication & Out-of-Order Handling

**Prompt:**
> Implement the AuctionStore. The server intentionally sends ~20% duplicate SSE events and ~15% delayed (out-of-order) events. Explain how you handle each case and why.

**Expected:**
A store with a simple Set for deduplication.

**Got:**
Two separate mechanisms:
- **Deduplication**: FIFO array `processedEventIds` capped at 500 — each event has a unique `eventId`, if already seen it's dropped. Array cap prevents memory leak.
- **Out-of-order**: each auction tracks `lastEventTimestamp` — if incoming event timestamp is older than last processed, the bid goes to history only but does NOT update `currentBid`. This prevents a delayed old bid from overwriting a newer price.

Also got explanation of why these are separate problems: a duplicate is the *same* event twice, out-of-order is *different* events arriving in wrong sequence.

**Changes I made:**
- Accepted: both mechanisms — the distinction between duplicate vs out-of-order was something I hadn't considered separately
- Asked for clarification on why a FIFO array instead of a Set — answer: Set has no eviction strategy, FIFO array with splice(0,1) gives predictable memory bound

---

### BidForm Component — Race Condition UI States

**Prompt:**
> Implement the BidForm component. The server has an 800-2500ms bid delay, so during that window the user can be outbid by SSE before the HTTP response arrives. Also handle the case where the auction ends during the bid delay. Show clear UI states for each scenario.

**Expected:**
A form with loading spinner and basic error message.

**Got:**
Six distinct UI states: `idle` / `submitting` / `accepted` / `outbid` / `ended_during_bid` / `error`, each with different visual treatment. Two race condition paths:
- **RC-1 (outbid during delay)**: SSE `new_bid` arrives while HTTP is in-flight → `BidStore.markOutbid()` is called → state switches to `outbid` with the new amount shown, even before HTTP responds
- **RC-2 (auction ends during bid)**: HTTP returns 409 → `ended_during_bid` state
- **Stale amount warning**: if user typed an amount but SSE raised `currentBid` above it, a warning appears before they submit

**Changes I made:**
- Accepted: all 6 states and both race condition paths
- Accepted: `amountStaleWarning` — this was not in the original plan, the AI added it proactively
- Modified: 400 error handling — initially mapped all 400s to generic `error`. Changed to: if `err.error.currentBid` is present → use `outbid` state with the new amount. This required a follow-up prompt after I noticed the bug during review.

---

### Unit Tests

**Prompt:**
> The original plan didn't include a testing breakdown. Create a unit test plan and implement it: cover the auction store (dedup, out-of-order, auction_ended), bid store (submitting state, 400→outbid, 409→ended, success+localStorage), and the countdown timer component (past endTime, mm:ss format, isUrgent, expired once, urgencyChange). Use fakeAsync where needed.

**Expected:**
Basic happy-path tests, maybe 5-6 total.

**Got:**
13 tests across 3 spec files, covering edge cases I hadn't thought of:
- Deduplication dropping the second identical eventId
- Out-of-order event going to history but not updating currentBid
- `discardPeriodicTasks()` needed after every countdown timer test (RxJS `timer(0,1000)` leaves a pending task in the fakeAsync zone)
- `urgencyChange` output emitting only on transitions, not every tick
- `expired` emitting exactly once, not on every subsequent tick

Also got an explanation of why `discardPeriodicTasks()` is needed — without it, every countdown test throws "periodic timer still in queue".

**Changes I made:**
- Accepted: all 13 tests and the fakeAsync patterns
- This section was added as a **follow-up prompt** because the original planning phase didn't include a test plan — lesson learned: always ask for tests upfront
- Had to add `tsconfig.spec.json` and the `test` target to `angular.json` manually, since the project was scaffolded by hand rather than via `ng new`

---

### Bonus Features — Snipe Alert, Bid Chart, Notifications, My Bids

**Prompt:**
> Implement all 4 bonus features: (1) Snipe Shield enhanced — show a pulsing "⚡ Snipe Alert!" when a new bid arrives with less than 10 seconds remaining, auto-clear after 5s, disable bid button for 2s. (2) Pure SVG bid history chart — no external libraries, gradient fill, axis labels, hover tooltips. (3) Outbid notification — Web Audio API beep + document title flash, only for auctions the user has bid on. (4) My Bids page at /my-bids — show all auctions the user bid on with Winning/Outbid/Won/Lost status.

**Expected:**
Basic implementations of each feature, possibly needing external chart library.

**Got:**
- **Snipe Alert**: `AuctionStore` detects `new_bid` with `timeRemaining < 10000`, emits to `snipeAlertAuctionIds$`, auto-clears after 5s. `AuctionCardComponent` subscribes and disables bid button for 2s.
- **SVG Chart**: Pure SVG with no dependencies — calculated viewBox, polyline path, gradient fill, Y/X axis labels, hover tooltips via `<title>` elements. Requires minimum 2 bids to render.
- **NotificationService**: Web Audio API two-tone descending beep (440Hz → 330Hz), no external audio files. `flashTitle()` alternates document title every 1s when tab is not focused, stops on focus. Both only trigger if user has bid on that auction.
- **My Bids**: `combineLatest([myBids$, auctions$])` — deduplicates to highest bid per auction, computes status dynamically: Winning 🟢 / Outbid 🟠 / Won 🏆 / Lost ⚫.

**Changes I made:**
- Accepted: all 4 implementations — the SVG chart approach was better than using an external library (no dependency risk, fully customizable)
- The `urgencyChange` output on `CountdownTimerComponent` was added as part of this phase to support real-time badge updates on snipe alert — this fixed a pre-existing bug where `isUrgent` only updated on `@Input()` changes

---

### Unit Tests — Coverage Gaps (RC-1 SSE path + timeout)

**Prompt:**
> During requirements review I noticed two gaps in test coverage: (1) `markOutbid()` — the SSE path for RC-1 where the bid store is notified mid-flight — is not tested. (2) `loadAuctions()` timeout behavior is not tested. Add tests for both.

**Expected:**
Two additional tests.

**Got:**
- **Test 9** (`bid.store.spec.ts`): places a bid, calls `markOutbid()` before HTTP responds, verifies `status: 'outbid'` with correct `outbidAmount` — directly tests RC-1 via the SSE path
- **Test 4** (`auction.store.spec.ts`): calls `loadAuctions()`, advances `fakeAsync` timer past 10s without flushing HTTP, verifies `listError$` contains a timeout message

**Changes I made:**
- Accepted: both tests
- These were gaps found during **requirements review** — the original test plan only covered the HTTP 400 path for RC-1, not the SSE `markOutbid()` path
- Renumbered auction store tests (Test 4 is now timeout, previous Test 4 became Test 5)

---

### BidForm — Stale Amount Blocks Submit

**Prompt:**
> During requirements review I noticed that when SSE raises the current bid above the user's typed amount, an `amountStaleWarning` is shown but the submit button stays enabled. Why allow the user to click if the amount is already invalid? Block the button when `amountStaleWarning` is true.

**Expected:**
A simple condition added to the submit button's disabled state.

**Got:**
Added `&& !this.amountStaleWarning` to the `canBid` getter — now when SSE raises `currentBid` above the typed amount, the button is disabled until the user updates their amount.

**Changes I made:**
- Accepted: the fix is minimal and correct
- This was caught during **requirements review**, not during initial implementation — the original BidForm prompt didn't explicitly specify what should happen to the button when the amount becomes stale
- The validation in `placeBid()` would have caught it anyway, but blocking the button earlier is better UX and removes a confusing flow

---

### Global Error Handler — Error Boundaries

**Prompt:**
> The task requires "no silent failures — all errors must be visible to the user or logged." After reviewing the code, I noticed there's no global ErrorHandler catching unhandled errors (e.g. SSE parsing failures, unexpected exceptions). Add a GlobalErrorHandler and register it in app.config.ts.

**Expected:**
A simple class that logs errors to the console.

**Got:**
`GlobalErrorHandler` implementing Angular's `ErrorHandler` interface, registered via `{ provide: ErrorHandler, useClass: GlobalErrorHandler }` in `app.config.ts`. Includes filtering for noise (ChunkLoadError, ExpressionChangedAfterItHasBeenChecked) and a note that in production this would forward to an error tracking service like Sentry.

**Changes I made:**
- Accepted: the implementation and noise filtering
- This was a **gap found during requirements review** — the original plan covered per-feature error handling (HTTP errors, SSE errors) but missed the global catch-all layer
- The **planning phase also missed this** — the architecture plan listed error handling per-service but never mentioned a global `ErrorHandler`. This should have been part of the initial plan.
- Lesson: always cross-check requirements explicitly against the implementation, not just against the plan. "No silent failures" is a cross-cutting concern that belongs in the architecture phase, not as a late fix.

---

## Reflections

**What worked well with AI assistance:**
- Race condition catalogue — the AI identified all 5 race conditions (RC-1 through RC-5) proactively, including edge cases I wouldn't have thought of alone (zombie connections, out-of-order SSE, stale form amount)
- Detailed explanations on request — asking "explain before we continue" on reconnect flow, backoff, and heartbeat helped me make informed decisions rather than blindly accepting code
- Architectural decisions were well-reasoned — BehaviorSubject over NgRx, `setAuctionStore()` for circular dependency, FIFO array over Set for deduplication

**What the AI got wrong that I had to fix:**
- 400 bid error was mapped to generic `error` state instead of `outbid` — caught during review, required a follow-up prompt
- `$index` used in `@for` track expression — not valid in Angular 17, caused compile error
- Triple `async pipe` subscription in app header — performance issue, fixed to single `*ngIf="... as status"`
- `urgencyChange` output missing from countdown timer — badge color wasn't updating in real time, required a fix
- No testing plan in the initial architecture — had to request it separately in a follow-up prompt
- No global `ErrorHandler` in the architecture plan — "no silent failures" is a cross-cutting requirement that was missed in planning and only caught during requirements review

**Most valuable prompts:**
The initial planning prompt with the SSE conditions highlighted and the explicit request for clarifying questions — it set the entire architecture and prevented wrong assumptions about NgRx, routing, and auth.

**Prompts I wish I had written differently:**
- Should have included "provide a full unit testing plan" in the first prompt — discovering this was missing only after implementation cost extra time
- Should have specified "validate all Angular 17 syntax before returning code" to catch `$index` and `@else if ... as x` issues earlier
- The BidForm prompt should have specified "disable the submit button when the typed amount becomes stale" — the AI added an `amountStaleWarning` display but didn't block submission, caught only during review
- The Unit Tests prompt should have specified "include the SSE path for RC-1 (markOutbid while in-flight)" — the AI only tested the HTTP 400 path, the SSE path was added in a follow-up after requirements review

**How prompts improved through iteration:**
Each gap found during requirements review became a more precise follow-up prompt. The pattern was: broad initial prompt → AI produces reasonable output → cross-check against requirements → identify gap → targeted follow-up prompt with exact specification. This iterative cycle produced better results than trying to write a perfect prompt upfront.

**Lesson for next time:**
Always structure the first prompt as: plan first + clarifying questions + testing plan included. Review all generated code before accepting — AI-generated code is a strong starting point but not guaranteed to be correct. Ask for explanations on complex parts to make informed decisions rather than treating AI output as a black box.

**Note on security and performance audits:**
Security and performance audits were not run as separate phases. Security is less relevant here since this is a mock frontend with no auth layer and no user input reaching a real database. Performance was addressed architecturally via `OnPush` change detection, `async pipe`, and lazy-loaded routes — rather than as a post-hoc audit phase.
