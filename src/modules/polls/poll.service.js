import mongoose from "mongoose";
import { Poll } from "./poll.model.js";
import { Vote } from "./vote.model.js";
import { AppError } from "../../utils/AppError.js";

const POLL_MAX_LIFETIME_MS = 24 * 60 * 60 * 1000;

export const createPollService = async ({ payload, creatorHash }) => {
  const uniqueOptions = [...new Set(payload.options.map((o) => o.trim()))];
  if (uniqueOptions.length < 2) {
    throw new AppError("Options must be unique (at least 2 distinct options)", 400);
  }

  const now = Date.now();
  const poll = await Poll.create({
    question: payload.question,
    type: payload.type,
    category: payload.category,
    options: uniqueOptions.map((text) => ({ text, votesCount: 0 })),
    creatorHash,
    expiresAt: new Date(now + POLL_MAX_LIFETIME_MS),
  });

  return poll;
};

const formatPollForResponse = (poll) => {
  const total = poll.totalVotes || 0;
  return {
    id: poll._id,
    question: poll.question,
    type: poll.type,
    category: poll.category,
    options: poll.options.map((opt) => ({
      id: opt._id,
      text: opt.text,
      votesCount: opt.votesCount,
      percentage: total > 0 ? Number(((opt.votesCount / total) * 100).toFixed(1)) : 0,
    })),
    totalVotes: total,
    commentsCount: poll.commentsCount || 0,
    popularityScore: poll.popularityScore || 0,
    status: poll.status,
    expiresAt: poll.expiresAt,
    createdAt: poll.createdAt,
  };
};

export const listPollsService = async ({ category, page = 1, limit = 10 }) => {
  const filter = { status: "active", expiresAt: { $gt: new Date() } };
  if (category) filter.category = category;
  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.min(50, Math.max(1, Number(limit) || 10));
  const skip = (safePage - 1) * safeLimit;
  const [items, totalItems] = await Promise.all([
    Poll.find(filter).sort({ popularityScore: -1, createdAt: -1 }).skip(skip).limit(safeLimit).lean(),
    Poll.countDocuments(filter),
  ]);
  return {
    items: items.map(formatPollForResponse),
    pagination: { page: safePage, limit: safeLimit, totalItems, totalPages: Math.ceil(totalItems / safeLimit) },
  };
};

export const getPollByIdService = async (pollId) => {
  const poll = await Poll.findById(pollId);
  if (!poll) {
    throw new AppError("Poll not found", 404);
  }

  if (poll.status === "active" && poll.expiresAt <= new Date()) {
    poll.status = "expired";
    await poll.save();
    throw new AppError("This poll has expired", 410);
  }

  if (poll.status !== "active") {
    throw new AppError("This poll is no longer active", 410);
  }

  return formatPollForResponse(poll);
};

export const votePollService = async ({ pollId, voterHash, optionIds }) => {
  const uniqueOptionIds = [...new Set(optionIds.map(String))];
  const session = await mongoose.startSession();
  let response;
  try {
    await session.withTransaction(async () => {
      const poll = await Poll.findOne({ _id: pollId, status: "active", expiresAt: { $gt: new Date() } }).session(session);
      if (!poll) {
        const exists = await Poll.exists({ _id: pollId }).session(session);
        throw new AppError(exists ? "This poll is no longer active" : "Poll not found", exists ? 410 : 404);
      }
      if (poll.type === "single" && uniqueOptionIds.length !== 1) {
        throw new AppError("Single-choice poll allows exactly one option", 400);
      }
      const validIds = new Set(poll.options.map((option) => String(option._id)));
      if (!uniqueOptionIds.every((id) => validIds.has(id))) throw new AppError("One or more optionIds do not belong to this poll", 400);
      const optionObjectIds = uniqueOptionIds.map((id) => new mongoose.Types.ObjectId(id));
      await Vote.create([{ pollId: poll._id, voterHash, optionIds: optionObjectIds }], { session });
      const updated = await Poll.findOneAndUpdate(
        { _id: poll._id, status: "active", expiresAt: { $gt: new Date() } },
        { $inc: { totalVotes: 1, "options.$[opt].votesCount": 1 } },
        { new: true, arrayFilters: [{ "opt._id": { $in: optionObjectIds } }], session }
      );
      if (!updated) throw new AppError("Poll became inactive while recording vote", 409);
      response = formatPollForResponse(updated);
    });
  } catch (err) {
    if (err?.code === 11000) throw new AppError("You have already voted on this poll", 409);
    throw err;
  } finally {
    await session.endSession();
  }
  return response;
};
