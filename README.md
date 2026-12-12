# DocNano 📄

A fast, lightweight, and completely local document parsing application built with [LiteParse](https://github.com/run-llama/liteparse) and [OCRia-nano-1.5](https://huggingface.co/llamaindex/OCRia-nano-1.5).

<img width="1174" height="626" alt="image" src="https://github.com/user-attachments/assets/dddb46cc-5462-40b6-8d92-4852eefc9271" />


## Features

- **100% Local & Private:** Runs entirely on CPU without external API calls or GPUs.
- **Learned Layout & Tables:** LayoutNet automatically recovers complex tables and structural hierarchies.
- **Multilingual OCR:** Built-in line detector and script router (Latin, CJK, RTL, and world scripts).

## Quick Start with `uv`

1. **Install dependencies:**
   ```bash
   uv sync
   ```

2. **Web UI (optional):** build the site once, then start the local server (binds to `127.0.0.1` only):
   ```bash
   (cd ui && pnpm install && pnpm build)
   uv run docnano-ui   # open http://127.0.0.1:8501/app/
   ```

