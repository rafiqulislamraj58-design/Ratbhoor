export const errorHandler = (err, req, res, next) => {
  let statusCode = err.statusCode || 500;
  let message = err.isOperational ? err.message : "Internal Server Error";
  let isOperational = Boolean(err.isOperational);

  // 1. CORS rejection -> 403
  if (err?.message === "Not allowed by CORS") {
    statusCode = 403;
    message = "Origin not allowed by CORS";
    isOperational = true;
  }

  // 2. Invalid MongoDB ObjectId -> 400
  if (err?.name === "CastError") {
    statusCode = 400;
    message = "Invalid resource ID";
    isOperational = true;
  }

  // 3. Duplicate key (e.g., duplicate report) -> 409
  if (err?.code === 11000) {
    statusCode = 409;
    message = "Duplicate record";
    isOperational = true;
  }

  // 4. Payload too large (express.json limit) -> 413
  if (err?.type === "entity.too.large") {
    statusCode = 413;
    message = "Request payload too large";
    isOperational = true;
  }

  // Sensitive headers/body leak না করে minimal log
  console.error({
    method: req.method,
    path: req.originalUrl,
    statusCode,
    errName: err?.name,
    msg: isOperational ? message : err?.message,
  });

  res.status(statusCode).json({
    success: false,
    message,
  });
};