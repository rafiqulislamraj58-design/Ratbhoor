import {
  hashSessionId,
  generateDisplayName,
  isValidSessionIdFormat,
} from "../modules/session/session.service.js";
import { AppError } from "../utils/AppError.js";

export const requireSession = (req, res, next) => {
  const sessionId = req.header("x-session-id");

  if (!isValidSessionIdFormat(sessionId)) {
    return next(
      new AppError("Valid x-session-id header is required. Call /api/session/init first.", 401)
    );
  }

  const sessionHash = hashSessionId(sessionId);
  req.session = {
    sessionHash,
    displayName: generateDisplayName(sessionHash),
  };

  return next();
};