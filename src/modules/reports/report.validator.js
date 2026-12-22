import { z } from "zod";
import { REPORT_REASONS } from "./report.model.js";

export const createReportSchema = z.object({
  targetType: z.enum(["poll", "comment", "nightowl_room"]),
  targetId: z.string().trim().min(1, "targetId is required").max(120),
  reason: z.enum(REPORT_REASONS),
  details: z.string().trim().max(300).optional().default(""),
});

export const updateReportStatusSchema = z.object({
  status: z.enum(["open", "reviewed", "actioned", "dismissed"]),
});

export const moderateReportSchema = z.object({
  action: z.enum(["dismiss", "hide_poll", "hide_comment"]),
});