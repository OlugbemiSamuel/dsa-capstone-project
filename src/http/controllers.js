// HTTP controllers for the Build 4 REST API.
// Controllers adapt HTTP requests into service calls and service results into
// HTTP responses. They deal with params, query, JSON body, headers and status
// codes only — no business rules live here.

import { DomainError } from "../domain/error.js";

// Identity comes from the x-user-id header (Build 4 style, until login in
// Build 7). Missing identity is an HTTP-level validation error.
const requireUserId = (req) => {
  const userId = req.headers["x-user-id"];
  if (!userId) {
    throw new DomainError("VALIDATION", "x-user-id header is required");
  }
  return userId;
};

export const createControllers = ({ eventService, bookingService }) => {
  // POST /api/events -> create an event (S02)
  const createEvent = async ({ body, req }) => {
    const event = await eventService.createEvent({
      ...(body || {}),
      // Identity comes from the header, never from the request body.
      organizerId: requireUserId(req),
    });
    return { statusCode: 201, body: event };
  };

  // POST /api/events/:id/tiers -> add a tier (S03)
  const addTier = async ({ body, params }) => {
    const tier = await eventService.addTier(params.id, body || {});
    return { statusCode: 201, body: tier };
  };

  // POST /api/events/:id/publish -> publish (S04)
  const publishEvent = async ({ params }) => {
    const event = await eventService.publishEvent(params.id);
    return { statusCode: 200, body: event };
  };

  // POST /api/events/:id/unpublish -> unpublish (S04)
  const unpublishEvent = async ({ params }) => {
    const event = await eventService.unpublishEvent(params.id);
    return { statusCode: 200, body: event };
  };

  // GET /api/events -> search, filter and sort (S05) via query parameters
  const searchEvents = async ({ query }) => {
    const criteria = {
      q: query.q,
      city: query.city,
      from: query.from,
      to: query.to,
      onlyAvailable: query.onlyAvailable === "true",
    };

    // Query strings are text. Convert a supplied maxPriceCents to a number
    // so the domain rule's whole-number check works (a bad value becomes
    // NaN and is rejected as VALIDATION).
    if (query.maxPriceCents !== undefined) {
      criteria.maxPriceCents = Number(query.maxPriceCents);
    }

    const sortBy = query.sort || "date";
    const events = await eventService.searchEvents(criteria, sortBy);
    return { statusCode: 200, body: events };
  };

  // POST /api/bookings -> book tickets (S06)
  const book = async ({ body, req }) => {
    const booking = await bookingService.book({
      ...(body || {}),
      userId: requireUserId(req),
    });
    return { statusCode: 201, body: booking };
  };

  // POST /api/bookings/:reference/pay -> pay (S07)
  const pay = async ({ params, body, query, req }) => {
    const requestedDecline =
      (body && body.decline === true) || query.decline === "true";

    const booking = await bookingService.pay(params.reference, {
      userId: requireUserId(req),
      decline: requestedDecline,
    });
    return { statusCode: 200, body: booking };
  };

  // POST /api/bookings/:reference/cancel -> cancel an unpaid booking
  const cancel = async ({ params, req }) => {
    const booking = await bookingService.cancel(params.reference, {
      userId: requireUserId(req),
    });
    return { statusCode: 200, body: booking };
  };

  return {
    createEvent,
    addTier,
    publishEvent,
    unpublishEvent,
    searchEvents,
    book,
    pay,
    cancel,
  };
};
