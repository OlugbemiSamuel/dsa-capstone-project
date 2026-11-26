// Tests for src/http/router.js.
// Covers exact method + path matching, :params extraction, and non-matches.

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { createRouter } from "../src/http/router.js";

describe("createRouter", () => {
  it("returns an object with add and match functions", () => {
    const router = createRouter();
    assert.strictEqual(typeof router.add, "function");
    assert.strictEqual(typeof router.match, "function");
  });
});

describe("router.add and router.match", () => {
  it("matches an exact GET path", () => {
    const router = createRouter();
    const handler = () => ({ statusCode: 200, body: { status: "ok" } });
    router.add("GET", "/health", handler);

    const result = router.match("GET", "/health");
    assert.ok(result, "route should match");
    assert.strictEqual(result.handler, handler);
    assert.deepStrictEqual(result.params, {});
  });

  it("does not match a different HTTP method on the same path", () => {
    const router = createRouter();
    router.add("GET", "/health", () => ({}));

    const result = router.match("POST", "/health");
    assert.strictEqual(result, null);
  });

  it("does not match a different path on the same method", () => {
    const router = createRouter();
    router.add("GET", "/health", () => ({}));

    const result = router.match("GET", "/api/health");
    assert.strictEqual(result, null);
  });

  it("returns null when no routes are registered", () => {
    const router = createRouter();
    const result = router.match("GET", "/health");
    assert.strictEqual(result, null);
  });

  it("extracts a single :param from the path", () => {
    const router = createRouter();
    const handler = () => ({});
    router.add("GET", "/api/events/:id", handler);

    const result = router.match("GET", "/api/events/evt-123");
    assert.ok(result, "route should match");
    assert.strictEqual(result.handler, handler);
    assert.deepStrictEqual(result.params, { id: "evt-123" });
  });

  it("extracts multiple :params from the path", () => {
    const router = createRouter();
    const handler = () => ({});
    router.add("GET", "/api/events/:eventId/tiers/:tierId", handler);

    const result = router.match("GET", "/api/events/evt-1/tiers/tier-2");
    assert.ok(result, "route should match");
    assert.deepStrictEqual(result.params, {
      eventId: "evt-1",
      tierId: "tier-2",
    });
  });

  it("does not match when segment count differs", () => {
    const router = createRouter();
    router.add("GET", "/api/events/:id", () => ({}));

    // Too few segments
    assert.strictEqual(router.match("GET", "/api/events"), null);
    // Too many segments
    assert.strictEqual(
      router.match("GET", "/api/events/evt-1/extra"),
      null
    );
  });

  it("matches static segments exactly, not as params", () => {
    const router = createRouter();
    router.add("GET", "/api/events", () => ({}));
    router.add("GET", "/api/events/:id", () => ({}));

    // /api/events should match the static route, not the param route
    const result = router.match("GET", "/api/events");
    assert.ok(result, "/api/events should match a route");
  });

  it("does not match when a static segment differs", () => {
    const router = createRouter();
    router.add("GET", "/api/events/:id", () => ({}));

    assert.strictEqual(router.match("GET", "/api/booking/evt-1"), null);
  });
});
