/**
 * LingoFlux - Content Script
 * Handles page translation, text selection, and UI elements
 */

// Wrapped in IIFE to prevent re-declaration errors on multiple injections
(function() {
  // Guard: prevent re-execution
  if (window.__lingoFluxLoaded) return;
  window.__lingoFluxLoaded = true;

  console.log('[LingoFlux] Content script loaded ✓');

  // --- Constants ---
  const SKIP_TAGS = new Set([
    'SCRIPT', 'STYLE', 'NOSCRIPT', 'IFRAME', 'TEXTAREA',
    'INPUT', 'SELECT', 'OPTION', 'CODE', 'PRE', 'KBD', 'SAMP'
  ]);

  // --- State ---
  let selectionEnabled = true;
  let floatingBtn = null;
  let displayMode = 'badge'; // 'badge' or 'replace'

  // Load preferences
  try {
    chrome.storage.local.get(['enableSelection', 'translationDisplayMode']).then((result) => {
      selectionEnabled = result.enableSelection !== false;
      displayMode = result.translationDisplayMode || 'badge';
    }).catch(() => {});
  } catch (e) {
    // Extension context invalidated
  }

  // --- Toast Notification ---
  function showToast(message, type = 'success', persistent = false) {
    // Remove existing toast and style
    const existing = document.getElementById('lingoflux-toast');
    if (existing) existing.remove();
    const existingStyle = document.getElementById('lingoflux-toast-style');
    if (existingStyle) existingStyle.remove();

    const toast = document.createElement('div');
    toast.id = 'lingoflux-toast';

    let bgColor, icon;
    if (type === 'success') {
      bgColor = 'linear-gradient(135deg, #34a853, #2d9248)';
      icon = '✓';
    } else if (type === 'error') {
      bgColor = 'linear-gradient(135deg, #ea4335, #c5221f)';
      icon = '✗';
    } else if (type === 'loading') {
      bgColor = 'linear-gradient(135deg, #4285f4, #3c74d6)';
      icon = '●';
    } else {
      bgColor = 'linear-gradient(135deg, #4285f4, #3c74d6)';
      icon = '';
    }

    toast.innerHTML = `<span class="toast-icon">${icon}</span> ${message}`;

    toast.style.cssText = `
      position: fixed;
      bottom: 24px;
      right: 24px;
      background: ${bgColor};
      color: white;
      padding: 14px 20px;
      border-radius: 12px;
      font-family: 'Inter', system-ui, sans-serif;
      font-size: 14px;
      font-weight: 500;
      box-shadow: 0 4px 24px rgba(0, 0, 0, 0.4);
      z-index: 2147483647;
      opacity: 0;
      transform: translateY(20px);
      transition: opacity 0.3s ease, transform 0.3s ease;
      display: flex;
      align-items: center;
      gap: 8px;
    `;

    // Add pulsing animation for loading
    if (type === 'loading') {
      const style = document.createElement('style');
      style.id = 'lingoflux-toast-style';
      style.textContent = `
        @keyframes lingoflux-pulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.4; }
        }
        #lingoflux-toast .toast-icon {
          display: inline-block;
          animation: lingoflux-pulse 1.2s ease-in-out infinite;
        }
      `;
      document.head.appendChild(style);
    }

    document.body.appendChild(toast);

    // Animate in
    requestAnimationFrame(() => {
      toast.style.opacity = '1';
      toast.style.transform = 'translateY(0)';
    });

    // Auto-remove after 4 seconds (unless persistent)
    if (!persistent) {
      setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateY(20px)';
        setTimeout(() => {
          toast.remove();
          const styleEl = document.getElementById('lingoflux-toast-style');
          if (styleEl) styleEl.remove();
        }, 300);
      }, 4000);
    }
  }

  // --- Helper Functions ---
  function isSkippableNode(node) {
    if (!node?.parentElement) return true;
    const el = node.parentElement;

    if (SKIP_TAGS.has(el.tagName)) return true;
    if (el.closest("[contenteditable='true']")) return true;
    if (el.closest("[translate='no'], .notranslate")) return true;

    const style = window.getComputedStyle(el);
    if (style?.visibility === 'hidden' || style?.display === 'none') return true;

    return false;
  }

  // --- Translation Badge ---
  function insertTranslationBadge(translation) {
    const selection = window.getSelection();
    if (!selection.rangeCount) return;

    const range = selection.getRangeAt(0);

    // Create styled container
    const badge = document.createElement('span');
    badge.className = 'lingoflux-translation-badge';

    // Icon
    const icon = document.createElement('span');
    icon.textContent = '✦';
    icon.style.cssText = 'color: #4285f4; margin-right: 4px;';

    // Translation text
    const text = document.createElement('span');
    text.textContent = translation;
    text.style.cssText = 'color: #1a73e8; font-weight: 500; font-style: italic;';

    // Close button
    const closeBtn = document.createElement('button');
    closeBtn.textContent = '✕';
    closeBtn.style.cssText = `
      background: none;
      border: none;
      color: #999;
      cursor: pointer;
      font-size: 13px;
      padding: 0 4px;
      margin-left: 4px;
    `;
    closeBtn.onmouseenter = () => closeBtn.style.color = '#ea4335';
    closeBtn.onmouseleave = () => closeBtn.style.color = '#999';
    closeBtn.onclick = (e) => {
      e.stopPropagation();
      badge.remove();
    };

    badge.appendChild(icon);
    badge.appendChild(text);
    badge.appendChild(closeBtn);

    badge.style.cssText = `
      display: inline;
      margin-left: 4px;
      padding: 2px 8px;
      background: linear-gradient(135deg, rgba(66, 133, 244, 0.12), rgba(155, 114, 203, 0.12));
      border-radius: 4px;
      font-family: inherit;
      font-size: inherit;
      line-height: inherit;
      word-break: break-word;
    `;

    range.collapse(false);
    range.insertNode(badge);
    selection.removeAllRanges();
  }

  // --- Replace Selection with Translation ---
  function replaceSelectionWithTranslation(translation) {
    const selection = window.getSelection();
    if (!selection.rangeCount) return;

    const range = selection.getRangeAt(0);
    
    // Store original content for restore
    const fragment = range.cloneContents();
    const originalHtml = document.createElement('div');
    originalHtml.appendChild(fragment);
    const originalContent = originalHtml.innerHTML;
    
    // Create styled container (same as badge)
    const wrapper = document.createElement('span');
    wrapper.className = 'lingoflux-replaced';
    wrapper.dataset.originalHtml = originalContent;

    // Icon
    const icon = document.createElement('span');
    icon.textContent = '✦';
    icon.style.cssText = 'color: #4285f4; margin-right: 4px;';

    // Translation text
    const text = document.createElement('span');
    text.textContent = translation;
    text.style.cssText = 'color: #1a73e8; font-weight: 500; font-style: italic;';

    // Close button (restores original)
    const closeBtn = document.createElement('button');
    closeBtn.textContent = '✕';
    closeBtn.title = 'Restore original';
    closeBtn.style.cssText = `
      background: none;
      border: none;
      color: #999;
      cursor: pointer;
      font-size: 13px;
      padding: 0 4px;
      margin-left: 4px;
    `;
    closeBtn.onmouseenter = () => closeBtn.style.color = '#ea4335';
    closeBtn.onmouseleave = () => closeBtn.style.color = '#999';
    closeBtn.onclick = (e) => {
      e.stopPropagation();
      const original = wrapper.dataset.originalHtml;
      if (original) {
        const temp = document.createElement('span');
        temp.innerHTML = original;
        wrapper.replaceWith(...temp.childNodes);
      }
    };

    wrapper.appendChild(icon);
    wrapper.appendChild(text);
    wrapper.appendChild(closeBtn);

    wrapper.style.cssText = `
      display: inline;
      padding: 2px 8px;
      background: linear-gradient(135deg, rgba(66, 133, 244, 0.12), rgba(155, 114, 203, 0.12));
      border-radius: 4px;
      font-family: inherit;
      font-size: inherit;
      line-height: inherit;
      word-break: break-word;
    `;

    // Delete selected content and insert replacement
    range.deleteContents();
    range.insertNode(wrapper);
    
    selection.removeAllRanges();
  }

  // --- Floating Translate Button ---
  function createFloatingButton() {
    if (floatingBtn && document.body.contains(floatingBtn)) {
      return floatingBtn;
    }

    if (floatingBtn) {
      floatingBtn.remove();
      floatingBtn = null;
    }

    floatingBtn = document.createElement('div');
    floatingBtn.id = 'lingoflux-translate-btn';
    floatingBtn.innerHTML = `<img src="${chrome.runtime.getURL('assets/icons/icon128.png')}" style="width: 24px; height: 24px;">`;
    floatingBtn.title = 'Translate (T)';
    floatingBtn.style.cssText = `
      position: absolute;
      display: flex;
      align-items: center;
      justify-content: center;
      width: 38px;
      height: 38px;
      background: linear-gradient(135deg, #eaeef4ff, #ffffffff);
      border-radius: 50%;
      cursor: pointer;
      box-shadow: 0 4px 12px rgba(66, 133, 244, 0.4);
      z-index: 2147483647;
      opacity: 0;
      transform: translateY(5px) scale(0.8);
      transition: opacity 0.2s, transform 0.2s;
      user-select: none;
    `;

    floatingBtn.onmouseenter = () => {
      floatingBtn.style.transform = 'translateY(0) scale(1.1)';
    };
    floatingBtn.onmouseleave = () => {
      floatingBtn.style.transform = 'translateY(0) scale(1)';
    };
    floatingBtn.onclick = (e) => {
      e.preventDefault();
      e.stopPropagation();
      translateSelection();
    };

    document.body.appendChild(floatingBtn);
    return floatingBtn;
  }

  function showFloatingButton(x, y) {
    if (!selectionEnabled) return;

    const btn = createFloatingButton();
    btn.style.left = `${x}px`;
    btn.style.top = `${y + 8}px`;
    requestAnimationFrame(() => {
      btn.style.opacity = '1';
      btn.style.transform = 'translateY(0) scale(1)';
    });
  }

  function hideFloatingButton() {
    if (floatingBtn) {
      floatingBtn.style.opacity = '0';
      floatingBtn.style.transform = 'translateY(5px) scale(0.8)';
    }
  }

  async function translateSelection() {
    const selection = window.getSelection();
    const text = selection?.toString()?.trim();
    if (!text || text.length < 2) return;

    hideFloatingButton();

    try {
      showToast('Translating...', 'loading', true);

      const result = await chrome.runtime.sendMessage({
        type: 'TRANSLATE_TEXT',
        payload: { text }
      });

      if (result?.ok && result.translation) {
        // Fetch current mode from storage to ensure we use latest setting
        try {
          const { translationDisplayMode = 'badge' } = await chrome.storage.local.get(['translationDisplayMode']);
          displayMode = translationDisplayMode;
        } catch (e) {}
        
        // Use the configured display mode
        if (displayMode === 'replace') {
          replaceSelectionWithTranslation(result.translation);
        } else {
          insertTranslationBadge(result.translation);
        }
        showToast('Translated!', 'success');
      } else {
        showToast(`${result?.error || 'Failed'}`, 'error');
      }
    } catch (err) {
      if (err.message?.includes('Extension context invalidated')) {
        return;
      }
      showToast(`${err.message}`, 'error');
    }
  }

  // --- Event Listeners ---

  // Show button when text is selected
  document.addEventListener('mouseup', (e) => {
    if (!selectionEnabled) return;
    if (e.target.closest('#lingoflux-translate-btn')) return;

    setTimeout(() => {
      const selection = window.getSelection();
      const text = selection?.toString()?.trim();

      if (text && text.length >= 2) {
        const range = selection.getRangeAt(0);
        const rect = range.getBoundingClientRect();
        showFloatingButton(
          rect.left + window.scrollX,
          rect.bottom + window.scrollY
        );
      } else {
        hideFloatingButton();
      }
    }, 10);
  });

  // Hide on click elsewhere
  document.addEventListener('mousedown', (e) => {
    if (!e.target.closest('#lingoflux-translate-btn')) {
      hideFloatingButton();
    }
  });

  // Press T to translate
  document.addEventListener('keydown', (e) => {
    if (!selectionEnabled) return;
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.isContentEditable) return;

    if (e.key === 't' || e.key === 'T') {
      const selection = window.getSelection();
      const text = selection?.toString()?.trim();
      if (text && text.length >= 2) {
        e.preventDefault();
        translateSelection();
      }
    }
  });

  // --- Message Listener ---
  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    (async () => {
      try {
        switch (msg?.type) {
          case 'SET_SELECTION_ENABLED':
            selectionEnabled = msg.enabled;
            if (!selectionEnabled) hideFloatingButton();
            sendResponse({ ok: true });
            break;

          case 'SET_DISPLAY_MODE':
            displayMode = msg.mode || 'badge';
            sendResponse({ ok: true });
            break;

          case 'SHOW_TOAST':
            showToast(msg.message, msg.toastType || 'success', msg.persistent || false);
            sendResponse({ ok: true });
            break;

          case 'GET_SELECTION':
            const selectionText = window.getSelection()?.toString()?.trim() || '';
            sendResponse({ ok: true, text: selectionText });
            break;

          case 'INSERT_TRANSLATION':
            // Fetch current mode from storage to ensure we use latest setting
            try {
              const { translationDisplayMode = 'badge' } = await chrome.storage.local.get(['translationDisplayMode']);
              displayMode = translationDisplayMode;
            } catch (e) {}
            
            if (displayMode === 'replace') {
              replaceSelectionWithTranslation(msg.translation);
            } else {
              insertTranslationBadge(msg.translation);
            }
            sendResponse({ ok: true });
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
})();
