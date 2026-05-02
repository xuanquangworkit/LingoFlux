# Changelog

All notable changes to LingoFlux Translator will be documented in this file.

## [1.0.0] - 2024-12-08

### Added
- Initial release
- Full page translation support
- Selection translation with floating button
- Keyboard shortcut (T) for quick translation
- Multi-provider support: Gemini, Groq, OpenRouter
- Smart model fallback on rate limits
- Custom translation instructions
- Per-site instruction memory
- 20+ language support
- Dark mode UI
- Chrome, Edge, and Chromium browser support

### Providers Supported
- **Gemini**: gemini-2.5-flash, gemini-2.5-flash-lite, gemini-1.5-flash, gemini-2.5-pro
- **Groq**: llama-3.1-8b-instant, llama-3.3-70b-versatile, qwen3-32b
- **OpenRouter**: qwen3-235b, gpt-oss-20b, mistral-small-3.1, and premium models

### Technical
- Manifest V3 compliant
- ES Module architecture
- Modular codebase (config, api, storage)
- Localization support (_locales)
- Professional project structure
