# Security

Report suspected security issues privately through the fork’s GitHub Security tab if private vulnerability reporting is available, or contact the fork owner privately. Share a synthetic reproducer where possible.

Document inputs are untrusted. The app passes PDF bytes to PDF.js without opening them in an iframe, does not instantiate PDF scripting or annotation layers, and disables XFA. It displays output as text and escapes source text for Markdown export. Download and preview URLs are locally generated. Model fetches are restricted to the app's origin and verify byte length and SHA-256 before inference. A private hosting preview may require its own session cookie for these static requests.

The exported app has no backend, secrets or privileged runtime. Use a current browser. Malformed or oversized inputs can still consume substantial resources, and browser or decoder defects remain possible. File size, PDF page count, decoded PDF image size, raster size and recognition batch limits bound common workloads. Cancellation stops the active worker.
