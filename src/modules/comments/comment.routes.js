import { Router } from "express";
import { requireSession } from "../../middlewares/sessionAuth.js";
import { writeActionLimiter } from "../../middlewares/rateLimiters.js";
import { createComment, listComments } from "./comment.controller.js";

const router = Router({ mergeParams: true });

router.get("/", listComments);
router.post("/", requireSession, writeActionLimiter, createComment);

export default router;