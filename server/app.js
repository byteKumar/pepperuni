const express = require("express");
const cors = require("cors");
const { buildCorsOptions } = require("./config/cors");
const { databaseStatus } = require("./config/database");
const requireDatabase = require("./middleware/requireDatabase");

const authRoutes = require("./routes/authRoutes");
const profileRoutes = require("./routes/profileRoutes");
const resumeRoutes = require("./routes/resumeRoutes");
const editResumeRoutes = require("./routes/editResumeRoutes");

function createApp() {
  const app = express();

  // Handle CORS - only the origins in CORS_ORIGIN (comma-separated) are allowed.
  // It runs first so error responses below still carry CORS headers and the
  // browser can show their message.
  app.use(cors(buildCorsOptions()));
  app.use(express.json());

  // Answers even when the database is down, so the service is reachable and
  // its state is visible.
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok", database: databaseStatus() });
  });

  // Every other API route needs MongoDB
  app.use("/api", requireDatabase);

  app.use("/api/auth", authRoutes);
  app.use("/api/profile", profileRoutes);
  app.use("/api", resumeRoutes);
  app.use("/api/resumes", editResumeRoutes);

  return app;
}

module.exports = { createApp };
