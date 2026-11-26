import { createServer } from "node:http";
import { createApp } from "./http/app.js";
import { config } from "./config.js";

// Build the HTTP app (router + request listener).
const { handleRequest } = createApp();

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
