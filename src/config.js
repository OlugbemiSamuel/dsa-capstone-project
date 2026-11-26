// Reads configuration from environment variables with sensible defaults.

// The port to listen on. Reads PORT from the environment; when it is unset
// or empty, falls back to 3000.
const rawPort = process.env.PORT;
const port = rawPort && rawPort.trim() !== "" ? Number(rawPort) : 3000;

export const config = {
  port,
};
