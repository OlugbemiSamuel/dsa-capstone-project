import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRouter } from "./router.js";

// Directory where static files live, resolved absolutely.
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.resolve(__dirname, "..", "..", "public");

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

// Build the HTTP app: create router, register routes, return the listener.
export const createApp = () => {
  const router = createRouter();

  // GET /health -> 200 {"status":"ok"}
  router.add("GET", "/health", async () => ({
    statusCode: 200,
    body: { status: "ok" },
  }));

  // The node:http request listener.
  const handleRequest = async (req, res) => {
    const method = req.method;
    const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);
    const urlPath = url.pathname;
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
        });
        return sendJson(res, result.statusCode || 200, result.body);
      } catch (err) {
        // Any error from a handler becomes a JSON error response.
        // err.code (e.g. INVALID_TRANSITION, NOT_FOUND) is preserved;
        // the stack trace is never sent to the client.
        const code = err.code || "INTERNAL_ERROR";
        const message = err.message || "Internal server error";
        const statusCode = err.statusCode || 500;
        return sendError(res, statusCode, code, message);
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
