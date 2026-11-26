// Tests for src/domain/bookingStateMachine.js.
// Covers every allowed and illegal booking transition.

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  STATES,
  TRANSITIONS,
  canTransition,
  assertTransition,
} from "../src/domain/bookingStateMachine.js";

describe("bookingStateMachine - STATES", () => {
  it("exports the five valid booking states", () => {
    assert.deepStrictEqual(STATES, [
      "pending",
      "paid",
      "cancelled",
      "refunded",
      "checked_in",
    ]);
  });
});

describe("bookingStateMachine - TRANSITIONS", () => {
  it("defines allowed moves for pending", () => {
    assert.deepStrictEqual(TRANSITIONS.pending, ["paid", "cancelled"]);
  });

  it("defines allowed moves for paid", () => {
    assert.deepStrictEqual(TRANSITIONS.paid, [
      "checked_in",
      "refunded",
      "cancelled",
    ]);
  });

  it("marks cancelled, refunded, and checked_in as final (no outgoing moves)", () => {
    assert.deepStrictEqual(TRANSITIONS.cancelled, []);
    assert.deepStrictEqual(TRANSITIONS.refunded, []);
    assert.deepStrictEqual(TRANSITIONS.checked_in, []);
  });
});

describe("bookingStateMachine - canTransition", () => {
  it("returns true for pending -> paid", () => {
    assert.strictEqual(canTransition("pending", "paid"), true);
  });

  it("returns true for pending -> cancelled", () => {
    assert.strictEqual(canTransition("pending", "cancelled"), true);
  });

  it("returns true for paid -> checked_in", () => {
    assert.strictEqual(canTransition("paid", "checked_in"), true);
  });

  it("returns true for paid -> refunded", () => {
    assert.strictEqual(canTransition("paid", "refunded"), true);
  });

  it("returns true for paid -> cancelled", () => {
    assert.strictEqual(canTransition("paid", "cancelled"), true);
  });

  it("returns false for pending -> checked_in (not allowed)", () => {
    assert.strictEqual(canTransition("pending", "checked_in"), false);
  });

  it("returns false for pending -> refunded (not allowed)", () => {
    assert.strictEqual(canTransition("pending", "refunded"), false);
  });

  it("returns false for pending -> pending (no self-loop)", () => {
    assert.strictEqual(canTransition("pending", "pending"), false);
  });

  it("returns false for paid -> paid (no self-loop)", () => {
    assert.strictEqual(canTransition("paid", "paid"), false);
  });

  it("returns false for cancelled -> paid (final state)", () => {
    assert.strictEqual(canTransition("cancelled", "paid"), false);
  });

  it("returns false for cancelled -> cancelled (final state)", () => {
    assert.strictEqual(canTransition("cancelled", "cancelled"), false);
  });

  it("returns false for cancelled -> checked_in (final state)", () => {
    assert.strictEqual(canTransition("cancelled", "checked_in"), false);
  });

  it("returns false for cancelled -> refunded (final state)", () => {
    assert.strictEqual(canTransition("cancelled", "refunded"), false);
  });

  it("returns false for refunded -> paid (final state)", () => {
    assert.strictEqual(canTransition("refunded", "paid"), false);
  });

  it("returns false for refunded -> cancelled (final state)", () => {
    assert.strictEqual(canTransition("refunded", "cancelled"), false);
  });

  it("returns false for refunded -> checked_in (final state)", () => {
    assert.strictEqual(canTransition("refunded", "checked_in"), false);
  });

  it("returns false for refunded -> refunded (final state)", () => {
    assert.strictEqual(canTransition("refunded", "refunded"), false);
  });

  it("returns false for checked_in -> paid (final state)", () => {
    assert.strictEqual(canTransition("checked_in", "paid"), false);
  });

  it("returns false for checked_in -> cancelled (final state)", () => {
    assert.strictEqual(canTransition("checked_in", "cancelled"), false);
  });

  it("returns false for checked_in -> refunded (final state)", () => {
    assert.strictEqual(canTransition("checked_in", "refunded"), false);
  });

  it("returns false for checked_in -> checked_in (final state)", () => {
    assert.strictEqual(canTransition("checked_in", "checked_in"), false);
  });

  it("returns false for unknown from state", () => {
    assert.strictEqual(canTransition("bogus", "paid"), false);
  });

  it("returns false for unknown to state", () => {
    assert.strictEqual(canTransition("pending", "bogus"), false);
  });

  it("returns false when both states are unknown", () => {
    assert.strictEqual(canTransition("bogus", "nonsense"), false);
  });
});

describe("bookingStateMachine - assertTransition", () => {
  it("returns true for pending -> paid", () => {
    assert.strictEqual(assertTransition("pending", "paid"), true);
  });

  it("returns true for pending -> cancelled", () => {
    assert.strictEqual(assertTransition("pending", "cancelled"), true);
  });

  it("returns true for paid -> checked_in", () => {
    assert.strictEqual(assertTransition("paid", "checked_in"), true);
  });

  it("returns true for paid -> refunded", () => {
    assert.strictEqual(assertTransition("paid", "refunded"), true);
  });

  it("returns true for paid -> cancelled", () => {
    assert.strictEqual(assertTransition("paid", "cancelled"), true);
  });

  it("throws INVALID_TRANSITION for pending -> checked_in", () => {
    assert.throws(
      () => assertTransition("pending", "checked_in"),
      { code: "INVALID_TRANSITION" }
    );
  });

  it("throws INVALID_TRANSITION for pending -> refunded", () => {
    assert.throws(
      () => assertTransition("pending", "refunded"),
      { code: "INVALID_TRANSITION" }
    );
  });

  it("throws INVALID_TRANSITION for pending -> pending", () => {
    assert.throws(
      () => assertTransition("pending", "pending"),
      { code: "INVALID_TRANSITION" }
    );
  });

  it("throws INVALID_TRANSITION for paid -> paid", () => {
    assert.throws(
      () => assertTransition("paid", "paid"),
      { code: "INVALID_TRANSITION" }
    );
  });

  it("throws INVALID_TRANSITION for cancelled -> paid (final state)", () => {
    assert.throws(
      () => assertTransition("cancelled", "paid"),
      { code: "INVALID_TRANSITION" }
    );
  });

  it("throws INVALID_TRANSITION for cancelled -> cancelled (final state)", () => {
    assert.throws(
      () => assertTransition("cancelled", "cancelled"),
      { code: "INVALID_TRANSITION" }
    );
  });

  it("throws INVALID_TRANSITION for cancelled -> checked_in (final state)", () => {
    assert.throws(
      () => assertTransition("cancelled", "checked_in"),
      { code: "INVALID_TRANSITION" }
    );
  });

  it("throws INVALID_TRANSITION for cancelled -> refunded (final state)", () => {
    assert.throws(
      () => assertTransition("cancelled", "refunded"),
      { code: "INVALID_TRANSITION" }
    );
  });

  it("throws INVALID_TRANSITION for refunded -> paid (final state)", () => {
    assert.throws(
      () => assertTransition("refunded", "paid"),
      { code: "INVALID_TRANSITION" }
    );
  });

  it("throws INVALID_TRANSITION for refunded -> cancelled (final state)", () => {
    assert.throws(
      () => assertTransition("refunded", "cancelled"),
      { code: "INVALID_TRANSITION" }
    );
  });

  it("throws INVALID_TRANSITION for refunded -> checked_in (final state)", () => {
    assert.throws(
      () => assertTransition("refunded", "checked_in"),
      { code: "INVALID_TRANSITION" }
    );
  });

  it("throws INVALID_TRANSITION for refunded -> refunded (final state)", () => {
    assert.throws(
      () => assertTransition("refunded", "refunded"),
      { code: "INVALID_TRANSITION" }
    );
  });

  it("throws INVALID_TRANSITION for checked_in -> paid (final state)", () => {
    assert.throws(
      () => assertTransition("checked_in", "paid"),
      { code: "INVALID_TRANSITION" }
    );
  });

  it("throws INVALID_TRANSITION for checked_in -> cancelled (final state)", () => {
    assert.throws(
      () => assertTransition("checked_in", "cancelled"),
      { code: "INVALID_TRANSITION" }
    );
  });

  it("throws INVALID_TRANSITION for checked_in -> refunded (final state)", () => {
    assert.throws(
      () => assertTransition("checked_in", "refunded"),
      { code: "INVALID_TRANSITION" }
    );
  });

  it("throws INVALID_TRANSITION for checked_in -> checked_in (final state)", () => {
    assert.throws(
      () => assertTransition("checked_in", "checked_in"),
      { code: "INVALID_TRANSITION" }
    );
  });

  it("throws INVALID_TRANSITION for unknown from state", () => {
    assert.throws(
      () => assertTransition("bogus", "paid"),
      { code: "INVALID_TRANSITION" }
    );
  });

  it("throws INVALID_TRANSITION for unknown to state", () => {
    assert.throws(
      () => assertTransition("pending", "bogus"),
      { code: "INVALID_TRANSITION" }
    );
  });
});
