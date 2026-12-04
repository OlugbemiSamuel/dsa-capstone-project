// Build 4 API tests: full end-to-end flow through the real HTTP server.
// The server listens on an ephemeral port (0) and is closed after each test.

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import * as http from "node:http";
import { createApp } from "../src/http/app.js";

// Makes a real HTTP request and returns { statusCode, headers, body }.
const request = (server, opts, body = null) => {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: "localhost",
      port: server.address().port,
      path: opts.path,
      method: opts.method,
      headers: opts.headers || {},
    };

    const clientReq = http.request(options, (res) => {
      let data = "";
      res.on("data", (chunk) => {
        data += chunk;
      });
      res.on("end", () => {
        resolve({
          statusCode: res.statusCode,
          headers: res.headers,
          body: data,
        });
      });
    });
    clientReq.on("error", reject);

    if (body !== null) {
      clientReq.write(body);
    }
    clientReq.end();
  });
};

// Sends a JSON body, setting the content-type header automatically.
const jsonRequest = (server, method, path, payload, headers = {}) => {
  return request(
    server,
    { method, path, headers: { "content-type": "application/json", ...headers } },
    JSON.stringify(payload),
  );
};

// Parses a JSON response body into an object.
const parse = (res) => JSON.parse(res.body);

// Asserts a consistent error shape with no stack trace.
const assertErrorShape = (res, statusCode, code) => {
  assert.strictEqual(res.statusCode, statusCode);
  assert.strictEqual(res.headers["content-type"], "application/json");
  const parsed = parse(res);
  assert.deepStrictEqual(Object.keys(parsed), ["error"]);
  assert.strictEqual(parsed.error.code, code);
  assert.strictEqual(typeof parsed.error.message, "string");
  assert.strictEqual(parsed.error.stack, undefined);
  // A stack trace contains frames like "at function (file:line:col)".
  assert.strictEqual(/at\s+\S+\s+\(/.test(res.body), false);
  return parsed;
};

// Starts a fresh app/server for a test.
const startServer = async () => {
  const { handleRequest } = createApp();
  const server = http.createServer(handleRequest);
  await new Promise((resolve) => server.listen(0, resolve));
  return server;
};

// Creates and publishes an event with one tier, returning their ids.
const createPublishedEvent = async (server, { capacity = 10 } = {}) => {
  const event = parse(
    await jsonRequest(
      server,
      "POST",
      "/api/events",
      {
        title: "Lagos Tech Meetup",
        city: "Lagos",
        venue: "Tech Hub",
        startsAt: "2026-12-05T17:00:00",
      },
      { "x-user-id": "org1" },
    ),
  );

  const tier = parse(
    await jsonRequest(
      server,
      "POST",
      `/api/events/${event.id}/tiers`,
      { name: "General", priceCents: 500000, capacity },
      { "x-user-id": "org1" },
    ),
  );

  const published = parse(
    await request(server, {
      method: "POST",
      path: `/api/events/${event.id}/publish`,
      headers: { "x-user-id": "org1" },
    }),
  );

  return { event: published, tier };
};

describe("Build 4 API - event flow", () => {
  it("creates an event as a draft with the organizer from x-user-id (S02)", async () => {
    const server = await startServer();
    try {
      const res = await jsonRequest(
        server,
        "POST",
        "/api/events",
        {
          title: "Lagos Tech Meetup",
          city: "Lagos",
          venue: "Tech Hub",
          startsAt: "2026-12-05T17:00:00",
        },
        { "x-user-id": "org1" },
      );

      assert.strictEqual(res.statusCode, 201);
      const event = parse(res);
      assert.ok(event.id);
      assert.strictEqual(event.title, "Lagos Tech Meetup");
      assert.strictEqual(event.status, "draft");
      assert.strictEqual(event.organizerId, "org1");
    } finally {
      server.close();
    }
  });

  it("adds a tier with a whole-cent price and zero sold (S03)", async () => {
    const server = await startServer();
    try {
      // Create an event but do not publish it.
      const event = parse(
        await jsonRequest(
          server,
          "POST",
          "/api/events",
          {
            title: "Draft Event",
            city: "Abuja",
            startsAt: "2026-12-06T10:00:00",
          },
          { "x-user-id": "org1" },
        ),
      );

      const res = await jsonRequest(
        server,
        "POST",
        `/api/events/${event.id}/tiers`,
        { name: "General", priceCents: 500000, capacity: 10 },
        { "x-user-id": "org1" },
      );

      assert.strictEqual(res.statusCode, 201);
      const tier = parse(res);
      assert.strictEqual(tier.priceCents, 500000);
      assert.strictEqual(tier.capacity, 10);
      assert.strictEqual(tier.sold, 0);
      assert.strictEqual(tier.eventId, event.id);
    } finally {
      server.close();
    }
  });

  it("publishes an event with tiers, moving it to published (S04)", async () => {
    const server = await startServer();
    try {
      const { event } = await createPublishedEvent(server);
      assert.strictEqual(event.status, "published");
    } finally {
      server.close();
    }
  });

  it("refuses to publish an event with no tiers (S04 error)", async () => {
    const server = await startServer();
    try {
      const event = parse(
        await jsonRequest(
          server,
          "POST",
          "/api/events",
          { title: "No Tier Event", city: "Lagos", startsAt: "2026-12-07T10:00:00" },
          { "x-user-id": "org1" },
        ),
      );

      const res = await request(server, {
        method: "POST",
        path: `/api/events/${event.id}/publish`,
        headers: { "x-user-id": "org1" },
      });
      assertErrorShape(res, 409, "INVALID_STATE");
    } finally {
      server.close();
    }
  });

  it("unpublishes an event back to draft (S04)", async () => {
    const server = await startServer();
    try {
      const { event } = await createPublishedEvent(server);
      const res = await request(server, {
        method: "POST",
        path: `/api/events/${event.id}/unpublish`,
        headers: { "x-user-id": "org1" },
      });
      assert.strictEqual(res.statusCode, 200);
      assert.strictEqual(parse(res).status, "draft");
    } finally {
      server.close();
    }
  });

  it("searches, filters and sorts published events (S05)", async () => {
    const server = await startServer();
    try {
      const { event } = await createPublishedEvent(server);

      // A draft event should be hidden from the public list.
      await jsonRequest(
        server,
        "POST",
        "/api/events",
        { title: "Hidden Draft", city: "Lagos", startsAt: "2026-12-08T10:00:00" },
        { "x-user-id": "org1" },
      );

      const all = parse(await request(server, { method: "GET", path: "/api/events" }));
      assert.strictEqual(all.length, 1);
      assert.strictEqual(all[0].id, event.id);
      assert.strictEqual(all[0].cheapestPriceCents, 500000);
      assert.strictEqual(all[0].seatsLeft, 10);

      // q matches title, ignoring case.
      const byQ = parse(
        await request(server, { method: "GET", path: "/api/events?q=TECH&sort=date" }),
      );
      assert.strictEqual(byQ.length, 1);
      assert.strictEqual(byQ[0].id, event.id);

      // city matches exactly, ignoring case.
      const byCity = parse(
        await request(server, { method: "GET", path: "/api/events?city=lagos" }),
      );
      assert.strictEqual(byCity.length, 1);

      // maxPriceCents compares with the cheapest tier.
      const withinPrice = parse(
        await request(server, {
          method: "GET",
          path: "/api/events?maxPriceCents=500000&sort=price",
        }),
      );
      assert.strictEqual(withinPrice.length, 1);

      const tooCheap = parse(
        await request(server, {
          method: "GET",
          path: "/api/events?maxPriceCents=100000",
        }),
      );
      assert.strictEqual(tooCheap.length, 0);
    } finally {
      server.close();
    }
  });

  it("rejects a bad sort option with VALIDATION (S05 error)", async () => {
    const server = await startServer();
    try {
      const res = await request(server, {
        method: "GET",
        path: "/api/events?sort=unknown",
      });
      assertErrorShape(res, 400, "VALIDATION");
    } finally {
      server.close();
    }
  });
});

describe("Build 4 API - booking and payment flow", () => {
  it("books tickets with x-user-id and creates a pending booking (S06)", async () => {
    const server = await startServer();
    try {
      const { tier } = await createPublishedEvent(server);
      const res = await jsonRequest(
        server,
        "POST",
        "/api/bookings",
        { tierId: tier.id, quantity: 2 },
        { "x-user-id": "user1" },
      );

      assert.strictEqual(res.statusCode, 201);
      const booking = parse(res);
      assert.ok(booking.reference);
      assert.strictEqual(booking.status, "pending");
      assert.strictEqual(booking.userId, "user1");
      assert.strictEqual(booking.quantity, 2);
    } finally {
      server.close();
    }
  });

  it("rejects a booking with no x-user-id (S06 error)", async () => {
    const server = await startServer();
    try {
      const { tier } = await createPublishedEvent(server);
      const res = await jsonRequest(
        server,
        "POST",
        "/api/bookings",
        { tierId: tier.id, quantity: 1 },
      );
      assertErrorShape(res, 400, "VALIDATION");
    } finally {
      server.close();
    }
  });

  it("refuses to oversell a tier (S06 error)", async () => {
    const server = await startServer();
    try {
      const { tier } = await createPublishedEvent(server, { capacity: 1 });
      const res = await jsonRequest(
        server,
        "POST",
        "/api/bookings",
        { tierId: tier.id, quantity: 2 },
        { "x-user-id": "user1" },
      );
      assertErrorShape(res, 409, "SOLD_OUT");
    } finally {
      server.close();
    }
  });

  it("declines a mock payment, keeps the booking pending, then pays on retry (S07)", async () => {
    const server = await startServer();
    try {
      const { tier } = await createPublishedEvent(server);
      const booking = parse(
        await jsonRequest(
          server,
          "POST",
          "/api/bookings",
          { tierId: tier.id, quantity: 2 },
          { "x-user-id": "user1" },
        ),
      );

      // Declined card -> 402, booking unchanged.
      const declined = await jsonRequest(
        server,
        "POST",
        `/api/bookings/${booking.reference}/pay`,
        { decline: true },
        { "x-user-id": "user1" },
      );
      assertErrorShape(declined, 402, "PAYMENT_DECLINED");

      // Retry without decline -> paid, with reference and payment details.
      const paid = await request(server, {
        method: "POST",
        path: `/api/bookings/${booking.reference}/pay`,
        headers: { "x-user-id": "user1" },
      });
      assert.strictEqual(paid.statusCode, 200);
      const paidBooking = parse(paid);
      assert.strictEqual(paidBooking.status, "paid");
      assert.strictEqual(paidBooking.reference, booking.reference);
      assert.strictEqual(paidBooking.payment.amountCents, 1000000); // 500000 x 2
      assert.ok(paidBooking.payment.transactionId);
    } finally {
      server.close();
    }
  });

  it("rejects paying twice with INVALID_TRANSITION (S07)", async () => {
    const server = await startServer();
    try {
      const { tier } = await createPublishedEvent(server);
      const booking = parse(
        await jsonRequest(
          server,
          "POST",
          "/api/bookings",
          { tierId: tier.id, quantity: 1 },
          { "x-user-id": "user1" },
        ),
      );

      // First payment succeeds.
      const first = await request(server, {
        method: "POST",
        path: `/api/bookings/${booking.reference}/pay`,
        headers: { "x-user-id": "user1" },
      });
      assert.strictEqual(first.statusCode, 200);

      // Second payment is rejected; the card is not charged again because the
      // service refuses the transition before calling the gateway.
      const second = await request(server, {
        method: "POST",
        path: `/api/bookings/${booking.reference}/pay`,
        headers: { "x-user-id": "user1" },
      });
      assertErrorShape(second, 409, "INVALID_TRANSITION");
    } finally {
      server.close();
    }
  });

  it("rejects a different caller trying to pay (S07)", async () => {
    const server = await startServer();
    try {
      const { tier } = await createPublishedEvent(server);
      const booking = parse(
        await jsonRequest(
          server,
          "POST",
          "/api/bookings",
          { tierId: tier.id, quantity: 1 },
          { "x-user-id": "user1" },
        ),
      );

      const res = await request(server, {
        method: "POST",
        path: `/api/bookings/${booking.reference}/pay`,
        headers: { "x-user-id": "someone-else" },
      });
      assertErrorShape(res, 403, "FORBIDDEN");
    } finally {
      server.close();
    }
  });

  it("rejects paying a cancelled booking with INVALID_TRANSITION (S07)", async () => {
    const server = await startServer();
    try {
      const { tier } = await createPublishedEvent(server);
      const booking = parse(
        await jsonRequest(
          server,
          "POST",
          "/api/bookings",
          { tierId: tier.id, quantity: 1 },
          { "x-user-id": "user1" },
        ),
      );

      // Cancel it while still pending.
      const cancelled = await request(server, {
        method: "POST",
        path: `/api/bookings/${booking.reference}/cancel`,
        headers: { "x-user-id": "user1" },
      });
      assert.strictEqual(cancelled.statusCode, 200);
      assert.strictEqual(parse(cancelled).status, "cancelled");

      // Paying a cancelled booking is an illegal move.
      const res = await request(server, {
        method: "POST",
        path: `/api/bookings/${booking.reference}/pay`,
        headers: { "x-user-id": "user1" },
      });
      assertErrorShape(res, 409, "INVALID_TRANSITION");
    } finally {
      server.close();
    }
  });

  it("cancels an unpaid booking and releases its seats", async () => {
    const server = await startServer();
    try {
      const { tier } = await createPublishedEvent(server, { capacity: 3 });
      const booking = parse(
        await jsonRequest(
          server,
          "POST",
          "/api/bookings",
          { tierId: tier.id, quantity: 2 },
          { "x-user-id": "user1" },
        ),
      );

      // Seats are reserved after booking.
      let search = parse(await request(server, { method: "GET", path: "/api/events" }));
      assert.strictEqual(search[0].seatsLeft, 1);

      const res = await request(server, {
        method: "POST",
        path: `/api/bookings/${booking.reference}/cancel`,
        headers: { "x-user-id": "user1" },
      });
      assert.strictEqual(res.statusCode, 200);
      const cancelled = parse(res);
      assert.strictEqual(cancelled.status, "cancelled");
      assert.strictEqual(cancelled.reference, booking.reference);

      // Seats are released back to the tier.
      search = parse(await request(server, { method: "GET", path: "/api/events" }));
      assert.strictEqual(search[0].seatsLeft, 3);
    } finally {
      server.close();
    }
  });

  it("rejects cancelling a paid booking with INVALID_TRANSITION", async () => {
    const server = await startServer();
    try {
      const { tier } = await createPublishedEvent(server);
      const booking = parse(
        await jsonRequest(
          server,
          "POST",
          "/api/bookings",
          { tierId: tier.id, quantity: 1 },
          { "x-user-id": "user1" },
        ),
      );

      await request(server, {
        method: "POST",
        path: `/api/bookings/${booking.reference}/pay`,
        headers: { "x-user-id": "user1" },
      });

      const res = await request(server, {
        method: "POST",
        path: `/api/bookings/${booking.reference}/cancel`,
        headers: { "x-user-id": "user1" },
      });
      assertErrorShape(res, 409, "INVALID_TRANSITION");
    } finally {
      server.close();
    }
  });
});
