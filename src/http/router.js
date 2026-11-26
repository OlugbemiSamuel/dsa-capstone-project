// A tiny HTTP router that matches method + path, supporting :params.
// It knows nothing about business rules — it only matches requests to handlers.

// Splits a URL path into non-empty segments.
// "/api/events/123" -> ["api", "events", "123"]
// "/" -> []
const splitPath = (path) => {
  return path.split("/").filter((segment) => segment !== "");
};

// Creates a new router instance.
export const createRouter = () => {
  // Registered routes: each is { method, segments, handler }.
  // segments is an array like ["api", "events", ":id"].
  const routes = [];

  // Register a route.
  // method: HTTP method string, e.g. 'GET' or 'POST'.
  // path: path pattern, e.g. '/api/events/:id' — :id becomes a param.
  // handler: async function (context) => { statusCode, body }.
  const add = (method, path, handler) => {
    const segments = splitPath(path);
    routes.push({ method, segments, handler });
  };

  // Try to match an incoming request against registered routes.
  // Returns { handler, params } or null when nothing matches.
  const match = (method, urlPath) => {
    const requestSegments = splitPath(urlPath);

    for (const route of routes) {
      // Only consider routes with the same HTTP method.
      if (route.method !== method) continue;

      // Paths must have the same number of segments to match.
      if (route.segments.length !== requestSegments.length) continue;

      const params = {};
      let matched = true;

      // Compare segment by segment. A segment starting with ":" captures
      // the corresponding request segment into params.
      for (let i = 0; i < route.segments.length; i += 1) {
        const routeSegment = route.segments[i];
        const requestSegment = requestSegments[i];

        if (routeSegment.startsWith(":")) {
          const paramName = routeSegment.slice(1);
          params[paramName] = requestSegment;
        } else if (routeSegment !== requestSegment) {
          matched = false;
          break;
        }
      }

      if (matched) {
        return { handler: route.handler, params };
      }
    }

    return null;
  };

  return { add, match };
};
