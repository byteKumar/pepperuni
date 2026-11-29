// Reads the model's JSON reply and checks it before anything reaches the user.
// The model scores each rubric criterion; the server checks every value and
// adds them up, so the total never depends on the model's arithmetic.

const RUBRIC = [
  { key: "relevance", label: "Relevance to the job", max: 30 },
  { key: "keywords", label: "Use of keywords", max: 25 },
  { key: "formatting", label: "Formatting and presentation", max: 20 },
  { key: "quantified_achievements", label: "Quantified achievements", max: 15 },
  { key: "language", label: "Language and professional tone", max: 10 },
];

const fail = (error) => ({ ok: false, error });

function parseModelOutput(content) {
  let data;
  try {
    data = JSON.parse(content);
  } catch {
    return fail("Response was not valid JSON");
  }

  if (!data || typeof data !== "object" || Array.isArray(data)) {
    return fail("Response was not a JSON object");
  }

  const tailoredResume =
    typeof data.tailored_resume === "string" ? data.tailored_resume.trim() : "";
  if (!tailoredResume) {
    return fail("Missing tailored_resume");
  }

  const suggestions = data.suggestions === undefined ? [] : data.suggestions;
  if (!Array.isArray(suggestions) || !suggestions.every((s) => typeof s === "string")) {
    return fail("suggestions must be a list of strings");
  }

  const breakdown = data.score_breakdown;
  if (!breakdown || typeof breakdown !== "object" || Array.isArray(breakdown)) {
    return fail("Missing score_breakdown");
  }

  const scores = {};
  for (const { key, max } of RUBRIC) {
    const value = breakdown[key];
    if (!Number.isInteger(value) || value < 0 || value > max) {
      return fail(`score_breakdown.${key} must be a whole number from 0 to ${max}`);
    }
    scores[key] = value;
  }

  const total = RUBRIC.reduce((sum, { key }) => sum + scores[key], 0);

  return {
    ok: true,
    value: {
      tailoredResume,
      suggestions: suggestions.map((s) => s.trim()).filter(Boolean),
      breakdown: scores,
      total,
    },
  };
}

// Plain text for the existing client: it renders "## " lines as headings and
// **text** as bold, and the history page can still find "Total Score: N".
function formatForDisplay({ tailoredResume, suggestions, breakdown, total }) {
  const lines = [tailoredResume, ""];

  if (suggestions.length > 0) {
    lines.push("## Suggestions", ...suggestions.map((s) => `- ${s}`), "");
  }

  lines.push(
    "## Score breakdown",
    ...RUBRIC.map(({ key, label, max }) => `- ${label}: ${breakdown[key]}/${max}`),
    "",
    `**Total Score: ${total}/100**`
  );

  return lines.join("\n");
}

module.exports = { RUBRIC, parseModelOutput, formatForDisplay };
