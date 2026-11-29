const express = require("express");
const router = express.Router();
const { editResumeController } = require("../controllers/editResumeController");
const authMiddleware = require("../middleware/authMiddleware");

// Define the route for editing a resume
// Requires login: each call spends OpenAI credit.
router.post("/edit-resume", authMiddleware, editResumeController);

module.exports = router;
