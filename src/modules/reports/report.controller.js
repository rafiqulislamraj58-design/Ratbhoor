import mongoose from "mongoose";
import { createReportSchema, updateReportStatusSchema } from "./report.validator.js";
import {
  createReportService,
  listReportsService,
  updateReportStatusService,
} from "./report.service.js";
import { AppError } from "../../utils/AppError.js";
import { moderateReportService } from "./report.service.js";
import { moderateReportSchema } from "./report.validator.js";

const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

export const createReport = asyncHandler(async (req, res) => {
  const parsed = createReportSchema.safeParse(req.body);
  if (!parsed.success) {
    const msg = parsed.error.issues.map((i) => i.message).join(", ");
    throw new AppError(msg, 400);
  }

  const report = await createReportService({
    ...parsed.data,
    reporterHash: req.session.sessionHash,
  });

  res.status(201).json({
    success: true,
    report,
  });
});

export const listReports = asyncHandler(async (req, res) => {
  const reports = await listReportsService({
    status: req.query.status,
    targetType: req.query.targetType,
    limit: req.query.limit,
  });

  res.status(200).json({
    success: true,
    reports,
  });
});

export const updateReportStatus = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError("Invalid report id", 400);
  }

  const parsed = updateReportStatusSchema.safeParse(req.body);
  if (!parsed.success) {
    const msg = parsed.error.issues.map((i) => i.message).join(", ");
    throw new AppError(msg, 400);
  }

  const report = await updateReportStatusService(id, parsed.data.status);
  res.status(200).json({
    success: true,
    report,
  });
});
export const moderateReport = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError("Invalid report id", 400);
  }

  const parsed = moderateReportSchema.safeParse(req.body);
  if (!parsed.success) {
    const msg = parsed.error.issues.map((i) => i.message).join(", ");
    throw new AppError(msg, 400);
  }

  const result = await moderateReportService(id, parsed.data.action);
  res.status(200).json({
    success: true,
    ...result,
  });
});