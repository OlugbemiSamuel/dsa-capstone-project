// Tests for src/http/app.js using a real HTTP server on an ephemeral port.

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import * as http from "node:http";
import { createApp } from "../src/http/app.js";

// Makes a real HTTP request against the running server and returns the response.
const request = (server, opts, body = null) => {
  return new Promise((resolve, reject) => {
    const address = server.address();
    const options = {
      hostname: "localhost",
      port: address.port,
      path: opts.path,
      method: opts.method,
      headers: opts.headers || {},
    };

    const clientReq = http.request(options, (res) => {
      let data = "";
      res.on("data", (chunk) => {
        data += chunk;
      });
      res.on("end", () => {
        resolve({
          statusCode: res.statusCode,
          headers: res.headers,
          body: data,
        });
      });
    });
    clientReq.on("error", reject);

    if (body) {
      clientReq.write(body);
    }
    clientReq.end();
  });
};

describe("HTTP app - real server", () => {
  it("GET /health returns 200 with {\"status\":\"ok\"}", async () => {
    const { handleRequest } = createApp();
    const server = http.createServer(handleRequest);

    await new Promise((resolve) => server.listen(0, resolve));

    try {
      const res = await request(server, { method: "GET", path: "/health" });
      assert.strictEqual(res.statusCode, 200);
      assert.strictEqual(res.headers["content-type"], "application/json");
      assert.strictEqual(res.body, '{"status":"ok"}');
    } finally {
      server.close();
    }
  });

  it("unknown /api path returns JSON 404 without stack trace", async () => {
    const { handleRequest } = createApp();
    const server = http.createServer(handleRequest);

    await new Promise((resolve) => server.listen(0, resolve));

    try {
      const res = await request(server, {
        method: "GET",
        path: "/api/nonexistent",
      });
      assert.strictEqual(res.statusCode, 404);
      const parsed = JSON.parse(res.body);
      assert.deepStrictEqual(parsed, {
        error: { code: "NOT_FOUND", message: "API path not found" },
      });
      // Stack trace must never reach the client.
      assert.strictEqual(parsed.error.stack, undefined);
      assert.strictEqual(res.body.includes("at "), false);
    } finally {
      server.close();
    }
  });

  it("malformed JSON body returns JSON 400 without stack trace", async () => {
    const { handleRequest } = createApp();
    const server = http.createServer(handleRequest);

    await new Promise((resolve) => server.listen(0, resolve));

    try {
      const res = await request(server, {
        method: "POST",
        path: "/api/bookings",
        headers: { "content-type": "application/json" },
      }, "{bad json");

      assert.strictEqual(res.statusCode, 400);
      const parsed = JSON.parse(res.body);
      assert.deepStrictEqual(parsed, {
        error: { code: "VALIDATION", message: "Invalid JSON body" },
      });
      assert.strictEqual(parsed.error.stack, undefined);
      assert.strictEqual(res.body.includes("at "), false);
    } finally {
      server.close();
    }
  });

  it("GET /api/unknown returns JSON error shape (not HTML)", async () => {
    const { handleRequest } = createApp();
    const server = http.createServer(handleRequest);

    await new Promise((resolve) => server.listen(0, resolve));

    try {
      const res = await request(server, {
        method: "GET",
        path: "/api/unknown",
      });
      assert.strictEqual(res.statusCode, 404);
      assert.strictEqual(res.headers["content-type"], "application/json");
      const parsed = JSON.parse(res.body);
      assert.ok(parsed.error);
      assert.strictEqual(typeof parsed.error.code, "string");
      assert.strictEqual(typeof parsed.error.message, "string");
    } finally {
      server.close();
    }
  });
});
