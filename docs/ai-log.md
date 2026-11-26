# AI log

Every time you give an AI tool a significant prompt, add an entry. Three lines each.
"Nothing was wrong" is allowed, but it is rarely true. Your instructor will read this.

## Build 1

### Prompt 1: Building the Build 1 domain core step-by-step

- **What I asked:** Help me learn to build the domain core for Build 1 based on docs/build-1.md, including custom errors, secure IDs, a linked-list queue, and an inventory store using Maps, written with arrow functions.
- **What came back:** Provided code files for errors.js, ids.js, waitlistQueue.js, inventory.js, and the demo/benchmark scripts.
- **What was wrong (or "nothing"):** A few adjustments were needed:
  1. Hit an initial ES module missing file error (`errors.js`) during the demo run, which was resolved by verifying file structure.
  2. Adjusted event status from a boolean (`published: false`) to a string (`status: 'draft'`) to match tutor specifications.
  3. Deeply reviewed and analyzed the modulo math logic (`bytes[i] % chars.length`) in `ids.js` and how the manual `store` object injection works across all inventory functions to ensure I fully owned the logic instead of treating it like a black box.

## Build 2

### Prompt 1: Build 2 prompt (docs/build-2.md)

- **What I asked:** We are building Build 2 of the Event Ticketing capstone, in plain JavaScript
  (ES modules, Node 22.13 or newer, no outside packages). Read README.md,
  docs/user-stories.md, docs/build-2.md and everything in src/domain/ before you write
  anything.

CRITICAL INSTRUCTION FOR THIS STEP: Do not write all files at once. We are going
file-by-file so I can learn deeply as i am junior. For this first step, write ONLY src/domain/sorting.js. use arrow functions always.

Implement:

1. src/domain/sorting.js: export function mergeSort(items, compare).
   - Write the merge sort yourself from scratch. Do NOT call Array.prototype.sort.
   - It must be stable (equal items keep their original order).
   - It must return a NEW array, and it must never modify the input array.

When you provide the code, break down every single line and explain how the
recursion, array splitting, and stable merging work behind the hood in plain English.

- **What came back:** Provided a recursive merge sort implementation utilizing a helper `merge` function that handles stability by prioritizing the left array on equal comparisons.
- **What was wrong (or "nothing"):** Nothing was wrong with the logic; verified that `.slice()` is used everywhere to guarantee the original input array is never mutated and that a brand-new array is returned.

### Prompt 2:

- **What I asked:**We are continuing Build 2 of the Event Ticketing capstone.

For this second step, write ONLY the updates for src/domain/inventory.js:

1. publishEvent(store, eventId)
   - Publishing an event with no ticket tiers must throw an INVALID_STATE error (using our custom DomainError from error.js).
   - Updates the event status to published.
2. listEventSummaries(store, { publishedOnly = true })
   - Returns summaries of events.
   - When publishedOnly is true (default), draft events are hidden from the public list.
   - Must return a new array / mapped summaries so the original store state is never mutated.

Explain the implementation clearly line by line in plain English. Do not write the search or test files yet.

- **What came back:** Provided the two functions leveraging `Array.from()`, `.some()`, `.filter()`, and `.map()` to generate safe event summaries and enforce publishing validation rules.
- **What was wrong (or "nothing"):** Nothing was wrong; verified with a test script that draft filtering, tier checks, and error handling (`NOT_FOUND`, `INVALID_STATE`) behave correctly without mutating the store.

### Prompt 3:

- **What I asked:**We are continuing Build 2 of the Event Ticketing capstone.

For this third step, write ONLY src/domain/eventSearch.js:

- Pure functions only (events in, new list out). Import mergeSort from ./sorting.js and DomainError from ./error.js.
- filterEvents(summaries, { q, city, from, to, maxPriceCents, onlyAvailable })
  - q matches title or venue, ignoring case.
  - city matches exactly, ignoring case.
  - from and to are inclusive, and a date-only 'to' includes that whole day.
  - maxPriceCents compares with the cheapest tier. Events with no tiers are left out of price filters.
  - A bad date or a price that is not a whole number is a VALIDATION error.
- sortEvents(summaries, sortBy)
  - sortBy is 'date' (earliest first), 'price' (cheapest first, no price last) or 'availability' (most seats left first).
  - Always break ties by title (alphabetical), then id. Use your mergeSort.
  - An unknown sortBy is a VALIDATION error.
- searchEvents(summaries, criteria, sortBy) = filter, then sort.
- Ensure the original input summaries array is never mutated.

Explain the implementation clearly line by line in plain English. Do not write the test files yet.

- **What came back:** Implemented `filterEvents`, `sortEvents`, and `searchEvents` along with helper functions for date parsing and comparison logic (`date`, `price`, `availability`) with tie-breaking by title and id.

- **What was wrong (or "nothing"):** Nothing was wrong with the test output; I asked to clarify how comparator return values (`-1` vs `1`) control ascending vs. descending placement so I clearly understand the ordering logic.

### Prompt 4:

- **What I asked:**We are finishing Build 2 of the Event Ticketing capstone.

For this final step, write ONLY the automated test files in test/ (using node:test and node:assert/strict) and update package.json to add the "npm test" script.

Make sure the tests cover:

- Every acceptance criterion for S02, S03, S05, and S06 in docs/build-2.md.
- Every S04 publishing criterion written in docs/build-2.md (such as publishing a draft event with tiers, and rejecting publishing an event with no tiers with INVALID_STATE).
- The original list is unchanged after filtering and sorting.
- The sort is stable (equal items preserve original relative order).
- Empty lists are handled cleanly.
- Every error code (such as VALIDATION, NOT_FOUND, INVALID_STATE, SOLD_OUT) is tested.

Explain the test structure and how node:test runs them clearly in plain English. Do not modify any files in src/domain/.

- **What came back:** Created `test/sorting-test.js`, `test/inventory-test.js`, and `test/eventSearch-test.js`, updated `package.json` with `"npm test"`, and verified all 47 tests pass.

- **What was wrong (or "nothing"):** The agent noted two existing `src/domain/` validation gaps relative to the acceptance criteria—invalid date string checks in `createEvent` (S02) and whole-number checks on `priceCents` in `addTier` (S03)—which remain uncovered until `src/domain/` is updated.Which I have also fixed and all my test still passes.

## Build 3

### Prompt 1: Build 3 prompt (docs/build-3.md)

- **What I asked:** We are building Build 3 of the Event Ticketing capstone, in plain JavaScript
  (ES modules, Node 22.13 or newer, no outside packages). Read README.md,
  docs/user-stories.md, docs/build-3.md and everything in src/domain/ before you
  write anything. Do not change what already works.

CRITICAL INSTRUCTION FOR THIS STEP: Do not write all files at once. We are going
step-by-step so I can learn the architecture and "why" deeply. For this first
step, write ONLY docs/architecture.md. Do not write bookingStateMachine.js,
router.js, app.js, server.js, config.js, or tests yet.

In docs/architecture.md, include:

1. Three Mermaid diagrams:
   - Layers: routes call services, services call rules and repositories,
     nothing calls upwards.
   - Data model: events, ticket tiers, bookings, and users (and how they relate).
   - Booking life cycle: states pending, paid, cancelled, refunded, and
     checked_in, with allowed transitions (pending -> paid or cancelled;
     paid -> checked_in, refunded, or cancelled; cancelled, refunded, and
     checked_in are final).
2. Under

- **What came back:** Created `docs/architecture.md` with flowchart, ER, and state diagrams along with clear contracts for routes, services, rules/state machine, and repositories/store.
- **What was wrong (or "nothing"):** Nothing was wrong; no existing source or test files were modified.

### Prompt 2: Build 3 prompt (docs/build-3.md)

- **What I asked:** We are continuing Build 3 of the Event Ticketing capstone, in plain JavaScript
  (ES modules, Node 22.13 or newer, no outside packages). Read docs/architecture.md
  and src/domain/error.js before writing anything. Do not change existing files.

CRITICAL INSTRUCTION FOR THIS STEP: Write ONLY src/domain/bookingStateMachine.js.
Do not write router.js, app.js, server.js, config.js, package.json updates, or
tests yet.

Requirements for src/domain/bookingStateMachine.js:

- Represent the states pending, paid, cancelled, refunded, and checked_in as
  explicit data (not scattered if/else chains).
- Allowed transitions:
  - pending -> paid or cancelled
  - paid -> checked_in, refunded, or cancelled
  - cancelled, refunded, and checked_in are final states (no outgoing moves).
- Export canTransition(fromState, toState) returning a boolean.
- Export assertTransition(fromState, toState) returning true/void when valid,
  or throwing DomainError with code INVALID_TRANSITION when invalid (including
  unknown states or final states).

Explain the data structure and why modeling transitions as data beats nested
conditionals in plain English.

- **What came back:** Created `STATES` and `TRANSITIONS` frozen with `Object.freeze` along with `canTransition` and `assertTransition`, and verified allowed, disallowed, final-state, and unknown-state cases.
- **What was wrong (or "nothing"):** Nothing was wrong; inline checks confirmed expected booleans and `INVALID_TRANSITION` errors.

### Prompt 3: Build 3 prompt (docs/build-3.md)

- **What I asked:** We are continuing Build 3 of the Event Ticketing capstone, in plain JavaScript
  (ES modules, Node 22.13 or newer, no outside packages). Read docs/architecture.md
  and docs/build-3.md before writing anything. Do not change existing domain files.

CRITICAL INSTRUCTION FOR THIS STEP: Write ONLY src/http/router.js and
src/http/app.js. Do not write src/server.js, src/config.js, package.json
updates, or tests yet.

Requirements for src/http/router.js and src/http/app.js (built on node:http only):

- A tiny router matching HTTP method + path, supporting :params (like /api/events/:id).
- GET /health returns status 200 with {"status":"ok"}.
- Unknown /api paths return JSON 404.
- Malformed JSON request bodies return JSON 400.
- Every JSON error has the exact shape {"error":{"code","message"}} and never
  exposes a stack trace to the client.
- Serve static files from public/ safely, preventing any path traversal from
  escaping the public/ directory.
- Keep business rules out of route handlers.

Explain how route matching, JSON body parsing, error formatting, and path
traversal protection work in plain English.

- **What came back:** Created `router.js` (using regex route matching) and `app.js` (with stream JSON parsing, error helpers, and `path.resolve` traversal guards).

- **What was wrong (or "nothing"):** The raw `node:http` boilerplate and regex/helper structure felt unfamiliar compared to Express and slightly over-fragmented; worth simplifying if segment matching or cleaner helpers are easier to read while keeping all security and error guarantees.

### Prompt 4: Build 3 prompt (docs/build-3.md)

- **What I asked:** Refactor ONLY src/http/router.js and src/http/app.js using plain JavaScript
  (ES modules, Node 22.13+, node:http only, no external packages). Keep them
  clean, readable, and easy to follow without over-fragmented helpers.

Requirements:

1. In src/http/router.js:
   - Match routes by splitting paths into segments (e.g. "/api/events/:id" ->
     ["api", "events", ":id"]) instead of building regex strings.
   - Any segment starting with ":" captures that part into params (e.g.
     params.id).
   - Keep method + path matching clear and straightforward.

2. In src/http/app.js:
   - Keep GET /health returning 200 with {"status":"ok"}.
   - Keep malformed JSON returning 400 and unknown /api routes returning 404.
   - Format every error consistently as {"error":{"code","message"}} and never
     send stack traces to the client.
   - Serve static files from public/ and block any path that resolves outside
     the public/ folder (so ".." or encoded tricks cannot escape public/).
   - Keep business rules out of route handlers.

Explain the segment-matching logic, error responses, and the public/ folder
guard in plain, everyday English.

- **What came back:** Replaced regex route building with path-segment matching (`splitPath`) in `router.js` and kept consistent error responses, JSON error codes, and `public/` path-resolution checks in `app.js`.

- **What was wrong (or "nothing"):** Nothing broke in functionality, and segment matching is much easier to read than regex; clarified resolved file paths and when folder-escape checks apply in real projects.

### Prompt 5: Build 3 prompt (docs/build-3.md)

- **What I asked:**We are continuing Build 3 of the Event Ticketing capstone, in plain JavaScript
  (ES modules, Node 22.13 or newer, node:http only, no outside packages). Read
  docs/architecture.md, docs/build-3.md, and src/http/app.js before writing
  anything. Do not change existing domain or http files.

CRITICAL INSTRUCTION FOR THIS STEP: Write ONLY src/config.js, src/server.js,
and add the "start" script to package.json. Do not write tests yet.

Requirements:

1. src/config.js:
   - Read process.env.PORT and default to 3000 when unset or empty.
   - Export config cleanly (for example, { port }).
2. src/server.js:
   - Import the request handler/app from src/http/app.js and port config from
     src/config.js.
   - Start an HTTP server using node:http listening on the configured port.
   - Log a clear message when listening and handle startup errors cleanly
     without leaking stack traces as HTTP responses.
3. package.json:
   - Add a "start" script ("node src/server.js") while keeping existing scripts
     like "test".

Explain how config.js, server.js, and app.js fit together in plain English.

- **What came back:** Created `src/config.js` exporting `{ port }`, `src/server.js` creating the `node:http` server with `createApp().handleRequest` and clean startup error logging, and updated `package.json` with `"start"`.

- **What was wrong (or "nothing"):** Nothing was wrong; verified `/health` (`200`), unknown `/api` path (`404`), and malformed JSON (`400`) all return the expected JSON shapes.

### Prompt 6: Build 3 prompt (docs/build-3.md)

- **What I asked:** We are finishing Build 3 of the Event Ticketing capstone, in plain JavaScript
  (ES modules, Node 22.13 or newer, node:test and node:assert/strict, no
  outside packages). Read docs/architecture.md, docs/build-3.md,
  src/domain/bookingStateMachine.js, src/http/router.js, and src/http/app.js
  before writing anything. Do not change existing source files unless needed.

CRITICAL INSTRUCTION FOR THIS STEP: Write ONLY test files for Build 3 (and do
not modify src/ or docs/).

Requirements for the tests:

1. Test every allowed transition and every illegal transition in
   src/domain/bookingStateMachine.js (including final states cancelled,
   refunded, checked_in and unknown states), verifying both canTransition and
   assertTransition (expecting DomainError with code INVALID_TRANSITION).
2. Test src/http/router.js for exact method + path matching, :params
   extraction (like /api/events/:id), and non-matching routes returning null.
3. Start a real HTTP server using createApp().handleRequest on an ephemeral
   port (port 0) and make a real HTTP request to GET /health, asserting status
   200 and body {"status":"ok"} (and also checking clean JSON 400/404 error
   shapes without stack traces if helpful).

Keep the tests clear, self-contained, and runnable via npm test.

- **What came back:**Added `test/bookingStateMachine-test.js`, `test/http-router-test.js`, and `test/http-app-test.js` using `node:test` and `node:assert/strict`; all 112 tests across 16 suites pass via `npm test`.

- **What was wrong (or "nothing"):** Nothing was wrong; existing Build 2 tests and new Build 3 tests all passed with zero failures.
