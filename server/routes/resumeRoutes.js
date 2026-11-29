const express = require("express");
const multer = require("multer");
const fs = require("fs");
const path = require("path");
const { mainJob, getUserResumes, deleteResume } = require("../controllers/resumeController.js");
const authMiddleware = require("../middleware/authMiddleware");
const requireSelf = require("../middleware/requireSelf");

const router = express.Router();

// Ensure uploads directory exists
const uploadsDir = path.join(__dirname, "../uploads");
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

// Multer setup for file upload
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadsDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
    const ext = path.extname(file.originalname) || ".pdf";
    cb(null, `resume-${uniqueSuffix}${ext}`);
  },
});

const upload = multer({ 
  storage,
  limits: {
    fileSize: 50 * 1024 * 1024, // 50MB limit
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = [".pdf", ".doc", ".docx"];
    const ext = path.extname(file.originalname).toLowerCase();
    if (allowedTypes.includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error("Invalid file type. Only PDF, DOC, and DOCX files are allowed."));
    }
  },
});

// Define the /api/main_job route
// Auth runs before multer so an unauthenticated upload is never written to disk.
router.post("/main_job", authMiddleware, upload.single("file"), mainJob);

// Define the route to get user resumes
// This route is at /api/resumes/user/:user_id
router.get("/resumes/user/:user_id", authMiddleware, requireSelf, getUserResumes);

// Define the route to delete a resume
// This route is at /api/resumes/delete/:resume_id
router.delete("/resumes/delete/:resume_id", authMiddleware, deleteResume);

module.exports = router;
