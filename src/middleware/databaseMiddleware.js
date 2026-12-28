import { connectDB } from "../config/db.js";
import { ensureAllIndexes } from "../config/indexes.js";

export async function databaseMiddleware(req, res, next) {
  try {
    await connectDB();
    await ensureAllIndexes();
    next();
  } catch (error) {
    next(error);
  }
}
