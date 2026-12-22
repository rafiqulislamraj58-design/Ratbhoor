import { timingSafeEqual } from "node:crypto";
import { AppError } from "../utils/AppError.js";

export const requireAdminKey = (req, res, next) => {
  const supplied = req.get("x-admin-key") || "";
  const expected = process.env.ADMIN_API_KEY || "";
  const valid = supplied.length > 0 && expected.length > 0 &&
    Buffer.byteLength(supplied) === Buffer.byteLength(expected) &&
    timingSafeEqual(Buffer.from(supplied), Buffer.from(expected));
  if (!valid) return next(new AppError("Unauthorized admin access", 401));
  return next();
};
