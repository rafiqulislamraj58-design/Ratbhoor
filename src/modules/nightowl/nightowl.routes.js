import { Router } from "express";
import { getNightOwlStatus } from "./nightowl.controller.js";

const router = Router();

router.get("/status", getNightOwlStatus);

export default router;