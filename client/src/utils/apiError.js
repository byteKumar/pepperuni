// Turns an axios error into a message a user can act on, so a server that is
// down or still waking up never looks like a wrong password.

// Render's free plan puts the backend to sleep after 15 idle minutes, and
// waking it can take about a minute. Login and signup wait this long at most.
export const AUTH_TIMEOUT_MS = 90000;

// After this long, tell the user the server may be waking up.
export const SLOW_HINT_MS = 8000;

export function apiErrorMessage(error, fallback) {
  if (error.code === "ECONNABORTED" || error.code === "ETIMEDOUT") {
    return "The server is taking too long to respond. Please try again in a minute.";
  }

  // No response at all: network down, server unreachable, or blocked by CORS
  if (!error.response) {
    return "Can't reach the PepperUni server right now. Please try again in a few minutes.";
  }

  const data = error.response.data || {};
  if (data.error || data.message) {
    return data.error || data.message;
  }

  if (error.response.status >= 500) {
    return "The PepperUni server had a problem. Please try again in a few minutes.";
  }

  return fallback;
}
