const axios = require("axios");
const { parseModelOutput, formatForDisplay } = require("../services/scoreParser");

// One retry when the reply can't be used (bad JSON, missing fields, cut off).
const MAX_ATTEMPTS = 2;

/**
 * Calls the OpenAI API to edit a resume based on a given job description.
 * @param {string} text - The text of the resume.
 * @param {string} jobDescription - The text of the job description.
 * @returns {Promise<object>} - Edited resume and status.
 */
exports.editResume = async (text, jobDescription) => {
  //  console.log("inside 10", process.env.OPENAI_API_KEY);
  const messages = [
    {
      role: "system",
      content:
        "You are a specialized resume editor focused on tailoring resumes for product management positions with expertise in data-centric SaaS and cloud platforms. Always respond with a single JSON object in the format the user describes.",
    },
    {
      role: "user",
      content: `
          Here is the resume:
          ${text}
  
          Job Description:
          ${jobDescription}
  
          You are a professional - product manager resume evaluator equipped with advanced AI tools to analyze resumes for alignment with job descriptions. Your task is to provide a detailed evaluation of the resume uploaded by the candidate. Follow the steps below to generate a comprehensive analysis:
          Provide a detailed breakdown of the strengths and weaknesses across the following categories:
  
          1. **Analyze the Resume & Job Description**:
             - Carefully review each section of the resume (skills, experience, projects) to identify existing skills, responsibilities, and achievements.
             - Extract and understand key skills, qualifications, and responsibilities from the job description, particularly data governance, metadata management, agile processes, and cloud technologies. Use these to inform your editing.
  
          2. **Edit and Align Experience with Job Description**:
             - Modify each bullet point in the experience section to align with the job description.
             - Integrate specific keywords related to product management roles naturally into relevant bullet points, reflecting alignment with the job’s required skills.
             - Reword each bullet to emphasize impact, leading with the result when the resume states one.
  
          3. **Optimize the Skills Section**:
             - Highlight essential skills from the job description and certifications (if any) required for the product-based role.
             - Move the tools the resume already lists that the job description asks for to the front. Do not add a tool or skill the resume does not mention; list it under suggestions as a gap.
  
          4. **Quantify Achievements**:
             - Keep every number the resume already gives, unchanged, and place it where it is easy to see.
             - Never estimate or invent a number. If a bullet has no metric, leave it without one and add a suggestion asking the candidate to supply the real figure.
  
          5. **Use Impact-Oriented Action Verbs**:
             - Begin each bullet point with a strong action verb that communicates initiative, leadership, and results. Examples: Spearheaded, Optimized, Integrated, Enhanced.
  
          6. **Tailored Suggestions for Improvement**:
             - Provide **specific, resume-based suggestions** for improving alignment with the job description, such as:
                 - **Add Missing Keywords**: Identify any missing or underrepresented keywords from the job description and suggest where to include them for better alignment.
                 - **Highlight Relevant Certifications**: If the candidate has relevant certifications (e.g., Product Management, Agile, or Cloud certifications), ensure they’re highlighted under skills or a dedicated certifications section. If certifications are missing, suggest obtaining key industry-recognized credentials that align with product management.
                 - **Emphasize Product Development Experience**: Recommend elaborations in roles that may reflect hands-on experience in product lifecycle or data platform development.
                 - **Ensure Product Management Competency Visibility**: If product management skills and processes (e.g., roadmap planning, stakeholder management) aren’t prominent, suggest ways to highlight them in both the skills and experience sections.
                 - **Resume Format Consistency**: Check for and recommend uniform formatting throughout.
  
          7. **Scoring Criteria**: Score the resume on each criterion below, as a whole number from 0 up to the criterion's maximum points:
              - relevance (max 30): Relevance to Job Roles. Evaluate whether the skills and experience listed are pertinent to a product management role.
              - keywords (max 25): Use of Keywords. Assess whether the resume includes product management critical keywords like "agile development," "data governance," "cloud platforms," and "product lifecycle management."
              - formatting (max 20): Formatting & Presentation. Judge the visual appeal and structural organization of the resume.
              - quantified_achievements (max 15): Quantifiable Achievements. Score based on how effectively the resume demonstrates impact using metrics or tangible results.
              - language (max 10): Language & Professional Tone. Evaluate the professionalism and clarity of the text.

          8. **Output Format**: Respond with one JSON object and nothing else, using exactly these keys:
              {
                "tailored_resume": "the full tailored resume as plain text, one bullet per line",
                "suggestions": ["a concise summary of the resume's strengths, then a prioritized list of next steps for improvement, one item per string"],
                "score_breakdown": { "relevance": 0, "keywords": 0, "formatting": 0, "quantified_achievements": 0, "language": 0 }
              }
              - Do not include a total score; it is calculated from score_breakdown.
              - Keep the feedback constructive, thorough, and actionable for the candidate.

          Truthfulness (this overrides every step above):
             - The tailored resume may only contain facts that are in the resume above. Do not add, change or guess any number, skill, tool, certification, job title, employer, date or achievement.
             - You may reword, reorder and shorten what is there. Anything the job description asks for that the resume lacks goes in suggestions, never in tailored_resume.

          Additional Instructions:
             - Ensure the tone remains professional and concise, fitting a mid- to senior-level product management position.
             - Tailor language to effectively convey the candidate’s qualifications for a data-centric product management role.

          Only evaluate resumes against job descriptions focused on product management or related product-based roles. If a provided job description is unrelated, I will clearly state that the evaluation applies only to product-related descriptions.
        `,
    },
  ];

  let lastProblem = "";

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    let response;
    try {
      response = await axios.post(
        "https://api.openai.com/v1/chat/completions",
        {
          model: "gpt-4-turbo",
          messages: messages,
          // The whole tailored resume is inside the JSON, so leave room for it:
          // a reply cut off at the limit is not valid JSON.
          max_tokens: 3000,
          temperature: 0.7,
          response_format: { type: "json_object" },
        },
        {
          headers: {
            Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
            "Content-Type": "application/json",
          },
        }
      );
    } catch (error) {
      console.error(
        "Error editing resume:",
        error.response?.data || error.message
      );
      return {
        status: "error",
        message: "Failed to edit resume.",
        data: {
          error: error.response?.data || error.message,
        },
      };
    }

    const choice = response.data?.choices?.[0];

    if (choice?.finish_reason === "length") {
      lastProblem = "Response was cut off before it finished";
    } else {
      const parsed = parseModelOutput(choice?.message?.content || "");
      if (parsed.ok) {
        return {
          status: "success",
          message: "Resume edited successfully.",
          data: {
            editedResume: formatForDisplay(parsed.value),
            score: parsed.value.total,
            scoreBreakdown: parsed.value.breakdown,
            suggestions: parsed.value.suggestions,
          },
        };
      }
      lastProblem = parsed.error;
    }

    console.warn(
      `Unusable model response (attempt ${attempt} of ${MAX_ATTEMPTS}): ${lastProblem}`
    );
  }

  return {
    status: "error",
    message: "The AI response could not be read. Please try again.",
    data: {
      error: lastProblem,
    },
  };
};

/**
 * Controller for handling edit-resume requests.
 */
exports.editResumeController = async (req, res) => {
  const { resumeText, jobDescription } = req.body;

  if (!resumeText || !jobDescription) {
    return res.status(400).json({
      status: "error",
      message: "Resume text and job description are required.",
    });
  }

  try {
    const result = await exports.editResume(resumeText, jobDescription);
    return res.status(200).json(result);
  } catch (error) {
    console.error("Error in editResumeController:", error.message);
    return res.status(500).json({
      status: "error",
      message: "Internal server error.",
      error: error.message,
    });
  }
};
