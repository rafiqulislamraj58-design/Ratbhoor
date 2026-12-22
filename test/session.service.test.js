import test from "node:test";
import assert from "node:assert/strict";
process.env.SESSION_HASH_SECRET = "test-only-secret-with-more-than-32-characters";
const { generateSessionId, isValidSessionIdFormat, hashSessionId, generateDisplayName } = await import("../src/modules/session/session.service.js");

test("generated session tokens are signed and verifiable", () => {
  const token = generateSessionId();
  assert.equal(token.length, 64);
  assert.equal(isValidSessionIdFormat(token), true);
  assert.equal(typeof hashSessionId(token), "string");
  assert.match(generateDisplayName(hashSessionId(token)), /#/);
});

test("forged and modified session tokens are rejected", () => {
  assert.equal(isValidSessionIdFormat("a".repeat(48)), false);
  const token = generateSessionId();
  const changed = `${token.slice(0, -1)}${token.endsWith("0") ? "1" : "0"}`;
  assert.equal(isValidSessionIdFormat(changed), false);
  assert.throws(() => hashSessionId("a".repeat(64)));
});
