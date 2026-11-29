// With no MongoDB connection, the app must answer at once with a clear 503
// (and CORS headers, so the browser can show it) instead of hanging.
const test = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");

process.env.CORS_ORIGIN = "https://pepperuni.example";
const { createApp } = require("../app");

let server;
let baseUrl;

test.before(async () => {
  assert.equal(mongoose.connection.readyState, 0, "test expects no database connection");
  await new Promise((resolve) => {
    server = createApp().listen(0, resolve);
  });
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

test.after(() => {
  server.closeAllConnections();
  server.close();
});

test("health answers even when the database is down", async () => {
  const res = await fetch(`${baseUrl}/api/health`);
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { status: "ok", database: "disconnected" });
});

test("sign-in fails fast with a readable 503 while the database is down", async () => {
  const started = Date.now();
  const res = await fetch(`${baseUrl}/api/auth/signin`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: "https://pepperuni.example" },
    body: JSON.stringify({ email: "someone@example.com", password: "not-a-real-password" }),
  });
  const elapsed = Date.now() - started;

  assert.equal(res.status, 503);
  assert.ok(elapsed < 2000, `took ${elapsed} ms`);
  assert.equal(res.headers.get("access-control-allow-origin"), "https://pepperuni.example");
  const body = await res.json();
  assert.match(body.error, /can't reach its database/);
  assert.equal(body.message, body.error);
});

test("other API routes get the same 503", async () => {
  for (const [method, url] of [
    ["POST", "/api/auth/signup"],
    ["GET", "/api/resumes/user/64b000000000000000000001"],
    ["POST", "/api/main_job"],
  ]) {
    const res = await fetch(baseUrl + url, { method });
    assert.equal(res.status, 503, `${method} ${url}`);
  }
});
