# Privacy

DocNano processes selected files in workers on your device. The app sends no document bytes, filenames, previews or extracted text over the network. It has no accounts, telemetry, analytics, server-side storage or inference API.

Your browser makes ordinary requests to GitHub Pages for application resources. OCR requests pinned model files from that same host, and PDF rendering may request bundled fonts or decoders. As with any hosted static site, the host can see connection metadata and which public assets were requested.

Only model weights are explicitly written to Cache Storage. Browser HTTP caching may also retain public assets. In-progress inputs and results are held in memory. Downloading or copying results creates a file or clipboard entry controlled by your device. Third-party links in the footer open the named sites when visited.
