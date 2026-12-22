import mongoose from "mongoose";

export const POLL_CATEGORIES = [
  "Trending",
  "Local & Community",
  "Student Life",
  "Education",
  "Career",
  "Cricket & Sports",
  "Relationship",
  "Entertainment",
  "Technology",
  "Daily Life",
  "Funny & Random",
  "Stress & Feelings",
];

const optionSchema = new mongoose.Schema(
  {
    text: { type: String, required: true, trim: true, maxlength: 100 },
    votesCount: { type: Number, default: 0, min: 0 },
  },
  { _id: true }
);

const pollSchema = new mongoose.Schema(
  {
    question: { type: String, required: true, trim: true, maxlength: 200 },
    type: { type: String, enum: ["single", "multiple"], required: true },
    category: { type: String, enum: POLL_CATEGORIES, required: true },
    options: {
      type: [optionSchema],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length >= 2 && arr.length <= 6,
        message: "Poll must have between 2 and 6 options",
      },
    },
    creatorHash: { type: String, required: true, index: true },
    totalVotes: { type: Number, default: 0, min: 0 },
    commentsCount: { type: Number, default: 0, min: 0 },
    popularityScore: { type: Number, default: 0, index: true },
    status: { type: String, enum: ["active", "expired", "archived"], default: "active", index: true },
    expiresAt: { type: Date, required: true, index: true },
  },
  { timestamps: true }
);

pollSchema.index({ status: 1, category: 1, popularityScore: -1, createdAt: -1 });
pollSchema.index({ status: 1, expiresAt: 1 });

export const Poll = mongoose.model("Poll", pollSchema);