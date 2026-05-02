# LingoFlux Translator

**AI-powered translation extension for Chrome, Edge, and Chromium-based browsers.**

Translate selected text instantly using multiple AI providers: Gemini, Groq, and OpenRouter. Just select any text and press **T** to translate!

## ✨ Features

- 📝 **Selection Translation** - Select text and press `T` or click the floating button to translate
- 🎯 **Two Display Modes** - Show translation as badge or replace selected text
- 🤖 **Multiple AI Providers** - Gemini, Groq, OpenRouter with 25+ models
- 🆓 **Free Models Available** - Use free API tiers with generous limits
- 💡 **Custom Instructions** - Add style guides (formal tone, keep terms, etc.)
- 🌍 **20+ Languages** - English, Vietnamese, Japanese, Korean, Chinese, and more
- 🎨 **Beautiful Dark UI** - Modern, clean interface with glassmorphism design
- ⚡ **Instant Translation** - Fast response with streaming-capable models

## 🚀 Installation

### From Source (Development)

1. Clone the repository:
   ```bash
   git clone https://github.com/xuanquangIT/AI-Translate-Extension.git
   cd AI-Translate-Extension
   ```

2. Load in Chrome/Edge:
   - Open `chrome://extensions/` or `edge://extensions/`
   - Enable **Developer mode**
   - Click **Load unpacked**
   - Select the `src` folder

### From Release

1. Download the latest `.zip` from [Releases](https://github.com/xuanquangIT/AI-Translate-Extension/releases)
2. Extract the zip
3. Load as unpacked extension (see above)

## 🔑 Getting API Keys

Get free API keys from:

| Provider | Free Tier | Get Key |
|----------|-----------|---------|
| **Gemini** ⭐ | 15 RPM, 1,500 RPD | [aistudio.google.com](https://aistudio.google.com/apikey) |
| **Groq** | 30 RPM, 14,400 RPD | [console.groq.com](https://console.groq.com/keys) |
| **OpenRouter** | 20 RPM, varies | [openrouter.ai](https://openrouter.ai/keys) |

> **Default model:** Gemma 3 27B (Gemini) - Great translation quality with free tier!

## 🤖 Available Models

### Free Models

| Provider | Model | Rate Limit |
|----------|-------|------------|
| **Gemini** | Gemma 3 27B ⭐ (default), 12B, 4B | 15 RPM |
| **Gemini** | Gemini 2.5 Flash, Flash Lite, 1.5 Flash | 15-30 RPM |
| **Groq** | Llama 3.1 8B ⚡, Llama 3.3 70B, Qwen3 32B | 30 RPM |
| **OpenRouter** | Qwen3 235B, GPT-OSS 20B, Mistral Small 3.1 | 20 RPM |

### Premium Models

GPT-4.1, GPT-5, Claude 3.7 Sonnet, Claude Opus 4.5, Gemini 2.5 Pro, and more via OpenRouter.

## 📖 Usage

### Translate Selected Text

1. Select any text on a webpage
2. Click the floating **translate button** ✦, OR
3. Press **T** on your keyboard
4. Translation appears as a badge or replaces the text

### Display Modes

- **Badge Mode** (default) - Shows translation next to original text with AI icon
- **Replace Mode** - Replaces selected text with translation (click ✕ to restore)

### Custom Instructions

Add translation style guides in Settings:
- "Use formal Vietnamese"
- "Keep technical terms in English"
- "Translate for a young audience"

Instructions can be enabled/disabled individually and apply to all translations.

## 🏗️ Project Structure

```
AI-Translate-Extension/
├── src/                    # Source code
│   ├── manifest.json       # Extension manifest (MV3)
│   ├── scripts/           
│   │   ├── background.js   # Service worker
│   │   ├── content.js      # Content script
│   │   └── lib/           
│   │       ├── api.js      # API handlers
│   │       ├── config.js   # Configuration
│   │       └── storage.js  # Storage utilities
│   ├── pages/             
│   │   ├── popup/          # Popup UI
│   │   └── options/        # Settings page
│   ├── assets/
│   │   └── icons/          # Extension icons
│   └── _locales/           # Internationalization
├── scripts/                # Build scripts
└── package.json
```

## 🛠️ Development

### Prerequisites
- Node.js 18+
- npm or yarn

### Setup
```bash
npm install
```

### Build for Production
```bash
npm run build        # Build to dist/
npm run build:zip    # Build and create ZIP
```

### Development
Load the `src/` folder directly as an unpacked extension for live development.

## 🌐 Browser Compatibility

| Browser | Status |
|---------|--------|
| Chrome 110+ | ✅ Full support |
| Edge 110+ | ✅ Full support |
| Brave | ✅ Full support |
| Opera | ✅ Full support |
| Vivaldi | ✅ Full support |
| Firefox | ❌ Not supported (Manifest V3) |

## 📄 License

MIT License - see [LICENSE](LICENSE) for details.

## 🤝 Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

---

Made with ❤️ by the LingoFlux Team
