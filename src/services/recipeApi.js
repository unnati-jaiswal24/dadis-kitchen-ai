/**
 * API Service Module for Dadi's Kitchen AI (Phase 2).
 *
 * Live mode calls the FastAPI backend (`VITE_API_BASE_URL`, default http://localhost:8000/api)
 * powered by AWS Strands Agents SDK + Amazon Bedrock.
 *
 * IMPORTANT: Live mode NEVER silently falls back to mock/demo responses on error.
 * Demo mode must be explicitly selected by the user.
 */

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api').replace(/\/$/, '');
const DEFAULT_TIMEOUT_MS = 65000;

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function fetchWithTimeout(url, options = {}, timeoutMs = DEFAULT_TIMEOUT_MS) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal,
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const detail = data?.detail || `Request failed with status ${response.status}`;
      throw new Error(detail);
    }
    return data;
  } catch (err) {
    if (err.name === 'AbortError') {
      throw new Error(`Request timed out after ${Math.round(timeoutMs / 1000)} seconds.`);
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

export async function checkBackendHealth() {
  return fetchWithTimeout(`${API_BASE_URL}/health`, { method: 'GET' }, 6000);
}

/**
 * Live Bedrock: Analyze transcript & generate Andaaz Decoder clarification questions.
 */
export async function analyzeTranscriptLive({ transcript, title, storyteller, region, collection }) {
  return fetchWithTimeout(`${API_BASE_URL}/recipes/analyze`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ transcript, title, storyteller, region, collection }),
  });
}

/**
 * Live Bedrock: Generate full structured recipe & verification report using user clarifications.
 */
export async function generateRecipeLive({
  transcript,
  title,
  storyteller,
  region,
  collection,
  clarifications,
}) {
  const data = await fetchWithTimeout(`${API_BASE_URL}/recipes/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      transcript,
      title,
      storyteller,
      region,
      collection,
      clarifications,
    }),
  });

  return {
    id: `bedrock-${Date.now()}`,
    title: data.title,
    subtitle: data.subtitle,
    collection: data.collection,
    region: data.region,
    prepTime: 'See steps',
    cookTime: 'See steps',
    servings: 'As narrated',
    storyteller: data.storyteller,
    recordedAt: new Date().toISOString().slice(0, 10),
    image: '/images/hero-cooking.jpg',
    audioUrl: null,
    isDemo: false,
    mode: data.mode,
    verificationStatus: data.verification?.status || 'unverified',
    verificationLabel: data.verification?.label || 'Unverified',
    verificationSummary: data.verification?.summary || '',
    verificationIssues: data.verification?.issues || [],
    transcript: data.transcript,
    ingredients: data.ingredients || [],
    steps: data.steps || [],
    tips: data.tips || [],
    culturalNotes: data.cultural_notes || [],
    andaazClarifications: (data.andaaz_clarifications || []).map((c) => ({
      phrase: c.phrase,
      question: c.question,
      resolvedAnswer: c.resolved_answer || 'Unresolved',
      isResolved: c.is_resolved,
    })),
    unresolvedAmbiguities: data.unresolved_ambiguities || [],
  };
}

/**
 * Simulated transcription endpoint (Amazon Transcribe integration is Phase 3).
 */
export async function transcribeAudio(audioBlob, fileName = 'recording.webm') {
  await delay(700);
  return {
    isDemo: true,
    fileName,
    transcript:
      'Kadhai mein thoda sa desi ghee daalein aur andaaze se kati hui gaajar bhunein. Jab tak achhe se bhun jaaye tab tak dheemi aanch par chalate rahein. Phir doodh aur elaichi daal kar dheere dheere gaadha hone tak pakayein.',
    confidenceNote: 'Simulated demo transcript (Phase 3 will use Amazon Transcribe).',
  };
}

/**
 * Explicit Demo Mode recipe extraction (used only when user selects Demo Mode).
 */
export async function generateRecipeFromTranscript({
  transcript,
  title,
  storyteller,
  region,
  collection,
  audioUrl,
  clarifications = [],
}) {
  await delay(800);

  const safeTitle = title?.trim() || 'Untitled Family Recipe';
  const safeStoryteller = storyteller?.trim() || 'Family Member';
  const sentences = transcript
    .split(/[.!?]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  return {
    id: `demo-local-${Date.now()}`,
    title: safeTitle,
    subtitle: 'Extracted from voice transcript (Explicit Demo Mode)',
    collection: collection || 'Winter Warmers',
    region: region?.trim() || 'Family Tradition',
    prepTime: '15 min (demo)',
    cookTime: '45 min (demo)',
    servings: '4 servings (demo)',
    storyteller: safeStoryteller,
    recordedAt: new Date().toISOString().slice(0, 10),
    image: '/images/hero-cooking.jpg',
    audioUrl: audioUrl || null,
    isDemo: true,
    mode: 'demo',
    verificationStatus: 'unverified_demo',
    verificationLabel: 'Demo Mode — Not Verified',
    verificationSummary: 'Generated in explicit Demo Mode without Amazon Bedrock.',
    verificationIssues: [],
    transcript,
    ingredients: [
      { item: 'Primary ingredient (from transcript)', amount: 'unspecified', note: 'Demo entry' },
      { item: 'Desi ghee or oil', amount: 'unspecified', note: 'Confirm with storyteller' },
    ],
    steps:
      sentences.length > 0
        ? sentences.map((sentence, idx) => ({ title: `Step ${idx + 1}`, instruction: `${sentence}.` }))
        : [{ title: 'Prepare ingredients', instruction: 'Review transcript and add cooking steps.' }],
    tips: ['Demo Mode does not call Amazon Bedrock. Switch to Live Mode when AWS is configured.'],
    andaazClarifications: clarifications.map((c) => ({
      phrase: c.phrase,
      question: c.question,
      resolvedAnswer: c.answer?.trim() || 'Unresolved — demo placeholder',
      isResolved: Boolean(c.answer?.trim()),
    })),
  };
}

export const DEFAULT_ANDAAZ_QUESTIONS = [
  {
    id: 'demo-q1',
    phrase: '“thoda sa”',
    question: 'In Demo Mode, clarify how much ghee or spice this means in your kitchen.',
    reason: 'Default demo prompt',
  },
  {
    id: 'demo-q2',
    phrase: '“jab tak achhe se bhun jaaye”',
    question: 'What visual cue, aroma, or texture tells you this step is complete?',
    reason: 'Default demo prompt',
  },
];
