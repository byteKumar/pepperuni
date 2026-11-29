const mongoose = require("mongoose");

const RETRY_DELAY_MS = 30000;

const STATES = {
  0: "disconnected",
  1: "connected",
  2: "connecting",
  3: "disconnecting",
};

function isDatabaseConnected() {
  return mongoose.connection.readyState === 1;
}

function databaseStatus() {
  return STATES[mongoose.connection.readyState] || "unknown";
}

// Keeps trying until the first connection succeeds. After that, mongoose
// reconnects on its own if the connection drops.
async function connectWithRetry(uri, options) {
  if (!uri) {
    console.error("MONGODB_URI is not set. API routes will answer 503 until it is.");
    return;
  }

  try {
    await mongoose.connect(uri, options);
    console.log("MongoDB connected successfully");
  } catch (err) {
    console.error(
      `MongoDB connection failed: ${err.message}. Check MONGODB_URI. Retrying in ${RETRY_DELAY_MS / 1000} s.`
    );
    setTimeout(() => connectWithRetry(uri, options), RETRY_DELAY_MS);
  }
}

module.exports = { isDatabaseConnected, databaseStatus, connectWithRetry };
