import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRouter } from "./router.js";
import { createControllers } from "./controllers.js";
import { createMemoryRepository } from "../repositories/memory.js";
import { createEventService } from "../services/eventService.js";
import { createBookingService } from "../services/bookingService.js";

// Directory where static files live, resolved absolutely.
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.resolve(__dirname, "..", "..", "public");

// Maps DomainError codes to HTTP status codes. This is an HTTP concern:
// services only throw a code + message; the HTTP layer decides the status.
const STATUS_BY_CODE = {
  VALIDATION: 400,
  BAD_JSON: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  INVALID_STATE: 409,
  INVALID_TRANSITION: 409,
  SOLD_OUT: 409,
  ALREADY_CANCELLED: 409,
  PAYMENT_DECLINED: 402,
};

const statusCodeFor = (err) =>
  err.statusCode || STATUS_BY_CODE[err.code] || 500;

// Send a JSON response with the given status code and body.
const sendJson = (res, statusCode, body) => {
  const payload = typeof body === "string" ? body : JSON.stringify(body);
  res.writeHead(statusCode, {
    "Content-Type": "application/json",
    "Content-Length": Buffer.byteLength(payload),
  });
  res.end(payload);
};

// Send a JSON error response with the standard shape:
// {"error": {"code", "message"}}. Never includes a stack trace.
const sendError = (res, statusCode, code, message) => {
  sendJson(res, statusCode, { error: { code, message } });
};

// Read and parse the request body as JSON.
// Resolves to the parsed value, or null for an empty body.
// Rejects when the body is malformed JSON.
const parseJsonBody = (req) => {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on("data", (chunk) => {
      chunks.push(chunk);
    });
    req.on("end", () => {
      const buffer = Buffer.concat(chunks);
      if (buffer.length === 0) {
        resolve(null);
        return;
      }
      try {
        resolve(JSON.parse(buffer.toString()));
      } catch {
        reject(new Error("BAD_JSON"));
      }
    });
    req.on("error", reject);
  });
};

// Resolve a requested URL path to a file inside PUBLIC_DIR.
// Returns null if the path would escape PUBLIC_DIR (path traversal).
const resolveSafePath = (requestedPath) => {
  // Default root to index.html.
  const cleanPath = requestedPath === "/" || requestedPath === ""
    ? "/index.html"
    : requestedPath;

  // Strip the leading slash so path.resolve treats the path as relative
  // to PUBLIC_DIR instead of an absolute filesystem path (which on
  // Windows would escape PUBLIC_DIR).
  const relativePath = cleanPath.replace(/^\//, "");

  // Resolve relative to PUBLIC_DIR.
  const resolved = path.resolve(PUBLIC_DIR, relativePath);

  // The public dir with a trailing separator, for prefix comparison.
  const publicDirPrefix = PUBLIC_DIR.endsWith(path.sep)
    ? PUBLIC_DIR
    : `${PUBLIC_DIR}${path.sep}`;

  // Only allow paths that live inside PUBLIC_DIR.
  if (!resolved.startsWith(publicDirPrefix)) {
    return null;
  }
  return resolved;
};

// Build the HTTP app: wire services, register routes, return the listener.
export const createApp = ({ eventService, bookingService } = {}) => {
  // Default wiring so createApp() still works on its own (e.g. the health
  // tests). server.js injects explicitly; tests may inject fakes.
  if (!eventService || !bookingService) {
    const repo = createMemoryRepository();
    eventService = eventService || createEventService({ repo });
    bookingService = bookingService || createBookingService({ repo });
  }

  const router = createRouter();
  const controllers = createControllers({ eventService, bookingService });

  // GET /health -> 200 {"status":"ok"}
  router.add("GET", "/health", async () => ({
    statusCode: 200,
    body: { status: "ok" },
  }));

  // Build 4 API routes. Each route is a thin delegation to a controller.
  router.add("POST", "/api/events", controllers.createEvent);
  router.add("POST", "/api/events/:id/tiers", controllers.addTier);
  router.add("POST", "/api/events/:id/publish", controllers.publishEvent);
  router.add("POST", "/api/events/:id/unpublish", controllers.unpublishEvent);
  router.add("GET", "/api/events", controllers.searchEvents);
  router.add("POST", "/api/bookings", controllers.book);
  router.add("POST", "/api/bookings/:reference/pay", controllers.pay);
  router.add("POST", "/api/bookings/:reference/cancel", controllers.cancel);

  // The node:http request listener.
  const handleRequest = async (req, res) => {
    const method = req.method;
    const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);
    const urlPath = url.pathname;
    const query = Object.fromEntries(url.searchParams);
    const isApi = urlPath.startsWith("/api");

    // Parse JSON body for methods that may carry a body.
    let body = null;
    if (method && ["POST", "PUT", "PATCH"].includes(method)) {
      const contentType = req.headers["content-type"] || "";
      if (contentType.includes("application/json")) {
        try {
          body = await parseJsonBody(req);
        } catch {
          return sendError(res, 400, "VALIDATION", "Invalid JSON body");
        }
      }
    }

    // Try to match against registered routes.
    const matched = router.match(method, urlPath);
    if (matched) {
      try {
        const result = await matched.handler({
          req,
          body,
          params: matched.params,
          query,
        });
        return sendJson(res, result.statusCode || 200, result.body);
      } catch (err) {
        // Any error from a controller/service becomes a JSON error response.
        // err.code (e.g. INVALID_TRANSITION, NOT_FOUND) is preserved and
        // mapped to a sensible HTTP status. No stack trace is ever sent.
        const code = err.code || "INTERNAL_ERROR";
        const message = err.message || "Internal server error";
        return sendError(res, statusCodeFor(err), code, message);
      }
    }

    // No route matched.
    if (isApi) {
      return sendError(res, 404, "NOT_FOUND", "API path not found");
    }

    // Serve static file from public/.
    const filePath = resolveSafePath(urlPath);
    if (!filePath) {
      return sendError(res, 403, "FORBIDDEN", "Path traversal not allowed");
    }

    try {
      const content = await readFile(filePath);
      const ext = path.extname(filePath).toLowerCase();
      const mimeTypes = {
        ".html": "text/html",
        ".css": "text/css",
        ".js": "application/javascript",
        ".json": "application/json",
        ".png": "image/png",
        ".jpg": "image/jpeg",
        ".gif": "image/gif",
        ".svg": "image/svg+xml",
      };
      const contentType = mimeTypes[ext] || "application/octet-stream";
      res.writeHead(200, {
        "Content-Type": contentType,
        "Content-Length": content.length,
      });
      return res.end(content);
    } catch (err) {
      if (err.code === "ENOENT") {
        return sendError(res, 404, "NOT_FOUND", "File not found");
      }
      return sendError(res, 500, "INTERNAL_ERROR", "Could not read file");
    }
  };

  return { router, handleRequest };
};
