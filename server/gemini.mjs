import { z } from "zod";

function apiError(statusCode, message) {
  return Object.assign(new Error(message), { statusCode });
}

async function generate(parts, json = false) {
  if (!process.env.GEMINI_API_KEY) throw apiError(503, "AI is temporarily unavailable.");
  const model = process.env.GEMINI_MODEL || "gemini-flash-latest";
  const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY },
    body: JSON.stringify({
      contents: [{ parts }],
      generationConfig: { maxOutputTokens: 4096, ...(json ? { responseMimeType: "application/json" } : {}) },
    }),
    signal: AbortSignal.timeout(45_000),
  }).catch(() => { throw apiError(502, "The AI service could not be reached."); });
  if (response.status === 429) throw apiError(429, "The AI service is busy. Try again shortly.");
  if (!response.ok) throw apiError(502, "The AI service could not complete the request.");
  const body = await response.json();
  const answer = body.candidates?.[0]?.content?.parts?.filter(part => !part.thought)
    .map(part => part.text ?? "").join("").trim();
  if (!answer) throw apiError(502, "The AI service returned an empty response.");
  return answer;
}

export async function generateTasks(crop) {
  const text = await generate([{ text: `Create 8–12 practical aeroponic care milestones for ${crop.name}
during an approximately ${crop.cycle_days}-day growing cycle. Include germination, vegetative care, and harvest.
Return only a JSON array with integer day_offset (1–${crop.cycle_days}), title, and description for each task.` }], true);
  try {
    return z.array(z.object({
      day_offset: z.number().int().min(1).max(crop.cycle_days),
      title: z.string().trim().min(1).max(200),
      description: z.string().max(2000),
    })).min(1).max(20).parse(JSON.parse(text));
  } catch {
    throw apiError(502, "The AI returned an invalid farm plan. Try again.");
  }
}

export function advise(crop, runs) {
  const history = runs.map(({ crop_name, yield_kg, roi, net_profit, temperature_c, light_hours_per_day }) =>
    ({ crop_name, yield_kg, roi, net_profit, temperature_c, light_hours_per_day }));
  return generate([{ text: `Provide concise aeroponic growing advice for ${crop.name}. Use these Markdown headings:
## Optimal Environment Settings
## Predicted Performance
## Cost Optimization Strategies
## Risk Assessment & Mitigation
## Comparison with Past Runs
Use Indian Rupees. Label results as estimates and use the following crop settings and simulation runs as reference.
Crop settings: ${JSON.stringify(crop)}
Past runs: ${JSON.stringify(history)}` }]);
}

export function scan(data, mimeType) {
  return generate([
    { text: `Review this plant photo for visible disease, pests, or nutrient stress. A photo alone can be inconclusive.
Give the most likely explanation, alternatives when warranted, and practical checks in Markdown under
## Diagnosis & Analysis, ## Severity, ## Aeroponic Treatment Plan, and ## Prevention.` },
    { inlineData: { mimeType, data } },
  ]);
}
