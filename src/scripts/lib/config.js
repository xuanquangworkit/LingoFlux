/**
 * LingoFlux - Configuration Constants
 * Centralized configuration for providers, models, and defaults
 */

// --- Provider Configuration ---
export const PROVIDERS = {
  gemini: {
    name: 'Gemini',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    keyStorageKey: 'apiKeys', // Array of keys
    format: 'gemini'
  },
  groq: {
    name: 'Groq',
    baseUrl: 'https://api.groq.com/openai/v1',
    keyStorageKey: 'groqApiKey', // Single key
    format: 'openai'
  },
  openrouter: {
    name: 'OpenRouter',
    baseUrl: 'https://openrouter.ai/api/v1',
    keyStorageKey: 'openrouterApiKey', // Single key
    format: 'openai'
  }
};

// --- Model Registry with pricing info for tooltips ---
export const MODEL_REGISTRY = [
  // ───────────────── Gemini (Google API – free tier daily) ─────────────────
  // Gemma 3 don't support developerInstruction → remember to merge instruction into user prompt
  { id: 'gemma-3-27b-it', provider: 'gemini', tier: 'free', label: 'Gemma 3 27B ⭐', rpm: 15, pricing: 'FREE: 15 RPM, 1500 RPD (no system instruction)' },
  { id: 'gemma-3-12b-it', provider: 'gemini', tier: 'free', label: 'Gemma 3 12B', rpm: 15, pricing: 'FREE: 15 RPM, 1500 RPD (no system instruction)' },
  { id: 'gemma-3-4b-it', provider: 'gemini', tier: 'free', label: 'Gemma 3 4B', rpm: 15, pricing: 'FREE: 15 RPM, 1500 RPD (no system instruction)' },
  { id: 'gemini-2.5-flash', provider: 'gemini', tier: 'free', label: 'Gemini 2.5 Flash', rpm: 15, pricing: 'FREE: 15 RPM, 1500 RPD' },
  { id: 'gemini-2.5-flash-lite', provider: 'gemini', tier: 'free', label: 'Gemini 2.5 Flash Lite', rpm: 15, pricing: 'FREE: 30 RPM, 1500 RPD' },
  { id: 'gemini-1.5-flash', provider: 'gemini', tier: 'free', label: 'Gemini 1.5 Flash', rpm: 15, pricing: 'FREE: 15 RPM, 1500 RPD' },
  { id: 'gemini-1.5-flash-8b', provider: 'gemini', tier: 'free', label: 'Gemini 1.5 Flash 8B', rpm: 15, pricing: 'FREE: 15 RPM, 1500 RPD' },

  // ───────────────── Groq (free, wide quota) ─────────────────
  { id: 'llama-3.1-8b-instant', provider: 'groq', tier: 'free', label: 'Llama 3.1 8B ⚡', rpm: 30, pricing: 'FREE: 30 RPM, 14,400 RPD' },
  { id: 'llama-3.3-70b-versatile', provider: 'groq', tier: 'free', label: 'Llama 3.3 70B', rpm: 30, pricing: 'FREE: 30 RPM, 14,400 RPD' },
  { id: 'qwen/qwen3-32b', provider: 'groq', tier: 'free', label: 'Qwen3 32B', rpm: 30, pricing: 'FREE: 30 RPM, 14,400 RPD' },
  { id: 'meta-llama/llama-4-scout-17b-16e-instruct', provider: 'groq', tier: 'free', label: 'Llama 4 Scout 17B', rpm: 30, pricing: 'FREE: 30 RPM, 14,400 RPD' },

  // ───────────────── OpenRouter (free models, $0/M token) ─────────────────
  { id: 'qwen/qwen3-235b-a22b:free', provider: 'openrouter', tier: 'free', label: 'Qwen3 235B', rpm: 20, pricing: 'FREE: 20 RPM, 131K context' },
  { id: 'openai/gpt-oss-20b:free', provider: 'openrouter', tier: 'free', label: 'GPT-OSS 20B', rpm: 20, pricing: 'FREE: 20 RPM, 50 RPD (1000 RPD with $10 credit)' },
  { id: 'mistralai/mistral-small-3.1-24b-instruct:free', provider: 'openrouter', tier: 'free', label: 'Mistral Small 3.1', rpm: 20, pricing: 'FREE: 20 RPM, 50 RPD' },

  // ───────────────── Premium / Paid ─────────────────
  // Gemini – when you need high quality translation, long context
  { id: 'gemini-2.5-pro', provider: 'gemini', tier: 'paid', label: 'Gemini 2.5 Pro ✨', rpm: 5, pricing: 'PAID: $1.25/$5 per M tokens (in/out)' },
  { id: 'google/gemini-3-pro-preview', provider: 'openrouter', tier: 'paid', label: 'Gemini 3 Pro', rpm: 5, pricing: 'PAID: ~$3/$12 per M tokens (in/out)' },

  // GPT series – OpenRouter
  { id: 'openai/gpt-4o-mini', provider: 'openrouter', tier: 'paid', label: 'GPT-4o mini 💸', rpm: 20, pricing: 'PAID: $0.15/$0.60 per M tokens (in/out)' },
  { id: 'openai/gpt-4.1-mini', provider: 'openrouter', tier: 'paid', label: 'GPT-4.1 Mini 💸', rpm: 20, pricing: 'PAID: $0.40/$1.60 per M tokens (in/out)' },
  { id: 'openai/gpt-4.1', provider: 'openrouter', tier: 'paid', label: 'GPT-4.1 🧠', rpm: 20, pricing: 'PAID: $2/$8 per M tokens (in/out)' },
  { id: 'openai/gpt-5-mini', provider: 'openrouter', tier: 'paid', label: 'GPT-5 Mini', rpm: 20, pricing: 'PAID: ~$1.10/$4.40 per M tokens (in/out)' },
  { id: 'openai/gpt-5', provider: 'openrouter', tier: 'paid', label: 'GPT-5 🔥', rpm: 20, pricing: 'PAID: ~$10/$30 per M tokens (in/out)' },

  // Mistral / Llama
  { id: 'mistralai/mistral-small-24b-instruct-2501', provider: 'openrouter', tier: 'paid', label: 'Mistral Small 24B', rpm: 20, pricing: 'PAID: $0.10/$0.30 per M tokens (in/out)' },
  { id: 'meta-llama/llama-3.1-8b-instruct', provider: 'openrouter', tier: 'paid', label: 'Llama 3.1 8B (OR)', rpm: 20, pricing: 'PAID: $0.055/$0.055 per M tokens (in/out)' },

  // Claude series
  { id: 'anthropic/claude-3.5-haiku', provider: 'openrouter', tier: 'paid', label: 'Claude 3.5 Haiku ⚡💸', rpm: 20, pricing: 'PAID: $0.80/$4 per M tokens (in/out)' },
  { id: 'anthropic/claude-3.7-sonnet', provider: 'openrouter', tier: 'paid', label: 'Claude 3.7 Sonnet 🧠', rpm: 20, pricing: 'PAID: $3/$15 per M tokens (in/out)' },
  { id: 'anthropic/claude-haiku-4.5', provider: 'openrouter', tier: 'paid', label: 'Claude Haiku 4.5 ⚡', rpm: 20, pricing: 'PAID: ~$1/$5 per M tokens (in/out)' },
  { id: 'anthropic/claude-sonnet-4.5', provider: 'openrouter', tier: 'paid', label: 'Claude Sonnet 4.5 ✨', rpm: 20, pricing: 'PAID: ~$3/$15 per M tokens (in/out)' },
  { id: 'anthropic/claude-opus-4.5', provider: 'openrouter', tier: 'paid', label: 'Claude Opus 4.5 🚀', rpm: 20, pricing: 'PAID: ~$15/$75 per M tokens (in/out)' }
];

// --- Default Settings ---
export const DEFAULTS = {
  model: 'gemma-3-27b-it',
  fromLang: 'auto',
  toLang: 'vi',
  rememberKey: true,
  apiKeys: [],
  groqApiKey: '',
  openrouterApiKey: '',
  instructions: [],
  translationDisplayMode: 'badge' // 'badge' = show near selection, 'replace' = replace selected text
};

// --- Best Free Models by Provider ---
// Priority: Groq (30 RPM) > OpenRouter (20 RPM) > Gemini (15 RPM)
export const BEST_FREE_MODELS = {
  groq: 'llama-3.1-8b-instant',           // Fastest, highest quota
  openrouter: 'qwen/qwen3-235b-a22b:free', // Powerful 235B model
  gemini: 'gemini-2.5-flash-lite'          // Good balance
};

// --- Model Fallback Order ---
export const MODEL_FALLBACK_ORDER = [
  // Groq - Best (30 RPM, 14.4k RPD)
  'llama-3.1-8b-instant',
  'llama-3.3-70b-versatile',

  // OpenRouter (20 RPM)
  'openai/gpt-oss-20b:free',
  'amazon/nova-2-lite-v1:free',
  'z-ai/glm-4.5-air:free',

  // Gemini (15 RPM)
  'gemini-1.5-flash-8b',
  'gemini-1.5-flash',
  'gemini-2.5-flash-lite'
];

// --- Supported Languages ---
export const LANGUAGES = [
  { code: 'auto', name: 'Auto Detect' },
  { code: 'en', name: 'English' },
  { code: 'vi', name: 'Vietnamese' },
  { code: 'ja', name: 'Japanese' },
  { code: 'ko', name: 'Korean' },
  { code: 'zh', name: 'Chinese' },
  { code: 'fr', name: 'French' },
  { code: 'es', name: 'Spanish' },
  { code: 'de', name: 'German' },
  { code: 'ru', name: 'Russian' },
  { code: 'pt', name: 'Portuguese' },
  { code: 'it', name: 'Italian' },
  { code: 'ar', name: 'Arabic' },
  { code: 'hi', name: 'Hindi' },
  { code: 'th', name: 'Thai' },
  { code: 'id', name: 'Indonesian' },
  { code: 'nl', name: 'Dutch' },
  { code: 'pl', name: 'Polish' },
  { code: 'tr', name: 'Turkish' },
  { code: 'uk', name: 'Ukrainian' }
];
