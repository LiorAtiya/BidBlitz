# PROMPTS.md — AI Prompt Log

> All AI interactions used during development of BidBlitz must be documented here.
> Format: Prompt → What I expected → What I got → What I changed.

---

## Format Template

```
### [Topic] — [Date]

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

### Full Architecture Plan — 2026-03-26

**Prompt:**
> Read the BidBlitz interview task and create a detailed implementation plan for an Angular + Node.js mock server architecture. Focus on separation of concerns: API layer, SSE event handling, state management, and component rendering. Include folder structure, module architecture, state management approach, and testing plan.

**Expected:**
A high-level overview of layers and file structure.

**Got:**
An extremely detailed plan covering: 4-layer architecture (API / SSE / State / Components), complete folder structure with rationale for each file, service responsibility matrix, component responsibility matrix, BehaviorSubject store pattern with state shapes, all 5 race conditions catalogued with detection points and handling strategies, 14-test testing plan, README structure. The plan also explained WHY BehaviorSubject was chosen over NgRx.

**Changes I made:**
- Accepted: overall 4-layer architecture, store pattern, race condition catalogue, OnPush strategy
- Accepted: deduplication via Set capped at 500 entries with FIFO eviction
- Accepted: exponential backoff delays [1000, 2000, 4000, 8000, 16000, 30000]ms
- Modified: merged `auction-exists.guard.ts` into the detail component resolver instead — less boilerplate for a single-page detail view
- Rejected: `APP_INITIALIZER` for SSE connect — decided to connect in `AppComponent.ngOnInit()` instead for simpler lifecycle control and easier testing

---

## Development Phase

*(Add entries here as you develop each feature)*

---

### SSE Service Implementation — [Date]

**Prompt:**
> [your prompt here]

**Expected:**
[...]

**Got:**
[...]

**Changes I made:**
[...]

---

### Auction Store — Duplicate Event Deduplication — [Date]

**Prompt:**
> [your prompt here]

**Expected:**
[...]

**Got:**
[...]

**Changes I made:**
[...]

---

### BidForm Component — Race Condition UI States — [Date]

**Prompt:**
> [your prompt here]

**Expected:**
[...]

**Got:**
[...]

**Changes I made:**
[...]

---

### Unit Tests — [Date]

**Prompt:**
> [your prompt here]

**Expected:**
[...]

**Got:**
[...]

**Changes I made:**
[...]

---

## Reflections

*(Fill in after completing the task)*

**What worked well with AI assistance:**
-

**What the AI got wrong that I had to fix:**
-

**Most valuable prompts:**
-

**Prompts I wish I had written differently:**
-

**Lesson for next time:**
-
