const express = require("express");
const { getProfile, updateProfile, changePassword } = require("../controllers/profileController");
const authMiddleware = require("../middleware/authMiddleware");
const requireSelf = require("../middleware/requireSelf");

const router = express.Router();

// Every profile route needs a valid token for the same user as :user_id
const ownAccountOnly = [authMiddleware, requireSelf];

// Get user profile
router.get("/:user_id", ownAccountOnly, getProfile);

// Update user profile
router.put("/:user_id", ownAccountOnly, updateProfile);

// Change password
router.post("/:user_id/change-password", ownAccountOnly, changePassword);

module.exports = router;
