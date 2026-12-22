import mongoose from "mongoose";

export const getHealth = (req, res) => {
  const dbReady = mongoose.connection.readyState === 1;
  res.status(dbReady ? 200 : 503).json({
    success: dbReady,
    service: "raatbhore-backend",
    timezone: "Asia/Dhaka",
    dbConnected: dbReady,
    serverTime: new Date().toISOString(),
  });
};