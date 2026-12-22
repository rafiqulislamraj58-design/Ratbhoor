
import express from "express";
import helmet from "helmet";
import cors from "cors";
import { rateLimit } from "express-rate-limit";

import healthRoutes from "./modules/health/health.routes.js";
import sessionRoutes from "./modules/session/session.routes.js";
import pollRoutes from "./modules/polls/poll.routes.js";
import nightOwlRoutes from "./modules/nightowl/nightowl.routes.js";
import reportRoutes from "./modules/reports/report.routes.js";

import { errorHandler } from "./middlewares/errorHandler.js";

const app = express();

// Trust proxy
app.set(
  "trust proxy",
  process.env.TRUST_PROXY === "false"
    ? false
    : Number(process.env.TRUST_PROXY) || 1
);

// Security headers
app.use(helmet());

// Allowed frontend origins
const defaultOrigins = [
  "http://localhost:3000",
  "http://localhost:5173",
  "https://raatbhor.vercel.app",
];

const allowedOrigins = (
  process.env.CLIENT_URLS || process.env.CLIENT_URL || defaultOrigins.join(",")
)
  .split(",")
  .map((origin) => origin.trim().replace(/\/$/, ""))
  .filter(Boolean);

// CORS configuration
const corsOptions = {
  origin(origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }

    console.warn(`Blocked CORS origin: ${origin}`);
    return callback(null, false);
  },

  credentials: true,

  methods: [
    "GET",
    "HEAD",
    "POST",
    "PUT",
    "PATCH",
    "DELETE",
    "OPTIONS",
  ],

  allowedHeaders: [
    "Content-Type",
    "Authorization",
    "x-session-id",
    "x-admin-key",
  ],

  optionsSuccessStatus: 204,
};

app.use(cors(corsOptions));

// Request body parser
app.use(express.json({ limit: "16kb" }));

// API rate limiter
app.use(
  "/api",
  rateLimit({
    windowMs: 60 * 1000,
    max: 120,
    standardHeaders: true,
    legacyHeaders: false,
  })
);

// API routes
app.use("/api/health", healthRoutes);
app.use("/api/session", sessionRoutes);
app.use("/api/polls", pollRoutes);
app.use("/api/nightowl", nightOwlRoutes);
app.use("/api/reports", reportRoutes);

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: "Route not found",
  });
});

// Global error handler
app.use(errorHandler);

export default app;
