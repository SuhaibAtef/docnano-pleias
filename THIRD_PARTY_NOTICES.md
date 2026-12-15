# Third-party notices

- DocNano is derived from [afizs/docnano](https://github.com/afizs/docnano) under Apache-2.0. See the preserved [LICENSE](LICENSE).
- Pleias-OCR models and reference preprocessing and decoding are published by [Pleias](https://huggingface.co/PleIAs/Pleias-OCR/tree/2010e19f4e1170e61820103093d3b907c6cfd978) under MIT. The TypeScript OCR implementation draws on the reference inference source.
- [PP-DocLayoutV4](https://huggingface.co/PaddlePaddle/PP-DocLayoutV4_onnx) is published by PaddlePaddle under Apache-2.0. The app redistributes the [browser-compatible ONNX derivative](https://huggingface.co/sinkect/PP-DocLayoutV4-ONNX-WebGPU/tree/07136ae0c10b13d7c8518276876680b2db39b32f), which changes two indexing calculations from FLOAT64 to FLOAT32. See [LICENSE](LICENSE).
- [PDF.js](https://github.com/mozilla/pdf.js) is Apache-2.0. The static build includes its license and the upstream asset notices in the standard fonts, ICC, and WASM directories.
- [ONNX Runtime Web](https://github.com/microsoft/onnxruntime) is MIT.
- [IBM Plex](https://github.com/IBM/plex) is SIL Open Font License 1.1. Original notices are preserved with the font files and are included in the static build.

The deployment includes the ONNX Runtime and Pleias notices and the generated npm dependency notices under `runtime/notices/`. See the [checked-in model and runtime notices](ui/notices).
