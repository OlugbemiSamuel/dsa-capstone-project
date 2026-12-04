# Build 4 API Examples

Practical `curl` examples for the in-memory REST API, in the order you would
normally use them: **create event → add tier → publish → search → book → pay →
cancel**. All amounts are **whole cents (kobo)** — never decimals.

## Before you start

Start the server from the project root:

```powershell
npm start
```

You should see `Server listening on port 3000`. Keep that terminal open.
Every example below talks to `http://localhost:3000`.

Check it is alive:

```powershell
curl.exe http://localhost:3000/health
```

Response: `{"status":"ok"}`

> **Windows note:** in PowerShell, `curl` is an alias for `Invoke-WebRequest`
> and does not behave like real curl. Use **`curl.exe`** as shown, or replace a
> command with `Invoke-RestMethod` if you prefer native PowerShell.
> The `-d` JSON bodies below are single-quoted so PowerShell passes the quotes
> through unchanged.

> **Identity note:** until Build 7 adds login, the caller is identified by the
> `x-user-id` header. `org1` is the organizer; `user1` is the attendee. Booking,
> paying and cancelling all require this header.

---

## 1. Create an event (S02)

```powershell
curl.exe -X POST http://localhost:3000/api/events `
  -H "Content-Type: application/json" `
  -H "x-user-id: org1" `
  -d '{"title":"Lagos Tech Meetup","city":"Lagos","venue":"Tech Hub","startsAt":"2026-12-05T17:00:00"}'
```

`201 Created` — copy the `id` from the response. It is the **event id** used in
the next steps (it is a UUID, different on every run):

```json
{"id":"3f1c...","title":"Lagos Tech Meetup","city":"Lagos","venue":"Tech Hub","startsAt":"2026-12-05T17:00:00","organizerId":"org1","status":"draft"}
```

The event starts as a `draft`, so it is not public yet.

---

## 2. Add a ticket tier (S03)

Replace `<EVENT_ID>` with the id from step 1. Price is **500000 kobo** (5000
naira) — whole cents.

```powershell
curl.exe -X POST http://localhost:3000/api/events/<EVENT_ID>/tiers `
  -H "Content-Type: application/json" `
  -H "x-user-id: org1" `
  -d '{"name":"General","priceCents":500000,"capacity":10}'
```

`201 Created` — copy the tier `id` (the **tier id**):

```json
{"id":"9a2d...","eventId":"<EVENT_ID>","name":"General","priceCents":500000,"capacity":10,"sold":0}
```

---

## 3. Publish the event (S04)

```powershell
curl.exe -X POST http://localhost:3000/api/events/<EVENT_ID>/publish `
  -H "x-user-id: org1"
```

`200 OK` — the status is now `published`, so the event appears in public
search:

```json
{"id":"<EVENT_ID>","title":"Lagos Tech Meetup",...,"status":"published"}
```

You can put it back to draft with the matching unpublish call:

```powershell
curl.exe -X POST http://localhost:3000/api/events/<EVENT_ID>/unpublish `
  -H "x-user-id: org1"
```

---

## 4. Search, filter and sort events (S05)

Published events only. Available query parameters: `q`, `city`, `from`, `to`,
`maxPriceCents`, `onlyAvailable=true`, and `sort` (`date`, `price`,
`availability`).

Everything, sorted by date (the default when `sort` is omitted):

```powershell
curl.exe "http://localhost:3000/api/events?sort=date"
```

Search text (matches title or venue, ignoring case) and filter by city:

```powershell
curl.exe "http://localhost:3000/api/events?q=tech&city=lagos&sort=price"
```

Maximum price (whole cents) with only events that still have seats:

```powershell
curl.exe "http://localhost:3000/api/events?maxPriceCents=500000&onlyAvailable=true&sort=price"
```

`200 OK` returns an array of summaries with `cheapestPriceCents` and
`seatsLeft`.

---

## 5. Book tickets (S06)

Use the **tier id** from step 2. The attendee is `user1`.

```powershell
curl.exe -X POST http://localhost:3000/api/bookings `
  -H "Content-Type: application/json" `
  -H "x-user-id: user1" `
  -d '{"tierId":"<TIER_ID>","quantity":2}'
```

`201 Created` — copy the `reference` (an 8-character code such as `MF8S383C`).
The booking starts as `pending` and seats are reserved:

```json
{"id":"...","reference":"MF8S383C","tierId":"<TIER_ID>","userId":"user1","quantity":2,"status":"pending"}
```

---

## 6. Pay for the booking (S07)

### 6a. Declined card (leaves the booking pending)

Send `"decline":true` to simulate a declined mock card. No card number is
ever sent or inspected.

```powershell
curl.exe -X POST http://localhost:3000/api/bookings/<REFERENCE>/pay `
  -H "Content-Type: application/json" `
  -H "x-user-id: user1" `
  -d '{"decline":true}'
```

`402 Payment Required`:

```json
{"error":{"code":"PAYMENT_DECLINED","message":"The mock payment was declined"}}
```

The booking is **still pending** — you can retry. (You can also decline with
`?decline=true` in the URL instead of a body.)

### 6b. Successful payment

```powershell
curl.exe -X POST http://localhost:3000/api/bookings/<REFERENCE>/pay `
  -H "x-user-id: user1"
```

`200 OK` — the booking is now `paid`, and the reference is shown with the
payment details. The amount charged is `priceCents × quantity` =
`500000 × 2 = 1000000` kobo:

```json
{"id":"...","reference":"<REFERENCE>","quantity":2,"status":"paid","payment":{"transactionId":"...","amountCents":1000000,"chargedAt":"..."}}
```

---

## 7. Cancel an unpaid booking

Cancelling is only allowed for **unpaid** bookings, so first make a second
booking, then cancel it. Use a fresh reference from this new booking:

```powershell
curl.exe -X POST http://localhost:3000/api/bookings `
  -H "Content-Type: application/json" `
  -H "x-user-id: user1" `
  -d '{"tierId":"<TIER_ID>","quantity":1}'
```

Then cancel that booking (only the person who made it may cancel):

```powershell
curl.exe -X POST http://localhost:3000/api/bookings/<SECOND_REFERENCE>/cancel `
  -H "x-user-id: user1"
```

`200 OK` — the booking is `cancelled` and its seat is released back to the
tier:

```json
{"id":"...","reference":"<SECOND_REFERENCE>","quantity":1,"status":"cancelled"}
```

---

## Key error responses

Every error uses the same shape: `{"error":{"code","message"}}`. No stack
trace is ever returned.

| Situation | Status | Response |
|-----------|--------|----------|
| Declined card | 402 | `{"error":{"code":"PAYMENT_DECLINED","message":"The mock payment was declined"}}` |
| Wrong caller pays/cancels | 403 | `{"error":{"code":"FORBIDDEN","message":"Only the booking owner can pay for this booking"}}` |
| Pay a booking twice | 409 | `{"error":{"code":"INVALID_TRANSITION","message":"Cannot move a booking from paid to paid"}}` |
| Cancel a paid booking | 409 | `{"error":{"code":"INVALID_TRANSITION","message":"Only unpaid bookings can be cancelled here"}}` |
| Publish with no tiers | 409 | `{"error":{"code":"INVALID_STATE","message":"Cannot publish an event with no ticket tiers"}}` |
| Book more seats than left | 409 | `{"error":{"code":"SOLD_OUT","message":"Not enough seats left in this tier"}}` |
| Missing `x-user-id` | 400 | `{"error":{"code":"VALIDATION","message":"x-user-id header is required"}}` |
| Malformed JSON body | 400 | `{"error":{"code":"VALIDATION","message":"Invalid JSON body"}}` |
| Bad date / price / sort | 400 | `{"error":{"code":"VALIDATION","message":"..."}}` |
| Unknown API path | 404 | `{"error":{"code":"NOT_FOUND","message":"API path not found"}}` |

Example — a different user tries to pay `user1`'s booking:

```powershell
curl.exe -X POST http://localhost:3000/api/bookings/<REFERENCE>/pay `
  -H "x-user-id: someone-else"
```

```json
{"error":{"code":"FORBIDDEN","message":"Only the booking owner can pay for this booking"}}
```

---

## Testing the flow end to end (plain English)

1. **Start the server** with `npm start` in a terminal and leave it running.
2. **Check health** with the `/health` call. If you get `{"status":"ok"}`, the
   API is ready.
3. **Work down this file in order.** Each step produces a value the next step
   needs: the create response gives you an **event id**, the tier response gives
   you a **tier id**, and the booking response gives you a **reference code**.
   Copy those values into the `<EVENT_ID>`, `<TIER_ID>` and `<REFERENCE>`
   placeholders.
4. **Confirm the state changes** as you go: the event moves `draft → published`
   (steps 1 and 3), the search in step 4 should now list it, and the booking
   moves `pending → paid` (steps 5 and 6).
5. **Try the failure cases** deliberately: a declined payment, a second payment,
   and a wrong `x-user-id`. Check that the HTTP status and the `error.code`
   match the table above, and that the booking stays `pending` after a decline.
6. **Finish with a fresh booking to cancel** (step 7), because a booking that
   is already `paid` cannot be cancelled in Build 4.

Because the data lives only in memory, **restarting `npm start` wipes
everything**. Start again from step 1 each time you restart the server.

### Optional: capture ids automatically in PowerShell

Instead of copying ids by hand, you can store responses in variables:

```powershell
$event = curl.exe -X POST http://localhost:3000/api/events `
  -H "Content-Type: application/json" -H "x-user-id: org1" `
  -d '{"title":"Lagos Tech Meetup","city":"Lagos","venue":"Tech Hub","startsAt":"2026-12-05T17:00:00"}' | ConvertFrom-Json

$tier = curl.exe -X POST "http://localhost:3000/api/events/$($event.id)/tiers" `
  -H "Content-Type: application/json" -H "x-user-id: org1" `
  -d '{"name":"General","priceCents":500000,"capacity":10}' | ConvertFrom-Json

$booking = curl.exe -X POST http://localhost:3000/api/bookings `
  -H "Content-Type: application/json" -H "x-user-id: user1" `
  -d "{`"tierId`":`"$($tier.id)`",`"quantity`":2}" | ConvertFrom-Json

curl.exe -X POST "http://localhost:3000/api/bookings/$($booking.reference)/pay" `
  -H "x-user-id: user1"
```

`$($event.id)` and `$($tier.id)` insert the captured values into the URL or
JSON body.
