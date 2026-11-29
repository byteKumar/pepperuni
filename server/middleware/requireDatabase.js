const { isDatabaseConnected } = require("../config/database");

const MESSAGE =
  "PepperUni can't reach its database right now. Please try again in a few minutes.";

// Answers 503 at once while MongoDB is unavailable, instead of letting
// requests wait on the database. Both keys are set because different
// client pages read different ones.
module.exports = (req, res, next) => {
  if (isDatabaseConnected()) return next();
  res.status(503).json({ status: "error", message: MESSAGE, error: MESSAGE });
};
