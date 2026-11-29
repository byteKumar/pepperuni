// Browsers may call the API only from the origins listed in CORS_ORIGIN
// (comma-separated). Without it, only the local React dev server is allowed.
const DEFAULT_ORIGINS = ["http://localhost:3000"];

function parseAllowedOrigins(value) {
  if (!value) return DEFAULT_ORIGINS;
  const origins = value
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
  return origins.length > 0 ? origins : DEFAULT_ORIGINS;
}

// Requests with no Origin header (curl, server-to-server) are not browser
// cross-origin requests, so CORS doesn't apply; the JWT checks still protect them.
function isOriginAllowed(origin, allowedOrigins) {
  return !origin || allowedOrigins.includes(origin);
}

function buildCorsOptions(envValue = process.env.CORS_ORIGIN) {
  const allowedOrigins = parseAllowedOrigins(envValue);
  return {
    origin(origin, callback) {
      // false (not an error) makes cors leave out the CORS headers,
      // so the browser blocks the response instead of the server returning a 500.
      callback(null, isOriginAllowed(origin, allowedOrigins));
    },
    credentials: true,
  };
}

module.exports = { parseAllowedOrigins, isOriginAllowed, buildCorsOptions };
