// Runs editResume against a stubbed OpenAI call: no network, no API key needed.
const test = require("node:test");
const assert = require("node:assert/strict");
const axios = require("axios");
const { editResume } = require("../controllers/editResumeController");

const goodContent = JSON.stringify({
  tailored_resume: "JANE DOE\n- Led a data platform launch",
  suggestions: ["Add a metric"],
  score_breakdown: {
    relevance: 28,
    keywords: 22,
    formatting: 18,
    quantified_achievements: 12,
    language: 9,
  },
});

const reply = (content, finish_reason = "stop") => ({
  data: { choices: [{ finish_reason, message: { content } }] },
});

// Replaces axios.post with a queue of canned replies and records each request body.
function stubOpenAI(t, replies) {
  const requests = [];
  const original = axios.post;
  axios.post = async (url, body) => {
    requests.push(body);
    const next = replies.shift();
    if (next instanceof Error) throw next;
    return next;
  };
  t.after(() => {
    axios.post = original;
  });
  return requests;
}

test("asks for JSON and returns the summed score", async (t) => {
  const requests = stubOpenAI(t, [reply(goodContent)]);
  const result = await editResume("resume text", "job description");

  assert.equal(result.status, "success");
  assert.equal(result.data.score, 89);
  assert.match(result.data.editedResume, /\*\*Total Score: 89\/100\*\*/);
  assert.equal(requests.length, 1);
  assert.deepEqual(requests[0].response_format, { type: "json_object" });
  assert.equal(requests[0].model, "gpt-4-turbo");
});

test("retries once when the reply is not usable", async (t) => {
  const requests = stubOpenAI(t, [reply("Total Score: 85"), reply(goodContent)]);
  const result = await editResume("resume text", "job description");
  assert.equal(result.status, "success");
  assert.equal(requests.length, 2);
});

test("retries once when the reply was cut off", async (t) => {
  const requests = stubOpenAI(t, [reply('{"tailored_resume": "JANE', "length"), reply(goodContent)]);
  const result = await editResume("resume text", "job description");
  assert.equal(result.status, "success");
  assert.equal(requests.length, 2);
});

test("gives up with a clear error after two unusable replies", async (t) => {
  const badScore = JSON.stringify({
    tailored_resume: "x",
    score_breakdown: { relevance: 31, keywords: 0, formatting: 0, quantified_achievements: 0, language: 0 },
  });
  const requests = stubOpenAI(t, [reply("not json"), reply(badScore)]);
  const result = await editResume("resume text", "job description");

  assert.equal(result.status, "error");
  assert.match(result.message, /could not be read/);
  assert.match(result.data.error, /relevance/);
  assert.equal(requests.length, 2);
});

test("does not retry when the OpenAI request itself fails", async (t) => {
  const requests = stubOpenAI(t, [new Error("network down"), reply(goodContent)]);
  const result = await editResume("resume text", "job description");
  assert.equal(result.status, "error");
  assert.equal(requests.length, 1);
});
