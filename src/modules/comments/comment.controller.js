import mongoose from "mongoose";
import { createCommentSchema } from "./comment.validator.js";
import { createCommentService, listCommentsService } from "./comment.service.js";
import { emitDiscussionNew } from "../../sockets/socket.js";
import { AppError } from "../../utils/AppError.js";

const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

const assertObjectId = (id, label = "id") => {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError(`Invalid ${label}`, 400);
  }
};

export const createComment = asyncHandler(async (req, res) => {
  const { pollId } = req.params;
  assertObjectId(pollId, "poll id");

  const parsed = createCommentSchema.safeParse(req.body);
  if (!parsed.success) {
    const message = parsed.error.issues.map((issue) => issue.message).join(", ");
    throw new AppError(message, 400);
  }

  const comment = await createCommentService({
    pollId,
    authorHash: req.session.sessionHash,
    authorName: req.session.displayName,
    body: parsed.data.body,
    parentId: parsed.data.parentId ?? null,
  });

  emitDiscussionNew(pollId, comment);

  res.status(201).json({
    success: true,
    comment,
  });
});

export const listComments = asyncHandler(async (req, res) => {
  const { pollId } = req.params;
  assertObjectId(pollId, "poll id");

  const comments = await listCommentsService(pollId, req.query.page, req.query.limit);

  res.status(200).json({
    success: true,
    comments,
  });
});