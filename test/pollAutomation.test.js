import test from "node:test";
import assert from "node:assert/strict";
import { calculatePopularityScore } from "../src/jobs/popularityScore.js";

test("popularity score is normalized and capped at 100", () => {
  const now = Date.now();
  const score = calculatePopularityScore({ createdAt: new Date(now), totalVotes: 1000, commentsCount: 1000 }, now, 1000);
  assert.equal(score, 100);
});

test("popularity score uses recent activity and decays freshness", () => {
  const now = Date.now();
  const fresh = calculatePopularityScore({ createdAt: new Date(now), totalVotes: 10, commentsCount: 3 }, now, 10);
  const stale = calculatePopularityScore({ createdAt: new Date(now - 24 * 3600_000), totalVotes: 10, commentsCount: 3 }, now, 0);
  assert.ok(fresh > stale);
  assert.ok(fresh >= 0 && fresh <= 100);
  assert.ok(stale >= 0 && stale <= 100);
});
