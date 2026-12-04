import { createServer } from "node:http";
import { createApp } from "./http/app.js";
import { config } from "./config.js";
import { createMemoryRepository } from "./repositories/memory.js";
import { createEventService } from "./services/eventService.js";
import { createBookingService } from "./services/bookingService.js";

// Composition root: build the repository once, inject it into the services,
// then inject the services into the HTTP app. Nothing below this file imports
// the concrete repository, so it can be swapped later (e.g. for SQLite).
const repo = createMemoryRepository();
const eventService = createEventService({ repo });
const bookingService = createBookingService({ repo });

// Build the HTTP app (router + controllers + request listener).
const { handleRequest } = createApp({ eventService, bookingService });

// Create the Node.js HTTP server using the app's request handler.
const server = createServer(handleRequest);

// Start listening on the configured port.
server.listen(config.port, () => {
  console.log(`Server listening on port ${config.port}`);
});

// Handle startup errors cleanly. These happen before any HTTP request
// arrives, so we log them rather than sending them as HTTP responses.
server.on("error", (err) => {
  console.error(`Server failed to start: ${err.message}`);
  process.exit(1);
});
