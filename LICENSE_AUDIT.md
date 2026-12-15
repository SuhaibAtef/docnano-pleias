# License audit

| Component | License | Review |
| --- | --- | --- |
| DocNano | Apache-2.0 | Preserved the upstream LICENSE and attribution. The fork and upstream started at `71d584fa43756fed6b102d424ed08a1464e6ffea`. |
| Pleias-OCR source and ONNX artifacts | MIT | The model card at revision `2010e19f4e1170e61820103093d3b907c6cfd978` declares MIT for the release. The immutable artifact manifest records SHA-256 hashes, and notices identify the source. |
| PP-DocLayoutV4 ONNX | Apache-2.0 | PaddlePaddle’s model and the published browser-compatible derivative both declare Apache-2.0. The manifest pins the derivative revision, byte count and SHA-256. The derivative modifies two FLOAT64 indexing calculations for browser execution. |
| PDF.js | Apache-2.0 | Includes the npm package license and notices for redistributed PDF support fonts, ICC profiles and codecs. |
| ONNX Runtime Web | MIT | Includes the matching upstream license and third-party notices for the WASM distribution. |
| IBM Plex | OFL-1.1 | Upstream font notices are retained alongside the source fonts and in the published artifact. |
| Next.js, React and UI dependencies | See generated npm notice | CI enumerates installed production dependencies and blocks unreviewed licenses. Next.js's optional sharp/libvips binary can be installed during the build. The static artifact contains only browser assets and excludes the native binary. |

OCRia, its model download and the Python runtime were removed. LlamaIndex’s published OCRia-nano Model License identifies both 1.0 and 1.5, is based on modified OpenRAIL-M, and imposes revenue, funding and competing-service restrictions. The new source and static artifact contain no OCRia models. [Published OCRia-nano Model License](https://huggingface.co/llamaindex/OCRia-nano/blob/main/LICENSE) Legacy repository sample PDFs are outside the deployment and are not used for tests. Automated fixtures are generated from repository-authored text, graphics and PDF objects. The cursive PNG was rendered using the SIL OFL 1.1 typeface [Caveat](https://github.com/google/fonts/tree/main/ofl/caveat). The Arabic and Chinese PNGs use Noto Naskh Arabic and Noto Sans CJK SC, both under SIL OFL 1.1. These fixtures contain pixels. The source font files are outside the repository and shipped website.

The site publishes project and third-party notices under `runtime/`. [Upstream Pleias model card](https://huggingface.co/PleIAs/Pleias-OCR/tree/2010e19f4e1170e61820103093d3b907c6cfd978) · [Third-party notices](THIRD_PARTY_NOTICES.md)
