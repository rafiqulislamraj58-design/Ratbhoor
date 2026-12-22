import { Router } from "express";
import { requireSession } from "../../middlewares/sessionAuth.js";
import { requireAdminKey } from "../../middlewares/adminAuth.js";
import { writeActionLimiter, adminActionLimiter } from "../../middlewares/rateLimiters.js";
import commentRoutes from "../comments/comment.routes.js";
import { createPoll, listPolls, getPollById, votePoll } from "./poll.controller.js";
import { triggerPollMaintenance, getPollMaintenanceStatus } from "./poll.maintenance.controller.js";

const router = Router();
router.get("/maintenance/status", requireAdminKey, adminActionLimiter, getPollMaintenanceStatus);
router.post("/maintenance/run", requireAdminKey, adminActionLimiter, triggerPollMaintenance);
router.get("/", listPolls);
router.get("/:id", getPollById);
router.post("/", requireSession, writeActionLimiter, createPoll);
router.post("/:id/vote", requireSession, writeActionLimiter, votePoll);
router.use("/:pollId/comments", commentRoutes);
export default router;
