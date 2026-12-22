import { Router } from "express";
import { initSession, getCurrentSession } from "./session.controller.js";
import { requireSession } from "../../middlewares/sessionAuth.js";
import { sessionInitLimiter } from "../../middlewares/rateLimiters.js";

const router = Router();

router.post("/init", sessionInitLimiter, initSession);
router.get("/me", requireSession, getCurrentSession);

export default router;