require("dotenv").config();
const { createApp } = require("./app");
const { connectWithRetry } = require("./config/database");

const PORT = process.env.PORT || 5001;

// MongoDB connection options
const mongooseOptions = {
  serverSelectionTimeoutMS: 30000, // 30 seconds timeout
  socketTimeoutMS: 45000, // 45 seconds socket timeout
  connectTimeoutMS: 30000, // 30 seconds connection timeout
};

const app = createApp();

// Start listening right away, even if MongoDB is down. Exiting instead made
// Render retry the wake-up for minutes while the browser waited. Until the
// database connects, API routes answer 503 with a clear message.
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});

connectWithRetry(process.env.MONGODB_URI, mongooseOptions);
