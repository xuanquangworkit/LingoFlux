/**
 * LingoFlux - Background Service Worker
 * Handles translation requests, API routing, and message passing
 */

import { PROVIDERS, MODEL_REGISTRY } from './lib/config.js';
import {
  callGeminiTranslate,
  callOpenAITranslate,
  listGeminiModels,
  getModelProvider
} from './lib/api.js';
import {
  loadSettingsWithSession,
  saveSessionSettings,
  saveDefaultSettings,
  addApiKey,
  removeApiKey,
  addInstruction,
  removeInstruction,
  toggleInstruction,
  getCombinedInstructions,
  getFirstActiveKey,
  getProviderApiKey,
  getAutoSelectedModel,
  initializeStorage
} from './lib/storage.js';

// --- Lifecycle Events ---

chrome.runtime.onInstalled.addListener(async () => {
  await initializeStorage();
});

// --- Message Handler ---

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  (async () => {
    try {
      switch (msg?.type) {
        case 'GET_SETTINGS':
          const settings = await loadSettingsWithSession();
          sendResponse({ ok: true, settings });
          break;

        case 'SAVE_SETTINGS':
          await saveSessionSettings(msg.payload);
          sendResponse({ ok: true });
          break;

        case 'SAVE_DEFAULT_SETTINGS':
          await saveDefaultSettings(msg.payload);
          sendResponse({ ok: true });
          break;

        case 'ADD_API_KEY':
          await addApiKey(msg.payload?.name, msg.payload?.key);
          sendResponse({ ok: true });
          break;

        case 'REMOVE_API_KEY':
          await removeApiKey(msg.payload.id);
          await resetModelIfProviderUnavailable();
          sendResponse({ ok: true });
          break;

        case 'GET_API_KEYS':
          const { apiKeys } = await chrome.storage.local.get(['apiKeys']);
          sendResponse({ ok: true, apiKeys: apiKeys || [] });
          break;

        case 'ADD_INSTRUCTION':
          await addInstruction(msg.payload?.name, msg.payload?.text);
          sendResponse({ ok: true });
          break;

        case 'REMOVE_INSTRUCTION':
          await removeInstruction(msg.payload.id);
          sendResponse({ ok: true });
          break;

        case 'TOGGLE_INSTRUCTION':
          await toggleInstruction(msg.payload.id);
          sendResponse({ ok: true });
          break;

        case 'GET_INSTRUCTIONS':
          const { instructions } = await chrome.storage.local.get(['instructions']);
          sendResponse({ ok: true, instructions: instructions || [] });
          break;

        case 'SAVE_PROVIDER_KEY':
          await handleSaveProviderKey(msg.payload);
          await resetModelIfProviderUnavailable();
          sendResponse({ ok: true });
          break;

        case 'GET_PROVIDER_KEYS':
          const providerKeys = await getProviderKeysStatus();
          sendResponse({ ok: true, keys: providerKeys });
          break;

        case 'GET_AVAILABLE_MODELS':
          const availableModels = await getAvailableModels();
          sendResponse({ ok: true, ...availableModels });
          break;

        case 'LIST_MODELS':
          const apiKey = await getFirstActiveKey();
          if (!apiKey) throw new Error('No active API key');
          const models = await listGeminiModels(apiKey);
          sendResponse({ ok: true, models });
          break;

        case 'TRANSLATE_TEXT':
          const textResult = await translateSingleText(msg.payload);
          sendResponse({ ok: true, translation: textResult });
          break;

        default:
          sendResponse({ ok: false, error: 'Unknown message type' });
      }
    } catch (err) {
      sendResponse({ ok: false, error: String(err?.message || err) });
    }
  })();

  return true;
});

// --- Provider Key Management ---

async function handleSaveProviderKey({ provider, key }) {
  if (provider && PROVIDERS[provider]) {
    const keyName = PROVIDERS[provider].keyStorageKey;
    if (keyName !== 'apiKeys') {
      await chrome.storage.local.set({ [keyName]: key || '' });
    }
  }
}

async function getProviderKeysStatus() {
  const stored = await chrome.storage.local.get(['groqApiKey', 'openrouterApiKey', 'apiKeys']);
  return {
    gemini: (stored.apiKeys || []).length > 0,
    groq: !!stored.groqApiKey,
    openrouter: !!stored.openrouterApiKey
  };
}

async function getAvailableModels() {
  const stored = await chrome.storage.local.get(['groqApiKey', 'openrouterApiKey', 'apiKeys']);
  const hasGemini = (stored.apiKeys || []).some(k => k.active);
  const hasGroq = !!stored.groqApiKey;
  const hasOpenRouter = !!stored.openrouterApiKey;

  const availableModels = MODEL_REGISTRY.filter(m => {
    if (m.provider === 'gemini') return hasGemini;
    if (m.provider === 'groq') return hasGroq;
    if (m.provider === 'openrouter') return hasOpenRouter;
    return false;
  });

  return { models: availableModels, allModels: MODEL_REGISTRY };
}

/**
 * Reset model selection if the current model's provider no longer has an API key
 */
async function resetModelIfProviderUnavailable() {
  const stored = await chrome.storage.local.get(['model', 'groqApiKey', 'openrouterApiKey', 'apiKeys']);
  const sessionData = await chrome.storage.session.get(['sessionModel']);
  
  const currentModel = sessionData.sessionModel || stored.model;
  if (!currentModel) return;

  // Find which provider the current model belongs to
  const modelInfo = MODEL_REGISTRY.find(m => m.id === currentModel);
  if (!modelInfo) return;

  const provider = modelInfo.provider;
  
  // Check if provider still has a valid API key
  let hasKey = false;
  if (provider === 'gemini') {
    hasKey = (stored.apiKeys || []).some(k => k.active);
  } else if (provider === 'groq') {
    hasKey = !!stored.groqApiKey;
  } else if (provider === 'openrouter') {
    hasKey = !!stored.openrouterApiKey;
  }

  // If provider no longer has an API key, auto-select a new model
  if (!hasKey) {
    const newModel = await getAutoSelectedModel();
    console.log(`Provider ${provider} no longer has API key. Switching from ${currentModel} to ${newModel}`);
    
    // Update both local and session storage
    await chrome.storage.local.set({ model: newModel });
    await chrome.storage.session.remove(['sessionModel']);
  }
}

// --- Single Text Translation ---

async function translateSingleText({ text, fromLang, toLang, model, quickInstruction } = {}) {
  const settings = await loadSettingsWithSession();
  model = model || settings.model;
  fromLang = fromLang || settings.fromLang;
  toLang = toLang || settings.toLang;

  // Combine saved instructions with quick instruction
  const savedInstructions = await getCombinedInstructions();
  const styleInstruction = [savedInstructions, quickInstruction].filter(Boolean).join('\n');

  // Use the provider router for translation
  return await translateWithProvider({ model, fromLang, toLang, styleInstruction, text });
}

async function translateWithProvider({ model, fromLang, toLang, styleInstruction, text }) {
  const provider = getModelProvider(model);
  const apiKey = await getProviderApiKey(provider);

  if (!apiKey) {
    throw new Error(`No API key configured for ${PROVIDERS[provider]?.name || provider}. Add key in Settings.`);
  }

  if (provider === 'gemini') {
    return await callGeminiTranslate({
      apiKey, model, fromLang, toLang, styleInstruction, text
    });
  } else {
    return await callOpenAITranslate({
      provider, apiKey, model, fromLang, toLang, styleInstruction, text
    });
  }
}
