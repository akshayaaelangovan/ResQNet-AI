// services/geminiService.js
// Gemini is used ONLY to narrate simulation output in plain language.
// It never computes spread, probability, or confidence — that's the CA +
// heuristic engine's job (simulationEngine.js). This keeps the "AI" honestly
// scoped to narration, per the pitch's honest-framing requirement.

// Lazily required — if the package isn't installed or the key isn't set,
// the server must still boot and the demo must still work via the template
// fallback below. This is a hard reliability requirement, not a convenience.
let client = null;
let loadAttempted = false;

function getClient() {
  if (client) return client;
  if (loadAttempted) return null;
  loadAttempted = true;

  const key = process.env.GEMINI_API_KEY;
  if (!key) return null;

  try {
    // eslint-disable-next-line global-require
    const { GoogleGenerativeAI } = require('@google/generative-ai');
    client = new GoogleGenerativeAI(key);
    return client;
  } catch (err) {
    console.warn('[geminiService] @google/generative-ai not available, using template fallback:', err.message);
    return null;
  }
}

function templateFallbackSummary(summary) {
  const { directionCompass, speedKph, intensity, confidence, totalBurning, totalBurned } = summary;
  const confidencePct = Math.round(confidence * 100);
  return (
    `Fire is spreading ${directionCompass} at approximately ${speedKph} km/h ` +
    `with ${intensity} intensity (${confidencePct}% confidence). ` +
    `${totalBurning} cells actively burning, ${totalBurned} cells burned so far.`
  );
}

/**
 * Generates a short, human-readable risk summary from simulation output.
 * Falls back to a deterministic template (not a network call) if Gemini
 * isn't configured or the call fails — the demo must never depend on this.
 */
async function generateRiskSummary(simulationResult) {
  const genAI = getClient();
  if (!genAI) {
    return { text: templateFallbackSummary(simulationResult.summary), source: 'template_fallback' };
  }

  try {
    const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });
    const { summary, inputs } = simulationResult;
    const prompt =
      `You are summarizing an already-computed wildfire spread simulation for an ` +
      `emergency dashboard. Do not invent numbers — only restate these facts in one ` +
      `short, plain-language sentence (max 30 words), suitable for a first responder:\n` +
      `Direction: ${summary.directionCompass}\n` +
      `Speed: ${summary.speedKph} km/h\n` +
      `Intensity: ${summary.intensity}\n` +
      `Confidence: ${summary.confidence}\n` +
      `Wind speed: ${inputs.windSpeedKph} km/h, Humidity: ${inputs.humidityPercent}%\n` +
      `Cells burning: ${summary.totalBurning}, cells burned: ${summary.totalBurned}`;

    const result = await model.generateContent(prompt);
    const text = result.response.text().trim();
    return { text, source: 'gemini-2.5-flash' };
  } catch (err) {
    console.warn('[geminiService] generation failed, using template fallback:', err.message);
    return { text: templateFallbackSummary(simulationResult.summary), source: 'template_fallback_error' };
  }
}

module.exports = { generateRiskSummary };
