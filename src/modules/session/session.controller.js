import {
  generateSessionId,
  hashSessionId,
  generateDisplayName,
  isValidSessionIdFormat,
} from "./session.service.js";

export const initSession = (req, res, next) => {
  try {
    const existingId = req.header("x-session-id");
    const isExisting = isValidSessionIdFormat(existingId);
    const sessionId = isExisting ? existingId : generateSessionId();
    const sessionHash = hashSessionId(sessionId);
    const displayName = generateDisplayName(sessionHash);

    res.status(isExisting ? 200 : 201).json({
      success: true,
      isNew: !isExisting,
      sessionId,
      displayName,
      sessionHashPreview: `${sessionHash.slice(0, 10)}...`,
    });
  } catch (err) {
    next(err);
  }
};

export const getCurrentSession = (req, res) => {
  res.status(200).json({
    success: true,
    displayName: req.session.displayName,
    sessionHashPreview: `${req.session.sessionHash.slice(0, 10)}...`,
  });
};