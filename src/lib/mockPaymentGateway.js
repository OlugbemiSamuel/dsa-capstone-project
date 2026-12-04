import crypto from "node:crypto";

// Error code used when a mock payment is declined.
export const PAYMENT_DECLINED = "PAYMENT_DECLINED";

// Simulates a payment gateway. It deliberately accepts NO card details.
// The only thing that can change the outcome is the `decline` flag, which is
// a test/development switch, never card data. Card numbers therefore cannot
// be logged, stored, or leaked from this app.

// Charges for a booking.
// Options:
//   amountCents - whole cents to charge (kept in the result for clarity)
//   reference   - booking reference, used only for traceability
//   decline     - when true, simulate a declined payment
// Returns a structured result. A decline is a normal business outcome, not
// a programming error, so we return ok:false rather than throwing. The
// booking service maps that to a DomainError with code PAYMENT_DECLINED.
export const charge = async ({
  amountCents,
  reference,
  decline = false,
} = {}) => {
  if (decline) {
    return {
      ok: false,
      code: PAYMENT_DECLINED,
      message: "The mock payment was declined",
      amountCents,
      reference,
    };
  }

  return {
    ok: true,
    transactionId: crypto.randomUUID(),
    amountCents,
    reference,
    chargedAt: new Date().toISOString(),
  };
};
