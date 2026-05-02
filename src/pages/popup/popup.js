/**
 * LingoFlux - Popup Script
 * Handles popup UI interactions and translation controls
 */

// --- DOM Elements ---
const statusEl = document.getElementById('status');
const fromEl = document.getElementById('fromLang');
const toEl = document.getElementById('toLang');
const modelEl = document.getElementById('model');
const rememberEl = document.getElementById('rememberSettings');
const quickInstructionEl = document.getElementById('quickInstruction');

// --- State ---
let currentHost = '';

// --- Tab Switching ---
document.querySelectorAll('.tab').forEach(tab => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
    tab.classList.add('active');
    document.getElementById(`tab-${tab.dataset.tab}`).classList.add('active');
  });
});

// --- Open Options Page ---
document.getElementById('openOptions').addEventListener('click', async (e) => {
  e.preventDefault();
  await chrome.runtime.openOptionsPage();
});

// --- Initialization ---
(async function init() {
  await loadAvailableModels();

  const res = await chrome.runtime.sendMessage({ type: 'GET_SETTINGS' });
  if (res?.ok) {
    if (res.settings.fromLang) fromEl.value = res.settings.fromLang;
    if (res.settings.toLang) toEl.value = res.settings.toLang;
    if (res.settings.model) {
      const option = modelEl.querySelector(`option[value="${res.settings.model}"]`);
      if (option) modelEl.value = res.settings.model;
    }
    rememberEl.checked = !!res.settings.rememberKey;
    
    // Load display mode
    const displayMode = res.settings.translationDisplayMode || 'badge';
    updateDisplayModeUI(displayMode);
  }

  // Load selection toggle state
  const { enableSelection = true } = await chrome.storage.local.get(['enableSelection']);
  document.getElementById('enableSelection').checked = enableSelection;
})();

// --- Display Mode Toggle ---
function updateDisplayModeUI(mode) {
  document.querySelectorAll('.mode-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.mode === mode);
  });
}

document.querySelectorAll('.mode-btn').forEach(btn => {
  btn.addEventListener('click', async () => {
    const mode = btn.dataset.mode;
    updateDisplayModeUI(mode);
    
    // Save to storage
    await chrome.storage.local.set({ translationDisplayMode: mode });
    
    // Notify all tabs
    const tabs = await chrome.tabs.query({});
    tabs.forEach(tab => {
      chrome.tabs.sendMessage(tab.id, { type: 'SET_DISPLAY_MODE', mode }).catch(() => {});
    });
    
    statusEl.textContent = mode === 'replace' ? 'Replace mode' : 'Badge mode';
  });
});

// --- Load Available Models ---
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

// --- Auto-save Settings ---
async function saveCurrentSettings() {
  await chrome.runtime.sendMessage({
    type: 'SAVE_SETTINGS',
    payload: {
      fromLang: fromEl.value,
      toLang: toEl.value,
      model: modelEl.value.trim() || 'gemini-2.5-flash-lite',
      rememberKey: rememberEl.checked
    }
  });
}

fromEl.addEventListener('change', saveCurrentSettings);
toEl.addEventListener('change', saveCurrentSettings);
modelEl.addEventListener('change', saveCurrentSettings);

// --- Selection Toggle ---
document.getElementById('enableSelection').addEventListener('change', async (e) => {
  const enabled = e.target.checked;
  await chrome.storage.local.set({ enableSelection: enabled });

  const tabs = await chrome.tabs.query({});
  tabs.forEach(tab => {
    chrome.tabs.sendMessage(tab.id, { type: 'SET_SELECTION_ENABLED', enabled }).catch(() => {});
  });

  statusEl.textContent = enabled ? 'Selection enabled' : 'Selection disabled';
});

// --- Remember Settings ---
rememberEl.addEventListener('change', async () => {
  await chrome.runtime.sendMessage({
    type: 'SAVE_SETTINGS',
    payload: { rememberKey: rememberEl.checked }
  });
});

// --- Translate Selection ---
document.getElementById('btnSelection').addEventListener('click', async () => {
  try {
    const fromLang = fromEl.value;
    const toLang = toEl.value;
    const model = modelEl.value.trim() || 'gemini-2.5-flash-lite';

    statusEl.textContent = 'Getting selection...';

    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id) throw new Error('No active tab');

    try {
      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        files: ['scripts/content.js']
      });
    } catch (e) {}

    const selResult = await chrome.tabs.sendMessage(tab.id, { type: 'GET_SELECTION' });
    if (!selResult?.ok || !selResult.text) {
      statusEl.textContent = 'Please select some text first!';
      return;
    }

    statusEl.textContent = 'Translating...';

    const quickInstruction = quickInstructionEl?.value?.trim() || '';
    const transResult = await chrome.runtime.sendMessage({
      type: 'TRANSLATE_TEXT',
      payload: { text: selResult.text, fromLang, toLang, model, quickInstruction }
    });

    if (!transResult?.ok) {
      statusEl.textContent = `Error: ${transResult?.error || 'Translation failed'}`;
      return;
    }

    await chrome.tabs.sendMessage(tab.id, {
      type: 'INSERT_TRANSLATION',
      translation: transResult.translation
    });

    statusEl.textContent = '✓ Translated!';
  } catch (err) {
    statusEl.textContent = `Error: ${err.message || err}`;
  }
});

// --- Site Instructions ---
(async function getHost() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tab?.url) {
    try {
      currentHost = new URL(tab.url).hostname;
      document.getElementById('currentSite').textContent = currentHost || 'unknown';
    } catch (e) {
      document.getElementById('currentSite').textContent = 'unknown';
    }
  }
  loadSiteInstruction();
  renderInstructionList();
})();

async function loadSiteInstruction() {
  const { siteInstructions = {} } = await chrome.storage.local.get(['siteInstructions']);
  if (currentHost && siteInstructions[currentHost]) {
    quickInstructionEl.value = siteInstructions[currentHost];
  }
}

// --- Instruction List ---
const savedListEl = document.getElementById('savedInstructions');

async function renderInstructionList() {
  const res = await chrome.runtime.sendMessage({ type: 'GET_INSTRUCTIONS' });
  const instructions = res?.instructions || [];

  if (instructions.length === 0) {
    savedListEl.innerHTML = '';
    return;
  }

  savedListEl.innerHTML = instructions.map(inst => `
    <div class="instruction-item ${inst.enabled ? '' : 'disabled'}" data-id="${inst.id}">
      <span class="inst-status ${inst.enabled ? 'enabled' : 'disabled'}" title="${inst.enabled ? 'Enabled' : 'Disabled'}"></span>
      <span class="inst-text" title="${escapeHtml(inst.text)}">${escapeHtml(inst.text.slice(0, 50))}${inst.text.length > 50 ? '...' : ''}</span>
      <div class="inst-actions">
        <button class="inst-btn toggle-btn" title="${inst.enabled ? 'Disable' : 'Enable'}">${inst.enabled ? '⏸' : '▶'}</button>
        <button class="inst-btn edit-btn" title="Edit">✎</button>
        <button class="inst-btn delete delete-btn" title="Delete">✕</button>
      </div>
    </div>
  `).join('');

  // Toggle enable/disable
  savedListEl.querySelectorAll('.toggle-btn').forEach(btn => {
    btn.onclick = async (e) => {
      const item = e.target.closest('.instruction-item');
      await chrome.runtime.sendMessage({
        type: 'TOGGLE_INSTRUCTION',
        payload: { id: item.dataset.id }
      });
      renderInstructionList();
    };
  });

  // Edit
  savedListEl.querySelectorAll('.edit-btn').forEach(btn => {
    btn.onclick = async (e) => {
      const item = e.target.closest('.instruction-item');
      const inst = instructions.find(i => i.id === item.dataset.id);
      if (inst) {
        quickInstructionEl.value = inst.text;
        quickInstructionEl.focus();
        // Remove the old one (user will re-save)
        await chrome.runtime.sendMessage({
          type: 'REMOVE_INSTRUCTION',
          payload: { id: item.dataset.id }
        });
        renderInstructionList();
        statusEl.textContent = 'Edit and click Add to save';
      }
    };
  });

  // Delete
  savedListEl.querySelectorAll('.delete-btn').forEach(btn => {
    btn.onclick = async (e) => {
      const item = e.target.closest('.instruction-item');
      await chrome.runtime.sendMessage({
        type: 'REMOVE_INSTRUCTION',
        payload: { id: item.dataset.id }
      });
      renderInstructionList();
    };
  });
}

// --- Add Instruction ---
document.getElementById('btnSaveInstruction').addEventListener('click', async () => {
  const text = quickInstructionEl.value.trim();
  if (!text) return;

  await chrome.runtime.sendMessage({
    type: 'ADD_INSTRUCTION',
    payload: { name: text.slice(0, 30), text }
  });

  quickInstructionEl.value = '';
  statusEl.textContent = '✓ Instruction added!';
  renderInstructionList();
});

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}
