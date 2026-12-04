const copy = (value) =>
  value === null || value === undefined ? value : { ...value };

// Creates a fresh repository with its own private collections.
export const createMemoryRepository = () => {
  const events = new Map();
  const tiers = new Map();
  const bookings = new Map();
  const bookingsByReference = new Map();

  return {
    saveEvent: async (event) => {
      events.set(event.id, copy(event));
      return copy(event);
    },
    getEvent: async (id) => copy(events.get(id) ?? null),
    listEvents: async () => Array.from(events.values(), copy),

    // ----- tiers -----
    saveTier: async (tier) => {
      tiers.set(tier.id, copy(tier));
      return copy(tier);
    },
    getTier: async (id) => copy(tiers.get(id) ?? null),
    listTiers: async () => Array.from(tiers.values(), copy),
    listTiersByEvent: async (eventId) =>
      Array.from(tiers.values())
        .filter((tier) => tier.eventId === eventId)
        .map(copy),

    // ----- bookings -----
    saveBooking: async (booking) => {
      bookings.set(booking.id, copy(booking));
      bookingsByReference.set(booking.reference, copy(booking));
      return copy(booking);
    },
    getBooking: async (id) => copy(bookings.get(id) ?? null),
    getBookingByReference: async (reference) =>
      copy(bookingsByReference.get(reference) ?? null),
    listBookings: async () => Array.from(bookings.values(), copy),
    listBookingsByUser: async (userId) =>
      Array.from(bookings.values())
        .filter((booking) => booking.userId === userId)
        .map(copy),
  };
};
