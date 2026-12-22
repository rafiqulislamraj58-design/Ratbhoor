import cron from "node-cron";
import { Poll } from "../modules/polls/poll.model.js";
import { Vote } from "../modules/polls/vote.model.js";
import { Comment } from "../modules/comments/comment.model.js";

const DEFAULT_RETENTION_LIMIT = 20;
const ALLOWED_RETENTION_LIMITS = new Set([20, 50]);
let rankingRunning = false;
let cleanupRunning = false;
let lastRunSummary = null;
let cronStarted = false;

export const getLastAutomationSummary = () => ({ isJobRunning: rankingRunning || cleanupRunning, lastRunSummary });

export { calculatePopularityScore } from "./popularityScore.js";
import { calculatePopularityScore } from "./popularityScore.js";

export const runPollRanking = async ({ retentionLimit = DEFAULT_RETENTION_LIMIT } = {}) => {
  if (rankingRunning) return { skipped: true, reason: "Ranking already running" };
  rankingRunning = true;
  const startedAt = new Date();
  try {
    const safeLimit = ALLOWED_RETENTION_LIMITS.has(Number(retentionLimit)) ? Number(retentionLimit) : DEFAULT_RETENTION_LIMIT;
    const now = new Date();
    await Poll.updateMany({ status: "active", expiresAt: { $lte: now } }, { $set: { status: "expired" } });
    const polls = await Poll.find({ status: "active", expiresAt: { $gt: now } }).select("_id createdAt totalVotes commentsCount").lean();
    const ids = polls.map(p => p._id);
    const recent = ids.length ? await Vote.aggregate([
      { $match: { pollId: { $in: ids }, createdAt: { $gte: new Date(now.getTime() - 24 * 3600_000) } } },
      { $group: { _id: "$pollId", count: { $sum: 1 } } }
    ]) : [];
    const recentMap = new Map(recent.map(x => [String(x._id), x.count]));
    const ops = polls.map(p => ({ updateOne: { filter: { _id: p._id, status: "active" }, update: { $set: { popularityScore: calculatePopularityScore(p, now.getTime(), recentMap.get(String(p._id)) || 0) } } } }));
    if (ops.length) await Poll.bulkWrite(ops, { ordered: false });
    const ranked = await Poll.find({ status: "active", expiresAt: { $gt: now } }).sort({ popularityScore: -1, totalVotes: -1, createdAt: -1 }).select("_id createdAt").lean();
    // A new poll must receive at least one complete 12-hour ranking cycle.
    const eligible = ranked.filter(p => now.getTime() - new Date(p.createdAt).getTime() >= 12 * 3600_000);
    const protectedIds = new Set(ranked.filter(p => now.getTime() - new Date(p.createdAt).getTime() < 12 * 3600_000).map(p => String(p._id)));
    const slots = Math.max(0, safeLimit - protectedIds.size);
    const keep = new Set([...protectedIds, ...eligible.slice(0, slots).map(p => String(p._id))]);
    const demoteIds = ranked.filter(p => !keep.has(String(p._id))).map(p => p._id);
    if (demoteIds.length) await Poll.updateMany({ _id: { $in: demoteIds }, status: "active" }, { $set: { status: "expired" } });
    lastRunSummary = { skipped: false, retentionLimit: safeLimit, activeRankedCount: keep.size, demotedCount: demoteIds.length, startedAt: startedAt.toISOString(), finishedAt: new Date().toISOString() };
    return lastRunSummary;
  } catch (err) { lastRunSummary = { error: err.message, startedAt: startedAt.toISOString() }; throw err; }
  finally { rankingRunning = false; }
};

export const runExpiredPollCleanup = async () => {
  if (cleanupRunning) return { skipped: true, reason: "Cleanup already running" };
  cleanupRunning = true;
  try {
    const now = new Date();
    // Archived polls are retained for 24 hours after moderation, then purged.
    const ids = (await Poll.find({ $or: [{ status: "expired", expiresAt: { $lte: now } }, { status: "archived", updatedAt: { $lte: new Date(now.getTime() - 24 * 3600_000) } }] }).select("_id").lean()).map(p => p._id);
    let deletedVotes = 0, deletedComments = 0, deletedPolls = 0;
    if (ids.length) {
      const votes = await Vote.deleteMany({ pollId: { $in: ids } }); deletedVotes = votes.deletedCount || 0;
      const comments = await Comment.deleteMany({ pollId: { $in: ids } }); deletedComments = comments.deletedCount || 0;
      const polls = await Poll.deleteMany({ _id: { $in: ids } }); deletedPolls = polls.deletedCount || 0;
    }
    return { deletedPolls, deletedVotes, deletedComments, finishedAt: new Date().toISOString() };
  } finally { cleanupRunning = false; }
};

export const runPollRankingAndCleanup = async (options = {}) => ({ ranking: await runPollRanking(options), cleanup: await runExpiredPollCleanup() });

export const startPollAutomationCron = () => {
  if (cronStarted) return;
  cronStarted = true;
  cron.schedule("0 * * * *", () => runExpiredPollCleanup().catch(err => console.error("Hourly poll cleanup failed:", err.message)), { timezone: "Asia/Dhaka" });
  cron.schedule("0 0,12 * * *", () => runPollRanking().catch(err => console.error("Poll ranking failed:", err.message)), { timezone: "Asia/Dhaka" });
};
