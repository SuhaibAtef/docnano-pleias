# Repository guide

- The Next.js app is in `ui/`. Processing starts in `ui/src/worker/index.ts`. The document, OCR and model-store modules own PDF handling, inference and artifact verification.
- Keep document bytes, filenames, extracted text and previews on the device. Static requests must remain same-origin and must contain no document information. Keep the runtime compatible with GitHub Pages without cross-origin isolation.
- Keep model files out of Git. Pin the revision, byte length and SHA-256 for every distributed weight and update the license audit when the bundle changes.
- Use synthetic, repository-authored fixtures for browser QA. Verify actual browser inference for recognition changes. Keep exported schema changes explicit.
- Run linting, type checking, unit tests, license checks, the Pages-path static build and the Playwright suite as documented in the README.
