import test from "node:test";
import assert from "node:assert/strict";
process.env.SESSION_HASH_SECRET = "test-only-secret-with-more-than-32-characters";
const { generateSessionId } = await import("../src/modules/session/session.service.js");
const { registerNightOwlHandlers } = await import("../src/sockets/nightowl.socket.js");

test("Night Owl socket handlers safely ignore null payloads", () => {
  const handlers = new Map();
  const socket = {
    id: "test-socket",
    data: {},
    handshake: { auth: { sessionId: generateSessionId() }, headers: {} },
    on: (event, callback) => handlers.set(event, callback),
    emit: () => {},
    join: () => {},
    to: () => ({ emit: () => {} }),
  };
  const io = { sockets: { sockets: new Map() }, to: () => ({ emit: () => {} }), in: () => ({ socketsLeave: () => {} }) };
  registerNightOwlHandlers(io, socket);
  assert.doesNotThrow(() => handlers.get("nightowl:queue:join")(null));
  assert.doesNotThrow(() => handlers.get("nightowl:message")(null));
  assert.doesNotThrow(() => handlers.get("nightowl:typing")(null));
});
