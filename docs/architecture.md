# Build 3 Architecture

This document describes the layered design for the Event Ticketing capstone,
the data model, and the booking life cycle state machine. It is a design
reference only — no source files are changed by this document.

## 1. Layered architecture

### Mermaid layer diagram

```mermaid
flowchart TD
    subgraph HTTP["HTTP layer (server + router)"]
        R[Routes / router]
    end
    subgraph SV["Service layer"]
        S[Services]
    end
    subgraph DL["Domain layer (rules + repositories)"]
        RULES[Business rules / state machine]
        REPO[Repositories / in-memory store]
    end

    R --> S
    S --> RULES
    S --> REPO
```

### What each layer may and may not do

**Routes (HTTP layer)**
- May: read the request method and path, parse URL params (`:id`), read the request body, call a service, and send an HTTP response (status code + JSON body).
- May not: contain business rules, touch the store directly, or decide whether a booking can be paid or cancelled.

**Services**
- May: orchestrate a use case by calling one or more domain rules and repositories, combine their results, and return data to the route.
- May not: handle HTTP specifics (request/return objects, status codes, headers), or call routes.

**Rules / state machine (domain logic)**
- May: receive plain data, enforce business rules (capacity, valid state transitions, refund policy), and return a result or throw a `DomainError`.
- May not: know about HTTP, call repositories directly, or call services.

**Repositories / store (data access)**
- May: read from and write to the in-memory `Map`s (events, tiers, bookings, users, waitlists).
- May not: enforce business rules, know about HTTP, or call services or routes.

### Why the boundaries are one-way

Dependencies only flow **downwards**: HTTP → Services → Domain → Store. A layer never calls a layer above it. This matters for maintainability because:

- **Business rules stay testable without a server.** Rules and repositories are plain functions with no `node:http` or Express dependencies, so you can run them in `node:test` without starting a server.
- **Changing the transport is cheap.** If you later swap `node:http` for a framework or add a CLI, only the route layer changes. The services and rules are untouched.
- **Bugs are easier to locate.** A wrong booking status is a domain-rule bug (look in rules), a missing header is an HTTP bug (look in routes). You never have to hunt through mixed concerns.
- **No circular dependencies.** Because arrows only point down, there is no cycle where a rule calls a service that calls the rule, which would make the code impossible to understand or test in isolation.

---

## 2. Data model

### Mermaid entity-relationship diagram

```mermaid
erDiagram
    USER ||--o{ EVENT : organizes
    USER ||--o{ BOOKING : makes
    EVENT ||--o{ TICKET_TIER : contains
    TICKET_TIER ||--o{ BOOKING : sells

    USER {
        string id PK
        string name
        string email
        string role "organizer | attendee | staff"
    }

    EVENT {
        string id PK
        string title
        string city
        string venue
        string startsAt
        string organizerId FK
        string status "draft | published"
    }

    TICKET_TIER {
        string id PK
        string eventId FK
        string name
        int priceCents
        int capacity
        int sold
    }

    BOOKING {
        string id PK
        string reference
        string tierId FK
        string userId FK
        int quantity
        string status "pending | paid | cancelled | refunded | checked_in"
    }
```

### How the entities relate (plain English)

- **Users** are people with a role (`organizer`, `attendee`, or `staff`). An organizer creates and publishes events; an attendee books tickets; staff scan tickets at the door.
- **Events** belong to one organizer (a user). An event starts as `draft` and can be `published`. It has a title, city, venue, and start time.
- **Ticket tiers** belong to one event. A tier has a name, price in whole cents, total capacity, and how many seats are sold so far.
- **Bookings** belong to one user and one ticket tier. A booking has a reference code, a quantity, and a life-cycle status (`pending`, `paid`, `cancelled`, `refunded`, `checked_in`).

---

## 3. Booking life cycle (state machine)

### Mermaid state diagram

```mermaid
stateDiagram-v2
    [*] --> pending
    pending --> paid : pay
    pending --> cancelled : cancel
    paid --> checked_in : check in
    paid --> refunded : refund
    paid --> cancelled : cancel
    cancelled --> [*]
    refunded --> [*]
    checked_in --> [*]
```

### Allowed transitions (table)

| From | To | Action |
|------|-----|--------|
| pending | paid | pay for the booking |
| pending | cancelled | cancel before paying |
| paid | checked_in | staff scans the ticket at the door |
| paid | refunded | attendee cancels within the refund policy |
| paid | cancelled | cancel after paying |
| cancelled | — | final state, nothing leaves |
| refunded | — | final state, nothing leaves |
| checked_in | — | final state, nothing leaves |

### Illegal transitions (examples that must be refused)

- `paid → paid` (paying twice)
- `cancelled → paid` (re-activating a cancelled booking)
- `refunded → checked_in` (checking in a refunded ticket)
- `checked_in → any` (a checked-in booking is final)
- `cancelled → any`, `refunded → any`, `checked_in → any` (all final states are terminal)

The state machine will be implemented in `src/domain/bookingStateMachine.js` as pure data plus `canTransition(from, to)` and `assertTransition(from, to)`. An illegal move throws a `DomainError` with code `INVALID_TRANSITION`.

---

## 4. How a request flows through the layers (example)

1. An HTTP `POST /api/bookings` arrives at the **router**.
2. The router extracts method + path and calls the **bookings service**.
3. The service calls the **capacity rule** (domain) to check seats left, and the **state machine** (domain) to confirm `pending → paid` is allowed.
4. The service calls the **repository** (store) to write the booking and reduce the tier's `sold` count.
5. The service returns the result to the router, which sends a JSON response.

At no point does the router touch the store, and at no point does a domain rule know an HTTP request exists.

---

## 5. Constraints carried into Build 3

- Plain JavaScript, ES modules, Node 22.13+, no outside packages.
- `node:http` only for the server — no frameworks.
- Every error has the same shape: `{"error": {"code", "message"}}`.
- A stack trace must never reach the client.
- Business rules do not live in route handlers.
- The port comes from the `PORT` environment variable, default `3000`.
