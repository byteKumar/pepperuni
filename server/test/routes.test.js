// Checks that protected routes refuse requests before any controller or
// database code runs, so no MongoDB connection is needed.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const express = require("express");
const jwt = require("jsonwebtoken");

process.env.JWT_SECRET = "test-secret";

const resumeRoutes = require("../routes/resumeRoutes");
const profileRoutes = require("../routes/profileRoutes");
const editResumeRoutes = require("../routes/editResumeRoutes");
const requireSelf = require("../middleware/requireSelf");

const USER_A = "64b000000000000000000001";
const USER_B = "64b000000000000000000002";
const tokenFor = (id) => jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: "1h" });
const uploadsDir = path.join(__dirname, "../uploads");

let server;
let baseUrl;

test.before(async () => {
  const app = express();
  app.use(express.json());
  app.use("/api/profile", profileRoutes);
  app.use("/api", resumeRoutes);
  app.use("/api/resumes", editResumeRoutes);
  await new Promise((resolve) => {
    server = app.listen(0, resolve);
  });
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

test.after(() => {
  // fetch keeps connections alive; close them so the test process can exit
  server.closeAllConnections();
  server.close();
});

const call = (method, url, { token, body } = {}) =>
  fetch(baseUrl + url, {
    method,
    headers: {
      ...(token && { Authorization: `Bearer ${token}` }),
      ...(body && !(body instanceof FormData) && { "Content-Type": "application/json" }),
    },
    body: body instanceof FormData ? body : body && JSON.stringify(body),
  });

test("upload without a token is refused before the file is saved", async () => {
  const before = fs.readdirSync(uploadsDir).length;
  const form = new FormData();
  form.append("file", new Blob(["%PDF-1.4 test"], { type: "application/pdf" }), "resume.pdf");
  form.append("job_description", "Product manager");

  const res = await call("POST", "/api/main_job", { body: form });

  assert.equal(res.status, 401);
  assert.equal(fs.readdirSync(uploadsDir).length, before);
});

test("upload with a forged token is refused", async () => {
  const forged = jwt.sign({ id: USER_A }, "wrong-secret");
  const res = await call("POST", "/api/main_job", { token: forged });
  assert.equal(res.status, 401);
});

test("resume history needs a token for the same user", async () => {
  assert.equal((await call("GET", `/api/resumes/user/${USER_B}`)).status, 401);
  const res = await call("GET", `/api/resumes/user/${USER_B}`, { token: tokenFor(USER_A) });
  assert.equal(res.status, 403);
});

test("profile routes need a token for the same user", async () => {
  const token = tokenFor(USER_A);
  assert.equal((await call("GET", `/api/profile/${USER_B}`)).status, 401);
  assert.equal((await call("GET", `/api/profile/${USER_B}`, { token })).status, 403);
  assert.equal(
    (await call("PUT", `/api/profile/${USER_B}`, { token, body: { phone: "1" } })).status,
    403
  );
  assert.equal(
    (
      await call("POST", `/api/profile/${USER_B}/change-password`, {
        token,
        body: { currentPassword: "x", newPassword: "y" },
      })
    ).status,
    403
  );
});

test("the edit-resume endpoint needs a token", async () => {
  const res = await call("POST", "/api/resumes/edit-resume", {
    body: { resumeText: "x", jobDescription: "y" },
  });
  assert.equal(res.status, 401);
});

test("requireSelf lets the owner through", () => {
  let nextCalled = false;
  requireSelf({ user: { id: USER_A }, params: { user_id: USER_A } }, {}, () => {
    nextCalled = true;
  });
  assert.equal(nextCalled, true);
});
