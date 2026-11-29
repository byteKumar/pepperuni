const test = require("node:test");
const assert = require("node:assert/strict");
const { parseModelOutput, formatForDisplay } = require("../services/scoreParser");

const validReply = {
  tailored_resume: "JANE DOE\n- Led a data platform launch",
  suggestions: ["Add a metric to the first bullet", "  "],
  score_breakdown: {
    relevance: 25,
    keywords: 20,
    formatting: 15,
    quantified_achievements: 10,
    language: 8,
  },
};

test("adds up the rubric instead of trusting a model total", () => {
  const result = parseModelOutput(JSON.stringify({ ...validReply, total: 99 }));
  assert.equal(result.ok, true);
  assert.equal(result.value.total, 78);
  assert.deepEqual(result.value.suggestions, ["Add a metric to the first bullet"]);
});

test("rejects text that is not JSON", () => {
  const result = parseModelOutput("Total Score: 85");
  assert.equal(result.ok, false);
  assert.match(result.error, /not valid JSON/);
});

test("rejects a reply without the tailored resume", () => {
  const result = parseModelOutput(JSON.stringify({ ...validReply, tailored_resume: "  " }));
  assert.equal(result.ok, false);
  assert.match(result.error, /tailored_resume/);
});

test("rejects a criterion above its maximum", () => {
  const reply = {
    ...validReply,
    score_breakdown: { ...validReply.score_breakdown, keywords: 26 },
  };
  const result = parseModelOutput(JSON.stringify(reply));
  assert.equal(result.ok, false);
  assert.match(result.error, /keywords/);
});

test("rejects scores that are not whole numbers", () => {
  for (const bad of [12.5, "20", null, -1]) {
    const reply = {
      ...validReply,
      score_breakdown: { ...validReply.score_breakdown, relevance: bad },
    };
    assert.equal(parseModelOutput(JSON.stringify(reply)).ok, false, `accepted ${bad}`);
  }
});

test("rejects a missing breakdown and non-string suggestions", () => {
  const { score_breakdown, ...noBreakdown } = validReply;
  assert.equal(parseModelOutput(JSON.stringify(noBreakdown)).ok, false);
  assert.equal(parseModelOutput(JSON.stringify({ ...validReply, suggestions: [1] })).ok, false);
  assert.equal(parseModelOutput("[]").ok, false);
});

test("display text keeps the format the client and history page read", () => {
  const { value } = parseModelOutput(JSON.stringify(validReply));
  const text = formatForDisplay(value);
  assert.ok(text.startsWith("JANE DOE"));
  assert.match(text, /## Suggestions\n- Add a metric to the first bullet/);
  assert.match(text, /- Use of keywords: 20\/25/);
  assert.match(text, /\*\*Total Score: 78\/100\*\*$/);
  // ResumeList.js falls back to this pattern for old records
  assert.equal(text.match(/Total Score[:\s]*(\d+)/i)[1], "78");
});
