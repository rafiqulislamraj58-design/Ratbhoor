import { z } from "zod";
import { POLL_CATEGORIES } from "./poll.model.js";
import mongoose from "mongoose";
import { containsExternalLink } from "../../utils/contentSafety.js";
export const createPollSchema = z.object({
  question: z.string().trim().min(5, "Question is too short").max(200).refine((v) => !containsExternalLink(v), "Links are not allowed in poll questions"),
  type: z.enum(["single", "multiple"]),
  category: z.enum(POLL_CATEGORIES),
  options: z
    .array(z.string().trim().min(1, "Option cannot be empty").max(100).refine((v) => !containsExternalLink(v), "Links are not allowed in poll options"))
    .min(2, "At least 2 options required")
    .max(6, "At most 6 options allowed"),
});

const objectIdSchema = z
  .string()
  .refine((val) => mongoose.Types.ObjectId.isValid(val), "Invalid option id");

export const votePollSchema = z.object({
  optionIds: z.array(objectIdSchema).min(1).max(6),
});