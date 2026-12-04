// Event service: orchestrates event/tier use cases for the HTTP layer.
// It receives the repository as an argument (dependency injection) and
// reuses the rules in src/domain/ instead of rewriting them here.

import {
  createEvent as domainCreateEvent,
  addTier as domainAddTier,
  publishEvent as domainPublishEvent,
  listEventSummaries,
} from "../domain/inventory.js";
import { searchEvents as domainSearchEvents } from "../domain/eventSearch.js";
import { DomainError } from "../domain/error.js";

export const createEventService = ({ repo }) => {
  const toStoreView = async () => {
    const [events, tiers] = await Promise.all([
      repo.listEvents(),
      repo.listTiers(),
    ]);
    return {
      events: new Map(events.map((event) => [event.id, event])),
      tiers: new Map(tiers.map((tier) => [tier.id, tier])),
      waitlists: new Map(),
    };
  };


  const createEvent = async (input) => {
    const view = await toStoreView();
    const event = domainCreateEvent(view, input);
    await repo.saveEvent(event);
    return event;
  };

  // S03: add a tier. Whole-cent price and capacity validation come from
  // the domain rule.
  const addTier = async (eventId, input) => {
    const view = await toStoreView();
    const tier = domainAddTier(view, eventId, input);
    await repo.saveTier(tier);
    return tier;
  };

  // S04: publish. The domain rule refuses events with no tiers.
  const publishEvent = async (eventId) => {
    const view = await toStoreView();
    const event = domainPublishEvent(view, eventId);
    await repo.saveEvent(event);
    return event;
  };

  // S04: unpublish. There is no domain rule for this yet, so the service
  // simply returns the event to draft (after an existence check).
  const unpublishEvent = async (eventId) => {
    const event = await repo.getEvent(eventId);
    if (!event) {
      throw new DomainError("NOT_FOUND", "Event not found");
    }
    event.status = "draft";
    return repo.saveEvent(event);
  };

  // S05: search, filter and sort. Summaries come from the domain helper and
  // the filter/sort algorithms come from the domain search module.
  const searchEvents = async (criteria, sortBy) => {
    const view = await toStoreView();
    const summaries = listEventSummaries(view, { publishedOnly: true });
    return domainSearchEvents(summaries, criteria, sortBy);
  };

  return {
    createEvent,
    addTier,
    publishEvent,
    unpublishEvent,
    searchEvents,
  };
};
