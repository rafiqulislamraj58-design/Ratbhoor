import mongoose from "mongoose";

export const REPORT_REASONS = [
  "Harassment or Abuse",
  "Spam or Scam",
  "Hate Speech",
  "NSFW or Explicit Content",
  "Self-Harm or Crisis",
  "Other",
];

const reportSchema = new mongoose.Schema(
  {
    targetType: {
      type: String,
      enum: ["poll", "comment", "nightowl_room"],
      required: true,
      index: true,
    },
    targetId: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
      index: true,
    },
    reporterHash: {
      type: String,
      required: true,
      index: true,
    },
    reason: {
      type: String,
      enum: REPORT_REASONS,
      required: true,
    },
    details: {
      type: String,
      trim: true,
      maxlength: 300,
      default: "",
    },
    status: {
      type: String,
      enum: ["open", "reviewed", "actioned", "dismissed"],
      default: "open",
      index: true,
    },
  },
  { timestamps: true }
);

reportSchema.index({ targetType: 1, targetId: 1, reporterHash: 1 }, { unique: true });

export const Report = mongoose.model("Report", reportSchema);