import express from "express";
import helmet from "helmet";
import cors from "cors";
import { rateLimit } from "express-rate-limit";
import healthRoutes from "./modules/health/health.routes.js";
import sessionRoutes from "./modules/session/session.routes.js";
import pollRoutes from "./modules/polls/poll.routes.js";
import { errorHandler } from "./middlewares/errorHandler.js";
import nightOwlRoutes from "./modules/nightowl/nightowl.routes.js";
import reportRoutes from "./modules/reports/report.routes.js";

const app = express();
// Configure to the actual number of trusted reverse proxies in production.
app.set("trust proxy", process.env.TRUST_PROXY === "false" ? false : (Number(process.env.TRUST_PROXY) || 1));

app.use(helmet());
const allowedOrigins = (process.env.CLIENT_URLS || process.env.CLIENT_URL || "http://localhost:5173")
  .split(",")
  .map((o) => o.trim())
  .filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin) return callback(null, true);
      if (allowedOrigins.includes(origin)) return callback(null, true);
      return callback(new Error("Not allowed by CORS"));
    },
    credentials: true,
    methods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "x-session-id", "x-admin-key"],
  })
);
app.use(express.json({ limit: "16kb" }));

app.use(
  "/api",
  rateLimit({
    windowMs: 60 * 1000,
    max: 120,
    standardHeaders: true,
    legacyHeaders: false,
  })
);

app.use("/api/health", healthRoutes);
app.use("/api/session", sessionRoutes);
app.use("/api/polls", pollRoutes);

app.use("/api/nightowl", nightOwlRoutes);
app.use("/api/reports", reportRoutes);
app.use((req, res) => {
  res.status(404).json({ success: false, message: "Route not found" });
});

app.use(errorHandler);

export default app;