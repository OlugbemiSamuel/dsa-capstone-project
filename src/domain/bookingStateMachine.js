import { DomainError } from "./error.js";

// The complete set of valid booking states, defined once in one place.
// Every function that checks a state uses this same list so there is no
// risk of two parts of the app disagreeing on what states exist.
// Object.freeze makes the array immutable so nothing can add or remove
// states at runtime.
export const STATES = Object.freeze([
  "pending",
  "paid",
  "cancelled",
  "refunded",
  "checked_in",
]);

// The allowed moves for each state, modeled as plain data.
// Each key is a state; its value is the list of states it may move to.
// Final states (cancelled, refunded, checked_in) have an empty array
// because nothing leaves them.
// Object.freeze protects both the outer object and each inner array.
export const TRANSITIONS = Object.freeze({
  pending: Object.freeze(["paid", "cancelled"]),
  paid: Object.freeze(["checked_in", "refunded", "cancelled"]),
  cancelled: Object.freeze([]),
  refunded: Object.freeze([]),
  checked_in: Object.freeze([]),
});

// Returns true when a booking may legally move from fromState to toState,
// and false otherwise. Unknown states are never allowed.
export const canTransition = (fromState, toState) => {
  // Reject any starting state that is not in our explicit list of valid states.
  if (!STATES.includes(fromState)) {
    return false;
  }

  // Reject any destination state that is not in our explicit list.
  if (!STATES.includes(toState)) {
    return false;
  }

  // Look up the list of states that fromState is allowed to move to.
  const allowed = TRANSITIONS[fromState];

  // true only when toState appears in that list. For final states the
  // list is empty, so this returns false for every destination.
  return allowed.includes(toState);
};

// Throws DomainError with code INVALID_TRANSITION when the move is illegal,
// and returns true when it is legal.
export const assertTransition = (fromState, toState) => {
  // Guard against unknown starting states.
  if (!STATES.includes(fromState)) {
    throw new DomainError(
      "INVALID_TRANSITION",
      `Unknown booking state: ${fromState}`,
    );
  }

  // Guard against unknown destination states.
  if (!STATES.includes(toState)) {
    throw new DomainError(
      "INVALID_TRANSITION",
      `Unknown booking state: ${toState}`,
    );
  }

  // Retrieve the legal destinations for fromState from our data.
  const allowed = TRANSITIONS[fromState];

  // If toState is not among them -- which also covers final states whose
  // allowed list is empty -- refuse the transition.
  if (!allowed.includes(toState)) {
    throw new DomainError(
      "INVALID_TRANSITION",
      `Cannot move a booking from ${fromState} to ${toState}`,
    );
  }

  // The move is legal.
  return true;
};
