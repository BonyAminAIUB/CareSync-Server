import "dotenv/config";
import app from "./src/app.js";
import { connectDB, DB_NAME } from "./src/config/db.js";

const PORT = process.env.PORT || 8000;

async function start() {
  try {
    await connectDB();
    console.log(`[caresync-server] Connected to MongoDB (database: ${DB_NAME})`);
    app.listen(PORT, () => {
      console.log(`[caresync-server] API listening on http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error("[caresync-server] Failed to start:", error.message);
    process.exit(1);
  }
}

if (process.env.NODE_ENV !== "production") {
  start();
}

export default app;
