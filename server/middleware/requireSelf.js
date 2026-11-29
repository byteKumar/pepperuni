// Lets a request through only when the :user_id in the URL is the logged-in user.
// Runs after authMiddleware, which puts the JWT payload on req.user.
module.exports = (req, res, next) => {
  const tokenUserId = req.user && req.user.id ? String(req.user.id) : null;

  if (!tokenUserId) {
    return res.status(401).json({
      status: "error",
      message: "Authentication required",
    });
  }

  if (String(req.params.user_id) !== tokenUserId) {
    return res.status(403).json({
      status: "error",
      message: "You can only access your own account",
    });
  }

  next();
};
