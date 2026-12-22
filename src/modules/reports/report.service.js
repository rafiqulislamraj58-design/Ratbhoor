import { Report } from "./report.model.js";
import { Poll } from "../polls/poll.model.js";
import { Comment } from "../comments/comment.model.js";
import { AppError } from "../../utils/AppError.js";
import mongoose from "mongoose";
import { nightOwlStore } from "../nightowl/nightowl.queue.js";

const REPORT_STATUSES = ["open", "reviewed", "actioned", "dismissed"];

const formatReport = (report) => ({
  id: report._id,
  targetType: report.targetType,
  targetId: report.targetId,
  reason: report.reason,
  details: report.details,
  status: report.status,
  createdAt: report.createdAt,
  updatedAt: report.updatedAt,
});

export const createReportService = async ({
  targetType,
  targetId,
  reason,
  details,
  reporterHash,
}) => {
  if (targetType === "nightowl_room") {
    if (!/^no_[a-f0-9]{16}$/.test(targetId) || !nightOwlStore.rooms.has(targetId)) {
      throw new AppError("Night Owl room not found", 404);
    }
  } else {
    if (!mongoose.Types.ObjectId.isValid(targetId)) throw new AppError("Invalid target id", 400);
    const target = targetType === "poll" ? await Poll.exists({ _id: targetId }) : await Comment.exists({ _id: targetId });
    if (!target) throw new AppError("Report target not found", 404);
  }
  try {
    const report = await Report.create({
      targetType,
      targetId,
      reason,
      details,
      reporterHash,
    });

    return formatReport(report);
  } catch (err) {
    if (err?.code === 11000) {
      throw new AppError("You have already reported this item", 409);
    }
    throw err;
  }
};

export const listReportsService = async ({ status, targetType, limit = 50 }) => {
  const filter = {};

  if (status && REPORT_STATUSES.includes(status)) {
    filter.status = status;
  }

  if (targetType && ["poll", "comment", "nightowl_room"].includes(targetType)) {
    filter.targetType = targetType;
  }

  const safeLimit = Math.min(100, Math.max(1, Number(limit) || 50));

  return Report.find(filter)
    .sort({ createdAt: -1 })
    .limit(safeLimit)
    .select("_id targetType targetId reason details status createdAt updatedAt")
    .lean();
};

export const updateReportStatusService = async (reportId, status) => {
  if (!REPORT_STATUSES.includes(status)) {
    throw new AppError("Invalid report status", 400);
  }

  const updated = await Report.findByIdAndUpdate(
    reportId,
    { $set: { status } },
    { new: true }
  );

  if (!updated) {
    throw new AppError("Report not found", 404);
  }

  return formatReport(updated);
};

export const moderateReportService = async (reportId, action) => {
  const report = await Report.findById(reportId);
  if (!report) {
    throw new AppError("Report not found", 404);
  }

  let moderationResult = null;

  switch (action) {
    case "hide_poll": {
      if (report.targetType !== "poll") {
        throw new AppError("hide_poll is only supported for poll reports", 400);
      }

      const poll = await Poll.findByIdAndUpdate(
        report.targetId,
        { $set: { status: "archived" } },
        { new: true }
      );

      if (!poll) {
        throw new AppError("Target poll not found", 404);
      }

      report.status = "actioned";
      moderationResult = { pollId: poll._id, pollStatus: poll.status };
      break;
    }

    case "hide_comment": {
      if (report.targetType !== "comment") {
        throw new AppError("hide_comment is only supported for comment reports", 400);
      }

      const comment = await Comment.findByIdAndUpdate(
        report.targetId,
        { $set: { status: "hidden" } },
        { new: true }
      );

      if (!comment) {
        throw new AppError("Target comment not found", 404);
      }

      report.status = "actioned";
      moderationResult = { commentId: comment._id, commentStatus: comment.status };
      break;
    }

    case "dismiss": {
      report.status = "dismissed";
      moderationResult = { dismissed: true };
      break;
    }

    default:
      throw new AppError("Unsupported moderation action", 400);
  }

  await report.save();

  return {
    report: formatReport(report),
    moderation: moderationResult,
  };
};