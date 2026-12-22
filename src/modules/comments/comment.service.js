import mongoose from "mongoose";
import { Comment } from "./comment.model.js";
import { Poll } from "../polls/poll.model.js";
import { AppError } from "../../utils/AppError.js";

export const createCommentService = async ({
  pollId,
  authorHash,
  authorName,
  body,
  parentId = null,
}) => {
  const poll = await Poll.findById(pollId);
  if (!poll) {
    throw new AppError("Poll not found", 404);
  }

  const now = new Date();
  if (poll.status === "active" && poll.expiresAt <= now) {
    poll.status = "expired";
    await poll.save();
    throw new AppError("This poll has expired", 410);
  }

  if (poll.status !== "active") {
    throw new AppError("This poll is no longer active", 410);
  }

  let parentObjectId = null;
  if (parentId) {
    const parentComment = await Comment.findOne({
      _id: parentId,
      pollId: poll._id,
      status: { $ne: "hidden" },
    });
    if (!parentComment) {
      throw new AppError("Parent comment not found on this poll", 404);
    }
    parentObjectId = parentComment._id;
  }

  const comment = await Comment.create({
    pollId: poll._id,
    parentId: parentObjectId,
    authorHash,
    authorName,
    body,
    status: "active",
    expiresAt: poll.expiresAt,
  });

  await Poll.updateOne({ _id: poll._id }, { $inc: { commentsCount: 1 } });

  return {
    id: comment._id,
    pollId: comment.pollId,
    parentId: comment.parentId,
    authorName: comment.authorName,
    body: comment.body,
    createdAt: comment.createdAt,
    expiresAt: comment.expiresAt,
  };
};

export const listCommentsService = async (pollId, page = 1, limit = 50) => {
  const poll = await Poll.findById(pollId).select("_id status expiresAt");
  if (!poll) {
    throw new AppError("Poll not found", 404);
  }

  if (poll.status !== "active" || poll.expiresAt <= new Date()) {
    throw new AppError("Comments are unavailable for inactive polls", 410);
  }
  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.min(50, Math.max(1, Number(limit) || 50));
  const rootsPage = await Comment.find({ pollId: poll._id, parentId: null, status: "active" })
    .sort({ createdAt: 1 }).skip((safePage - 1) * safeLimit).limit(safeLimit)
    .select("_id pollId parentId authorName body createdAt expiresAt").lean();
  const rootIds = rootsPage.map((item) => item._id);
  const allComments = [...rootsPage];
  let parentIds = rootIds;
  // Fetch reply levels iteratively so nested replies are not silently lost.
  for (let depth = 0; depth < 8 && parentIds.length; depth += 1) {
    const children = await Comment.find({ pollId: poll._id, parentId: { $in: parentIds }, status: "active" })
      .sort({ createdAt: 1 }).select("_id pollId parentId authorName body createdAt expiresAt").lean();
    if (!children.length) break;
    allComments.push(...children);
    parentIds = children.map(item => item._id);
  }
  const map = new Map();
  const roots = [];
  for (const doc of allComments) {
    map.set(String(doc._id), { id: doc._id, pollId: doc.pollId, parentId: doc.parentId, authorName: doc.authorName, body: doc.body, createdAt: doc.createdAt, expiresAt: doc.expiresAt, replies: [] });
  }
  for (const node of map.values()) {
    if (node.parentId && map.has(String(node.parentId))) map.get(String(node.parentId)).replies.push(node);
    else if (!node.parentId) roots.push(node);
  }
  return roots;
};