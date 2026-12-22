import { z } from "zod";
import mongoose from "mongoose";
import { containsExternalLink } from "../../utils/contentSafety.js";

export const createCommentSchema = z.object({
  body: z
    .string()
    .trim()
    .min(1, "Comment cannot be empty")
    .max(400, "Comment must be 400 characters or fewer")
    .refine((val) => !containsExternalLink(val), "External links are not allowed"),
  parentId: z
    .union([
      z.string().refine((val) => mongoose.Types.ObjectId.isValid(val), "Invalid parentId"),
      z.null(),
    ])
    .optional(),
});