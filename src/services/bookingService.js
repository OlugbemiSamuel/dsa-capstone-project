// Booking service: orchestrates booking, payment and cancellation.
// It receives the repository as an argument (dependency injection) and
// reuses domain rules plus the mock payment gateway.

import { bookTickets as domainBookTickets } from "../domain/inventory.js";
import { DomainError } from "../domain/error.js";
import { assertTransition } from "../domain/bookingStateMachine.js";
import { charge, PAYMENT_DECLINED } from "../lib/mockPaymentGateway.js";

export const createBookingService = ({ repo, paymentGateway = { charge } }) => {
  const toStoreView = async () => {
    const [events, tiers, bookings] = await Promise.all([
      repo.listEvents(),
      repo.listTiers(),
      repo.listBookings(),
    ]);
    return {
      events: new Map(events.map((event) => [event.id, event])),
      tiers: new Map(tiers.map((tier) => [tier.id, tier])),
      bookings: new Map(bookings.map((booking) => [booking.id, booking])),
      bookingsByReference: new Map(
        bookings.map((booking) => [booking.reference, booking]),
      ),
      waitlists: new Map(),
    };
  };

  // S06: book tickets. Quantity and capacity rules come from the domain.
  const book = async ({ tierId, userId, quantity }) => {
    if (!Number.isInteger(quantity)) {
      throw new DomainError("VALIDATION", "Quantity must be a whole number");
    }

    const view = await toStoreView();
    const booking = domainBookTickets(view, tierId, userId, quantity);
    booking.status = "pending";

    await repo.saveBooking(booking);
    await repo.saveTier(view.tiers.get(tierId));
    return booking;
  };

  // S07: pay for a booking by reference.
  const pay = async (reference, { userId, decline = false } = {}) => {
    const booking = await repo.getBookingByReference(reference);
    if (!booking) {
      throw new DomainError("NOT_FOUND", "Booking not found");
    }

    // Only the person who made the booking may pay for it.
    if (!userId || booking.userId !== userId) {
      throw new DomainError(
        "FORBIDDEN",
        "Only the booking owner can pay for this booking",
      );
    }

    // Reject cancelled, already-paid and other illegal moves BEFORE charging.
    // assertTransition throws INVALID_TRANSITION, and "paid -> paid" is not
    // an allowed move, so a second payment never reaches the gateway.
    assertTransition(booking.status, "paid");

    const tier = await repo.getTier(booking.tierId);
    if (!tier) {
      throw new DomainError("NOT_FOUND", "Ticket tier not found");
    }
    const amountCents = tier.priceCents * booking.quantity;

    const result = await paymentGateway.charge({
      amountCents,
      reference,
      decline,
    });

    if (!result.ok) {
      // Booking was not changed, so it stays pending and can be retried.
      throw new DomainError(result.code || PAYMENT_DECLINED, result.message);
    }

    booking.status = "paid";
    booking.payment = {
      transactionId: result.transactionId,
      amountCents,
      chargedAt: result.chargedAt,
    };
    await repo.saveBooking(booking);
    return booking;
  };

  // Cancel an unpaid (pending) booking by reference and release its seats.
  const cancel = async (reference, { userId } = {}) => {
    const booking = await repo.getBookingByReference(reference);
    if (!booking) {
      throw new DomainError("NOT_FOUND", "Booking not found");
    }

    if (!userId || booking.userId !== userId) {
      throw new DomainError(
        "FORBIDDEN",
        "Only the booking owner can cancel this booking",
      );
    }

    // For now only unpaid bookings may be cancelled through the API.
    if (booking.status !== "pending") {
      throw new DomainError(
        "INVALID_TRANSITION",
        "Only unpaid bookings can be cancelled here",
      );
    }

    booking.status = "cancelled";
    await repo.saveBooking(booking);

    const tier = await repo.getTier(booking.tierId);
    if (tier) {
      tier.sold -= booking.quantity;
      await repo.saveTier(tier);
    }
    return booking;
  };

  return { book, pay, cancel };
};
