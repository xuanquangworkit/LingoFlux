/**
 * LingoFlux - Storage Utilities
 * Handles Chrome storage operations for settings, API keys, and instructions
 */

import { DEFAULTS, BEST_FREE_MODELS, MODEL_REGISTRY } from './config.js';

/**
 * Load default settings from local storage
 */
export async function loadSettings() {
  const stored = await chrome.storage.local.get([
    'model', 'fromLang', 'toLang', 'rememberKey', 'apiKeys', 'instructions', 'translationDisplayMode'
  ]);
  return { ...DEFAULTS, ...stored };
}

/**
 * Load settings with session overrides (for popup)
 * Also validates that the current model's provider still has an API key
 */
export async function loadSettingsWithSession() {
  const defaults = await loadSettings();

  // Check session storage for user's current session selections
  const sessionKeys = ['sessionModel', 'sessionFromLang', 'sessionToLang'];
  const session = await chrome.storage.session.get(sessionKeys);

  let model = session.sessionModel || defaults.model;

  // Validate model's provider still has an API key
  const modelInfo = MODEL_REGISTRY.find(m => m.id === model);
  if (modelInfo) {
    const stored = await chrome.storage.local.get(['apiKeys', 'groqApiKey', 'openrouterApiKey']);
    let hasKey = false;
    
    if (modelInfo.provider === 'gemini') {
      hasKey = (stored.apiKeys || []).some(k => k.active);
    } else if (modelInfo.provider === 'groq') {
      hasKey = !!stored.groqApiKey;
    } else if (modelInfo.provider === 'openrouter') {
      hasKey = !!stored.openrouterApiKey;
    }

    // If provider no longer has API key, auto-select new model
    if (!hasKey) {
      model = await getAutoSelectedModel();
      console.log(`[LingoFlux] Model's provider no longer has API key. Auto-selected: ${model}`);
    }
  }

  return {
    ...defaults,
    model,
    fromLang: session.sessionFromLang || defaults.fromLang,
    toLang: session.sessionToLang || defaults.toLang
  };
}

/**
 * Save session settings (popup selections - resets when browser closes)
 */
export async function saveSessionSettings(patch) {
  const mapping = {
    model: 'sessionModel',
    fromLang: 'sessionFromLang',
    toLang: 'sessionToLang'
  };
  const sessionData = {};
  for (const [key, sessionKey] of Object.entries(mapping)) {
    if (key in (patch || {})) sessionData[sessionKey] = patch[key];
  }
  await chrome.storage.session.set(sessionData);

  // Still save rememberKey to local storage (it's a preference, not a language)
  if ('rememberKey' in (patch || {})) {
    await chrome.storage.local.set({ rememberKey: patch.rememberKey });
  }
}

/**
 * Save default settings (Settings page - persists forever)
 */
export async function saveDefaultSettings(patch) {
  const allowed = ['model', 'fromLang', 'toLang', 'rememberKey', 'translationDisplayMode'];
  const clean = {};
  for (const key of allowed) {
    if (key in (patch || {})) clean[key] = patch[key];
  }
  await chrome.storage.local.set(clean);
}

// --- API Keys Management ---

/**
 * Add a new API key (for Gemini)
 */
export async function addApiKey(name, key) {
  const { apiKeys = [] } = await chrome.storage.local.get(['apiKeys']);
  apiKeys.push({
    id: `key_${Date.now()}`,
    name: name || `Key ${apiKeys.length + 1}`,
    key,
    active: true
  });
  await chrome.storage.local.set({ apiKeys });
}

/**
 * Remove an API key by ID
 */
export async function removeApiKey(id) {
  let { apiKeys = [] } = await chrome.storage.local.get(['apiKeys']);
  apiKeys = apiKeys.filter(k => k.id !== id);
  await chrome.storage.local.set({ apiKeys });
}

/**
 * Get the first active Gemini API key
 */
export async function getFirstActiveKey() {
  const { apiKeys = [] } = await chrome.storage.local.get(['apiKeys']);
  const active = apiKeys.find(k => k.active);
  return active?.key;
}

/**
 * Mark a key as limited/rate-limited
 */
export async function markKeyAsLimited(keyId) {
  const { apiKeys = [] } = await chrome.storage.local.get(['apiKeys']);
  const key = apiKeys.find(k => k.id === keyId);
  if (key) {
    key.active = false;
    key.limitedAt = Date.now();
    await chrome.storage.local.set({ apiKeys });
  }
}

/**
 * Get API key for a specific provider
 */
export async function getProviderApiKey(provider) {
  if (provider === 'gemini') {
    return await getFirstActiveKey();
  }
  
  const keyMap = {
    groq: 'groqApiKey',
    openrouter: 'openrouterApiKey'
  };
  
  const keyName = keyMap[provider];
  if (keyName) {
    const stored = await chrome.storage.local.get([keyName]);
    return stored[keyName];
  }
  
  return null;
}

// --- Instructions Management ---

/**
 * Add a new instruction
 */
export async function addInstruction(name, text) {
  const { instructions = [] } = await chrome.storage.local.get(['instructions']);
  instructions.push({
    id: `inst_${Date.now()}`,
    name: name || `Instruction ${instructions.length + 1}`,
    text,
    enabled: true
  });
  await chrome.storage.local.set({ instructions });
}

/**
 * Remove an instruction by ID
 */
export async function removeInstruction(id) {
  let { instructions = [] } = await chrome.storage.local.get(['instructions']);
  instructions = instructions.filter(i => i.id !== id);
  await chrome.storage.local.set({ instructions });
}

/**
 * Toggle an instruction's enabled state
 */
export async function toggleInstruction(id) {
  const { instructions = [] } = await chrome.storage.local.get(['instructions']);
  const inst = instructions.find(i => i.id === id);
  if (inst) {
    inst.enabled = !inst.enabled;
    await chrome.storage.local.set({ instructions });
  }
}

/**
 * Get combined text of all enabled instructions
 */
export async function getCombinedInstructions() {
  const { instructions = [] } = await chrome.storage.local.get(['instructions']);
  return instructions
    .filter(i => i.enabled)
    .map(i => i.text)
    .join('\n');
}

/**
 * Auto-select best free model based on available API keys
 */
export async function getAutoSelectedModel() {
  const stored = await chrome.storage.local.get(['apiKeys', 'groqApiKey', 'openrouterApiKey']);

  // Priority order: Groq > OpenRouter > Gemini
  if (stored.groqApiKey) {
    return BEST_FREE_MODELS.groq;
  }
  if (stored.openrouterApiKey) {
    return BEST_FREE_MODELS.openrouter;
  }
  if (stored.apiKeys?.some(k => k.active)) {
    return BEST_FREE_MODELS.gemini;
  }

  // Default fallback
  return DEFAULTS.model;
}

/**
 * Initialize storage with defaults and handle migrations
 */
export async function initializeStorage() {
  const current = await chrome.storage.local.get(Object.keys(DEFAULTS));

  // Migrate old single apiKey to new format
  if (current.apiKey && (!current.apiKeys || current.apiKeys.length === 0)) {
    current.apiKeys = [{
      id: `key_${Date.now()}`,
      name: 'Primary',
      key: current.apiKey,
      active: true
    }];
    await chrome.storage.local.remove(['apiKey']);
  }

  // Migrate old styleInstruction to new format
  if (current.styleInstruction && (!current.instructions || current.instructions.length === 0)) {
    current.instructions = [{
      id: `inst_${Date.now()}`,
      name: 'Default',
      text: current.styleInstruction,
      enabled: true
    }];
    await chrome.storage.local.remove(['styleInstruction']);
  }

  // Auto-select best model if no model set or model is invalid
  const allModelIds = MODEL_REGISTRY.map(m => m.id);
  if (!current.model || !allModelIds.includes(current.model)) {
    current.model = await getAutoSelectedModel();
    console.log(`Auto-selected model: ${current.model}`);
  }

  await chrome.storage.local.set({ ...DEFAULTS, ...current });

  try {
    await chrome.storage.local.setAccessLevel({ accessLevel: 'TRUSTED_CONTEXTS' });
  } catch (err) {
    console.warn('setAccessLevel not supported:', err);
  }
}
