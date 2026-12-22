import mongoose from "mongoose";
import { POLL_CATEGORIES } from "./poll.model.js";
import { createPollSchema, votePollSchema } from "./poll.validator.js";
import {
  createPollService,
  listPollsService,
  getPollByIdService,
  votePollService,
} from "./poll.service.js";
import { emitPollVoteUpdated } from "../../sockets/socket.js";
import { AppError } from "../../utils/AppError.js";

const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

const parseZodOrThrow = (schema, data) => {
  const parsed = schema.safeParse(data);
  if (!parsed.success) {
    const message = parsed.error.issues.map((issue) => issue.message).join(", ");
    throw new AppError(message, 400);
  }
  return parsed.data;
};

const assertObjectId = (id, label = "id") => {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError(`Invalid ${label}`, 400);
  }
};

export const createPoll = asyncHandler(async (req, res) => {
  const payload = parseZodOrThrow(createPollSchema, req.body);

  const poll = await createPollService({
    payload,
    creatorHash: req.session.sessionHash,
  });

  res.status(201).json({
    success: true,
    poll: {
      id: poll._id,
      question: poll.question,
      type: poll.type,
      category: poll.category,
      options: poll.options,
      totalVotes: poll.totalVotes,
      commentsCount: poll.commentsCount,
      popularityScore: poll.popularityScore,
      status: poll.status,
      expiresAt: poll.expiresAt,
      createdAt: poll.createdAt,
    },
  });
});

export const listPolls = asyncHandler(async (req, res) => {
  const category =
    typeof req.query.category === "string" && POLL_CATEGORIES.includes(req.query.category)
      ? req.query.category
      : undefined;

  const result = await listPollsService({
    category,
    page: req.query.page,
    limit: req.query.limit,
  });

  res.status(200).json({
    success: true,
    ...result,
  });
});

export const getPollById = asyncHandler(async (req, res) => {
  const { id } = req.params;
  assertObjectId(id, "poll id");

  const poll = await getPollByIdService(id);
  res.status(200).json({
    success: true,
    poll,
  });
});

export const votePoll = asyncHandler(async (req, res) => {
  const { id } = req.params;
  assertObjectId(id, "poll id");

  const { optionIds } = parseZodOrThrow(votePollSchema, req.body);

  const poll = await votePollService({
    pollId: id,
    voterHash: req.session.sessionHash,
    optionIds,
  });

  emitPollVoteUpdated(poll);

  res.status(200).json({
    success: true,
    message: "Vote recorded",
    poll,
  });
});