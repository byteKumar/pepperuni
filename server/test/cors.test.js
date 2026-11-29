const test = require("node:test");
const assert = require("node:assert/strict");
const { parseAllowedOrigins, isOriginAllowed, buildCorsOptions } = require("../config/cors");

test("defaults to the local React dev server", () => {
  assert.deepEqual(parseAllowedOrigins(undefined), ["http://localhost:3000"]);
  assert.deepEqual(parseAllowedOrigins(" , "), ["http://localhost:3000"]);
});

test("reads a comma-separated list", () => {
  assert.deepEqual(parseAllowedOrigins("https://a.example, https://b.example"), [
    "https://a.example",
    "https://b.example",
  ]);
});

test("allows listed origins and requests without an Origin header", () => {
  const allowed = ["https://pepperuni.example"];
  assert.equal(isOriginAllowed("https://pepperuni.example", allowed), true);
  assert.equal(isOriginAllowed(undefined, allowed), true);
});

test("refuses origins that are not listed", () => {
  const allowed = ["https://pepperuni.example"];
  assert.equal(isOriginAllowed("https://evil.example", allowed), false);
  assert.equal(isOriginAllowed("https://pepperuni.example.evil.example", allowed), false);
});

test("the cors callback answers false, not an error, for unlisted origins", () => {
  const options = buildCorsOptions("https://pepperuni.example");
  options.origin("https://evil.example", (err, allowed) => {
    assert.equal(err, null);
    assert.equal(allowed, false);
  });
  options.origin("https://pepperuni.example", (err, allowed) => {
    assert.equal(err, null);
    assert.equal(allowed, true);
  });
});
