/**
 * LingoFlux - Options Page Script
 * Handles settings page UI and configuration
 */

// --- DOM Elements ---
const modelEl = document.getElementById('model');
const fromEl = document.getElementById('fromLang');
const toEl = document.getElementById('toLang');
const statusEl = document.getElementById('status');
const modelsOut = document.getElementById('modelsOut');
const apiKeysListEl = document.getElementById('apiKeysList');
const instructionsListEl = document.getElementById('instructionsList');

// Provider icons
const PROVIDER_ICONS = {
  gemini: '💎',
  groq: '🚀',
  openrouter: '🌐'
};

// --- Initialization ---
async function load() {
  await loadAvailableModels();

  const res = await chrome.runtime.sendMessage({ type: 'GET_SETTINGS' });
  if (res?.ok) {
    if (res.settings.model) {
      const option = modelEl.querySelector(`option[value="${res.settings.model}"]`);
      if (option) modelEl.value = res.settings.model;
    }
    if (res.settings.fromLang) fromEl.value = res.settings.fromLang;
    if (res.settings.toLang) toEl.value = res.settings.toLang;
    
    // Load display mode
    const displayMode = res.settings.translationDisplayMode || 'badge';
    const radioEl = document.querySelector(`input[name="displayMode"][value="${displayMode}"]`);
    if (radioEl) radioEl.checked = true;
  }

  await renderApiKeys();
  await renderInstructions();
}

async function loadAvailableModels() {
  const res = await chrome.runtime.sendMessage({ type: 'GET_AVAILABLE_MODELS' });
  if (!res?.ok) return;

  const { models, allModels } = res;
  modelEl.innerHTML = '';

  const providers = {
    gemini: { label: '💎 Gemini', models: [] },
    groq: { label: '🚀 Groq (30 RPM)', models: [] },
    openrouter: { label: '🌐 OpenRouter', models: [] }
  };

  const modelsToShow = models.length > 0 ? models : allModels;

  for (const model of modelsToShow) {
    const group = providers[model.provider];
    if (group) {
      group.models.push({
        ...model,
        disabled: models.length > 0 ? false : true
      });
    }
  }

  for (const [providerId, group] of Object.entries(providers)) {
    if (group.models.length === 0) continue;

    const optgroup = document.createElement('optgroup');
    optgroup.label = group.label;

    for (const model of group.models) {
      const option = document.createElement('option');
      option.value = model.id;

      const tierBadge = model.tier === 'free' ? '🆓' : '💳';
      option.textContent = `${tierBadge} ${model.label || model.id}`;

      if (model.disabled) {
        option.disabled = true;
        option.textContent += ' (no API key)';
      }

      if (model.pricing) {
        option.title = model.pricing;
      }

      optgroup.appendChild(option);
    }

    modelEl.appendChild(optgroup);
  }

  if (modelEl.options.length === 0) {
    const option = document.createElement('option');
    option.value = '';
    option.textContent = 'No API keys configured';
    option.disabled = true;
    modelEl.appendChild(option);
  }
}

load();

// --- Status Messages ---
function showStatus(message, type = 'success') {
  statusEl.textContent = message;
  statusEl.className = `status-message ${type}`;
  setTimeout(() => {
    statusEl.textContent = '';
    statusEl.className = 'status-message';
  }, 4000);
}

// --- API Keys ---
async function renderApiKeys() {
  const stored = await chrome.storage.local.get(['apiKeys', 'groqApiKey', 'openrouterApiKey']);
  const allKeys = [];

  // Gemini keys (array)
  const geminiKeys = stored.apiKeys || [];
  for (const k of geminiKeys) {
    allKeys.push({ ...k, provider: 'gemini' });
  }

  // Groq key (single)
  if (stored.groqApiKey) {
    allKeys.push({
      id: 'groq_key',
      name: 'Groq',
      key: stored.groqApiKey,
      provider: 'groq',
      active: true
    });
  }

  // OpenRouter key (single)
  if (stored.openrouterApiKey) {
    allKeys.push({
      id: 'openrouter_key',
      name: 'OpenRouter',
      key: stored.openrouterApiKey,
      provider: 'openrouter',
      active: true
    });
  }

  if (allKeys.length === 0) {
    apiKeysListEl.innerHTML = '<div class="empty-state">No API keys added yet</div>';
    return;
  }

  apiKeysListEl.innerHTML = allKeys.map(k => `
    <div class="list-item" data-id="${k.id}" data-provider="${k.provider}">
      <div class="item-info">
        <div class="item-name">${PROVIDER_ICONS[k.provider] || ''} ${escapeHtml(k.name)}</div>
        <div class="item-preview">${maskKey(k.key)}</div>
      </div>
      <span class="item-status ${k.active ? 'active' : 'limited'}">
        ${k.active ? '● Active' : '● Limited'}
      </span>
      ${k.provider === 'gemini' ? `
        <button class="toggle-btn" data-action="reactivate" data-id="${k.id}" ${k.active ? 'disabled style="opacity:0.3"' : ''}>
          Reactivate
        </button>
      ` : ''}
      <button class="delete-btn" data-action="delete-key" data-id="${k.id}" data-provider="${k.provider}">✕</button>
    </div>
  `).join('');
}

function maskKey(key) {
  if (!key || key.length < 10) return '****';
  return key.slice(0, 6) + '...' + key.slice(-4);
}

document.getElementById('btnAddKey').addEventListener('click', async () => {
  const provider = document.getElementById('newKeyProvider')?.value || 'gemini';
  const name = document.getElementById('newKeyName').value.trim();
  const key = document.getElementById('newKeyValue').value.trim();

  if (!key) {
    showStatus('Please enter an API key', 'error');
    return;
  }

  if (provider === 'gemini') {
    await chrome.runtime.sendMessage({
      type: 'ADD_API_KEY',
      payload: { name: name || 'Unnamed', key }
    });
  } else {
    await chrome.runtime.sendMessage({
      type: 'SAVE_PROVIDER_KEY',
      payload: { provider, key }
    });
  }

  document.getElementById('newKeyName').value = '';
  document.getElementById('newKeyValue').value = '';
  await renderApiKeys();
  await loadAvailableModels();
  showStatus(`${PROVIDER_ICONS[provider] || ''} API key added!`, 'success');
});

apiKeysListEl.addEventListener('click', async (e) => {
  const btn = e.target.closest('[data-action]');
  if (!btn) return;

  const action = btn.dataset.action;
  const id = btn.dataset.id;
  const provider = btn.dataset.provider || 'gemini';

  if (action === 'delete-key') {
    if (provider === 'gemini') {
      await chrome.runtime.sendMessage({ type: 'REMOVE_API_KEY', payload: { id } });
    } else {
      await chrome.runtime.sendMessage({
        type: 'SAVE_PROVIDER_KEY',
        payload: { provider, key: '' }
      });
    }
    await renderApiKeys();
    await loadAvailableModels();
    showStatus('API key removed', 'success');
  }

  if (action === 'reactivate') {
    const res = await chrome.runtime.sendMessage({ type: 'GET_API_KEYS' });
    const keys = res?.apiKeys || [];
    const key = keys.find(k => k.id === id);
    if (key) {
      key.active = true;
      delete key.limitedAt;
      await chrome.storage.local.set({ apiKeys: keys });
      await renderApiKeys();
      showStatus('API key reactivated', 'success');
    }
  }
});

// --- Instructions ---
async function renderInstructions() {
  const res = await chrome.runtime.sendMessage({ type: 'GET_INSTRUCTIONS' });
  const instructions = res?.instructions || [];

  if (instructions.length === 0) {
    instructionsListEl.innerHTML = '<div class="empty-state">No instructions added yet</div>';
    return;
  }

  instructionsListEl.innerHTML = instructions.map(i => `
    <div class="list-item" data-id="${i.id}">
      <div class="item-info">
        <div class="item-name">${escapeHtml(i.name)}</div>
        <div class="item-preview">${escapeHtml(i.text.slice(0, 60))}${i.text.length > 60 ? '...' : ''}</div>
      </div>
      <span class="item-status ${i.enabled ? 'enabled' : 'disabled'}">
        ${i.enabled ? '● Enabled' : '○ Disabled'}
      </span>
      <button class="toggle-btn" data-action="edit-inst" data-id="${i.id}">Edit</button>
      <button class="toggle-btn" data-action="toggle-inst" data-id="${i.id}">
        ${i.enabled ? 'Disable' : 'Enable'}
      </button>
      <button class="delete-btn" data-action="delete-inst" data-id="${i.id}">✕</button>
    </div>
  `).join('');
}

document.getElementById('btnAddInstruction').addEventListener('click', async () => {
  const name = document.getElementById('newInstName').value.trim();
  const text = document.getElementById('newInstText').value.trim();

  if (!text) {
    showStatus('Please enter instruction text', 'error');
    return;
  }

  await chrome.runtime.sendMessage({
    type: 'ADD_INSTRUCTION',
    payload: { name: name || 'Unnamed', text }
  });

  document.getElementById('newInstName').value = '';
  document.getElementById('newInstText').value = '';
  await renderInstructions();
  showStatus('Instruction added!', 'success');
});

instructionsListEl.addEventListener('click', async (e) => {
  const btn = e.target.closest('[data-action]');
  if (!btn) return;

  const action = btn.dataset.action;
  const id = btn.dataset.id;

  if (action === 'delete-inst') {
    await chrome.runtime.sendMessage({ type: 'REMOVE_INSTRUCTION', payload: { id } });
    await renderInstructions();
    showStatus('Instruction removed', 'success');
  }

  if (action === 'toggle-inst') {
    await chrome.runtime.sendMessage({ type: 'TOGGLE_INSTRUCTION', payload: { id } });
    await renderInstructions();
  }

  if (action === 'edit-inst') {
    const res = await chrome.runtime.sendMessage({ type: 'GET_INSTRUCTIONS' });
    const inst = (res?.instructions || []).find(i => i.id === id);
    if (!inst) return;

    document.getElementById('newInstName').value = inst.name;
    document.getElementById('newInstText').value = inst.text;

    await chrome.runtime.sendMessage({ type: 'REMOVE_INSTRUCTION', payload: { id } });
    await renderInstructions();

    document.getElementById('newInstText').focus();
    showStatus('Edit instruction and click Add to save', 'success');
  }
});

// --- Save Settings ---
document.getElementById('btnSave').addEventListener('click', async () => {
  try {
    const displayModeEl = document.querySelector('input[name="displayMode"]:checked');
    await chrome.runtime.sendMessage({
      type: 'SAVE_SETTINGS',
      payload: {
        model: modelEl.value,
        fromLang: fromEl.value,
        toLang: toEl.value,
        translationDisplayMode: displayModeEl?.value || 'badge'
      }
    });
    showStatus('✓ Settings saved!', 'success');
  } catch (err) {
    showStatus(`✗ Error: ${err.message || err}`, 'error');
  }
});

// --- List Models ---
document.getElementById('btnListModels').addEventListener('click', async () => {
  try {
    modelsOut.textContent = 'Loading...';
    const r = await chrome.runtime.sendMessage({ type: 'LIST_MODELS' });
    if (!r?.ok) throw new Error(r?.error || 'Failed');
    modelsOut.textContent = (r.models || []).map(m => `• ${m.baseModelId || m.name}`).join('\n');
  } catch (err) {
    modelsOut.textContent = `Error: ${err.message || err}`;
  }
});

// --- Utilities ---
function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}
