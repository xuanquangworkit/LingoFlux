/**
 * LingoFlux - API Service
 * Handles all API calls to translation providers
 */

import { PROVIDERS, MODEL_REGISTRY } from './config.js';

/**
 * Call Gemini API for translation
 */
export async function callGeminiTranslate({ apiKey, model, fromLang, toLang, styleInstruction, text }) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const isGemma = model.toLowerCase().includes('gemma');

  const systemParts = [
    'You are a professional translator. Your task:',
    `- Translate from ${fromLang === 'auto' ? 'auto-detected language' : fromLang} to ${toLang}`,
    '- Output ONLY the translated text, no explanations, no thinking, no <think> tags',
    '- Preserve proper nouns, names, technical terms accurately',
    '- Translate naturally and fluently in the target language',
    '- Maintain the original meaning, tone, and context',
    '- Do NOT add any commentary or notes'
  ];

  if (styleInstruction) {
    systemParts.push(`Style: ${styleInstruction}`);
  }

  let body;
  if (isGemma) {
    // Gemma models don't support systemInstruction, embed in user prompt
    const fullPrompt = `${systemParts.join('\n')}\n\nText to translate:\n${text}`;
    body = {
      contents: [{ role: 'user', parts: [{ text: fullPrompt }] }],
      generationConfig: {
        temperature: 0.2,
        maxOutputTokens: 8192
      }
    };
  } else {
    // Gemini models support systemInstruction
    body = {
      systemInstruction: { role: 'system', parts: [{ text: systemParts.join('\n') }] },
      contents: [{ role: 'user', parts: [{ text }] }],
      generationConfig: {
        temperature: 0.2,
        maxOutputTokens: 8192
      }
    };
  }

  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`Gemini API error ${response.status}: ${errText.slice(0, 200)}`);
  }

  const data = await response.json();
  const result = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!result) throw new Error('Empty response');

  return result.trim();
}

/**
 * Call OpenAI-compatible API (Groq, OpenRouter) for translation
 */
export async function callOpenAITranslate({ provider, apiKey, model, fromLang, toLang, styleInstruction, text }) {
  const config = PROVIDERS[provider];
  const url = `${config.baseUrl}/chat/completions`;

  const systemContent = [
    'You are a professional translator. Your task:',
    `- Translate from ${fromLang === 'auto' ? 'auto-detected language' : fromLang} to ${toLang}`,
    '- Output ONLY the translated text, no explanations, no thinking, no <think> tags',
    '- Preserve proper nouns, names, technical terms accurately',
    '- Translate naturally and fluently in the target language',
    '- Maintain the original meaning, tone, and context',
    '- Do NOT add any commentary or notes'
  ];

  if (styleInstruction) {
    systemContent.push(`Style: ${styleInstruction}`);
  }

  const headers = {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${apiKey}`
  };

  // OpenRouter requires additional headers
  if (provider === 'openrouter') {
    headers['HTTP-Referer'] = 'https://lingoflux-extension.local';
    headers['X-Title'] = 'LingoFlux Translator';
  }

  const body = {
    model: model,
    messages: [
      { role: 'system', content: systemContent.join('\n') },
      { role: 'user', content: text }
    ],
    temperature: 0.2,
    max_tokens: 8192
  };

  const response = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify(body)
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`${config.name} API error ${response.status}: ${errText.slice(0, 200)}`);
  }

  const data = await response.json();
  const result = data?.choices?.[0]?.message?.content;
  if (!result) throw new Error('Empty response from ' + config.name);

  return result.trim();
}

/**
 * Call Gemini API for batch page translation
 */
export async function callGeminiBatchTranslate({ apiKey, model, fromLang, toLang, styleInstruction, segments }) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const isGemma = model.toLowerCase().includes('gemma');

  const systemParts = [
    'You are a professional translation engine.',
    'You must return ONLY valid JSON that matches the provided schema.',
    'Do not add commentary. Do not wrap in markdown.',
    'Keep meaning, tone, and formatting (whitespace/punctuation) as close as possible.',
    'Do NOT translate code-like tokens, URLs, emails, product SKUs, or strings that look like identifiers.'
  ];

  if (styleInstruction) {
    systemParts.push(`Additional instructions: ${styleInstruction}`);
  }

  const system = systemParts.join('\n');

  const userPayload = {
    task: 'translate_webpage_segments',
    source_language: fromLang || 'auto',
    target_language: toLang,
    segments
  };

  const responseSchema = {
    type: 'OBJECT',
    properties: {
      detected_source_language: { type: 'STRING' },
      translations: {
        type: 'ARRAY',
        items: {
          type: 'OBJECT',
          properties: {
            id: { type: 'STRING' },
            text: { type: 'STRING' }
          },
          required: ['id', 'text']
        }
      }
    },
    required: ['translations']
  };

  let body;
  if (isGemma) {
    // Gemma models don't support systemInstruction or response_schema
    const fullPrompt = `${system}\n\nReturn your response as valid JSON with this structure:\n{"detected_source_language": "xx", "translations": [{"id": "t1", "text": "translated text"}, ...]}\n\nInput:\n${JSON.stringify(userPayload)}`;
    body = {
      contents: [{ role: 'user', parts: [{ text: fullPrompt }] }],
      generationConfig: {
        temperature: 0.2,
        maxOutputTokens: 65536
      }
    };
  } else {
    // Gemini models support all features
    body = {
      systemInstruction: { role: 'system', parts: [{ text: system }] },
      contents: [{ role: 'user', parts: [{ text: JSON.stringify(userPayload) }] }],
      generationConfig: {
        temperature: 0.2,
        maxOutputTokens: 65536,
        response_mime_type: 'application/json',
        response_schema: responseSchema
      }
    };
  }

  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });

  if (!response.ok) {
    const text = await response.text().catch(() => '');
    throw new Error(`Gemini API error ${response.status}: ${text.slice(0, 300)}`);
  }

  const data = await response.json();

  // Check for blocked or empty response
  if (data?.candidates?.[0]?.finishReason === 'SAFETY') {
    throw new Error('Response blocked by safety filter');
  }

  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) {
    console.error('Gemini response:', JSON.stringify(data).slice(0, 500));
    throw new Error('Gemini response missing text');
  }

  return parseJsonResponse(text);
}

/**
 * Call OpenAI-compatible API for batch page translation
 */
export async function callOpenAIBatchTranslate({ provider, apiKey, model, fromLang, toLang, styleInstruction, segments }) {
  const config = PROVIDERS[provider];
  const url = `${config.baseUrl}/chat/completions`;

  const systemParts = [
    'You are a professional translation engine.',
    'You must return ONLY valid JSON that matches the provided schema.',
    'Do not add commentary. Do not wrap in markdown. No <think> tags.',
    'Keep meaning, tone, and formatting (whitespace/punctuation) as close as possible.',
    'Do NOT translate code-like tokens, URLs, emails, product SKUs, or strings that look like identifiers.'
  ];

  if (styleInstruction) {
    systemParts.push(`Additional instructions: ${styleInstruction}`);
  }

  const userPayload = {
    task: 'translate_webpage_segments',
    source_language: fromLang || 'auto',
    target_language: toLang,
    segments
  };

  const headers = {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${apiKey}`
  };

  if (provider === 'openrouter') {
    headers['HTTP-Referer'] = 'https://lingoflux-extension.local';
    headers['X-Title'] = 'LingoFlux Translator';
  }

  const body = {
    model: model,
    messages: [
      { role: 'system', content: systemParts.join('\n') + '\n\nReturn JSON: {"detected_source_language": "xx", "translations": [{"id": "t1", "text": "translated"}, ...]}' },
      { role: 'user', content: JSON.stringify(userPayload) }
    ],
    temperature: 0.2,
    max_tokens: 16000
  };

  const response = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify(body)
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`${config.name} API error ${response.status}: ${errText.slice(0, 200)}`);
  }

  const data = await response.json();
  const text = data?.choices?.[0]?.message?.content;
  if (!text) throw new Error('Empty response from ' + config.name);

  return parseJsonResponse(text);
}

/**
 * Parse JSON response with error handling
 */
function parseJsonResponse(text) {
  try {
    return JSON.parse(text);
  } catch (err) {
    // Try to extract JSON from the text
    const jsonMatch = text.match(/\{[\s\S]*"translations"[\s\S]*\}/);
    if (jsonMatch) {
      try {
        return JSON.parse(jsonMatch[0]);
      } catch (e) {
        throw new Error(`Failed to parse JSON: ${text.slice(0, 200)}`);
      }
    }
    throw new Error(`No valid JSON in response: ${text.slice(0, 200)}`);
  }
}

/**
 * List available Gemini models
 */
export async function listGeminiModels(apiKey) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}`;
  const response = await fetch(url);
  if (!response.ok) throw new Error(`List models failed: ${response.status}`);
  const data = await response.json();
  return (data.models || []).map((m) => ({
    name: m.name,
    baseModelId: m.baseModelId,
    displayName: m.displayName
  }));
}

/**
 * Get provider info for a model
 */
export function getModelProvider(modelId) {
  const modelInfo = MODEL_REGISTRY.find(m => m.id === modelId);
  return modelInfo?.provider || 'gemini';
}
