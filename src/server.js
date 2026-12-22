import "dotenv/config";
import http from "http";
import app from "./app.js";
import { connectDB } from "./config/db.js";
import { startPollAutomationCron, runExpiredPollCleanup } from "./jobs/pollAutomation.job.js";
import { initSocket } from "./sockets/socket.js";

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  try {
    await connectDB(process.env.MONGO_URI);

    const httpServer = http.createServer(app);
    initSocket(httpServer, process.env.CLIENT_URLS || process.env.CLIENT_URL || "http://localhost:5173");

    httpServer.listen(PORT, () => {
      console.log(`Server running on http://localhost:${PORT}`);
      startPollAutomationCron();
      // Startup performs safe expiry cleanup only; it never runs destructive ranking.
      runExpiredPollCleanup().catch((err) => console.error("Startup cleanup failed:", err.message));
    });
  } catch (error) {
    console.error("Failed to start server:", error.message);
    process.exit(1);
  }
};

startServer();