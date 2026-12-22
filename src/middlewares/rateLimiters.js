import { rateLimit, ipKeyGenerator } from "express-rate-limit";

const keyBySessionOrIp = (req) => {
  const sessionId = req.headers["x-session-id"];
  if (typeof sessionId === "string" && sessionId.trim().length > 0) {
    return `sid:${sessionId.trim()}`;
  }
  return `ip:${ipKeyGenerator(req.ip)}`;
};

const createLimiter = ({ windowMs, max, message, useSessionKey = false }) =>
  rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    ...(useSessionKey ? { keyGenerator: keyBySessionOrIp } : {}),
    handler: (_req, res) => {
      res.status(429).json({
        success: false,
        message,
      });
    },
  });

export const sessionInitLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  max: 30,
  message: "Too many session requests. Please try again later.",
});

export const writeActionLimiter = createLimiter({
  windowMs: 60 * 1000,
  max: 25,
  useSessionKey: true,
  message: "Too many actions in a short time. Slow down a bit.",
});

export const reportLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  max: 15,
  useSessionKey: true,
  message: "Report limit reached. Please try again later.",
});

export const adminActionLimiter = createLimiter({
  windowMs: 60 * 1000,
  max: 60,
  message: "Too many admin requests.",
});