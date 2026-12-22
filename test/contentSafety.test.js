import test from "node:test";
import assert from "node:assert/strict";
import { containsExternalLink } from "../src/utils/contentSafety.js";

test("content link guard detects URL schemes, www and bare domains", () => {
  for (const value of ["https://example.com", "www.example.com/path", "Visit example.com", "foo.example.co.uk"]) {
    assert.equal(containsExternalLink(value), true, value);
  }
});

test("content link guard allows ordinary text", () => {
  for (const value of ["আজ রাতে কথা বলি", "What should I study today?", "I like web development"]) {
    assert.equal(containsExternalLink(value), false, value);
  }
});
