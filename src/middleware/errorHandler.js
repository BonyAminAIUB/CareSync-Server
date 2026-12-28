export function notFound(req, res) {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);

  let status = err.status || err.statusCode || 500;
  let message = err.message || "Internal server error";

  if (err.type === "entity.parse.failed" || err instanceof SyntaxError) {
    status = 400;
    message = "Invalid JSON payload.";
  }

  if (err.code === 11000) {
    status = 409;
    message = "A record with these details already exists.";
  }

  if (status >= 500) {
    console.error(`[error] ${req.method} ${req.originalUrl}:`, err.message);
    if (process.env.NODE_ENV !== "production") {
      console.error(err.stack);
    } else {
      message = "An unexpected server error occurred. Please try again.";
    }
  }

  const payload = { success: false, message };
  if (process.env.NODE_ENV !== "production" && status >= 500 && err.stack) {
    payload.stack = err.stack;
  }
  res.status(status).json(payload);
}
