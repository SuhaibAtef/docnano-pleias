# DocNano — Project Documentation

## 1. Overview

DocNano is a small Python package for parsing documents (PDFs, images, Office files) into Markdown, JSON, or plain text. Everything runs locally on the CPU, with no external API calls. It is a thin wrapper around two components:

- [LiteParse](https://github.com/run-llama/liteparse) — the document parsing engine (layout and table recovery).
- [OCRia-nano-1.5](https://huggingface.co/llamaindex/OCRia-nano-1.5) — the OCR model, loaded in LiteParse as the `ocria-nano` backend.

DocNano exposes the engine through three interfaces:

| Interface | Entry point | Purpose |
|---|---|---|
| Python API | `docnano.DocNano`, `docnano.parse_document` | Use from your own code |
| Command line | `docnano` (`docnano.cli:main`) | Parse a file from the terminal |
| Web UI | `docnano-ui` (`docnano.server:main`) + the `ui/` site's `/app` page | Upload a file and view, copy or download the result in a browser |

Claimed features (from the README): 100% local and private, learned layout and table recovery, and multilingual OCR (Latin, CJK, RTL, and other scripts).

- **Version:** 0.1.0
- **Author:** Afiz (afizshaik@in.ibm.com)
- **Python:** `>=3.12` (`.python-version` and the `.venv` use 3.12)
- **Package manager / build:** [`uv`](https://docs.astral.sh/uv/) with the `uv_build` backend

---

## 2. Repository Layout

```
docnano/
├── pyproject.toml          # Package metadata, dependencies, scripts, build backend
├── uv.lock                 # Locked dependency versions
├── .python-version         # Pinned Python version for uv
├── .gitignore              # Ignores __pycache__, build artifacts, .venv
├── README.md               # Short intro and quick start
├── samples/
│   ├── attention_is_all_you_need.pdf   # Multi-page academic paper (layout/table test)
│   └── sample_invoice.pdf              # Invoice (table/structured data test)
├── ui/                     # Next.js static site (docs, playground, /app parser page)
│   └── dist/               # Static export served by docnano-ui (created by `pnpm build`)
└── src/docnano/
    ├── __init__.py         # Public API exports, __version__
    ├── core.py             # DocNano class and parse_document() helper
    ├── cli.py              # argparse command-line interface
    └── server.py           # Local Starlette server: POST /api/parse + static ui/dist
```

It uses the `src/` layout. The package is installed in editable mode in `.venv` (see `docnano.pth`).

---

## 3. Installation and Setup

```bash
# Install dependencies into .venv
uv sync
```

Direct dependencies (`pyproject.toml`):

| Package | Minimum version | Role |
|---|---|---|
| `liteparse` | 2.23.3 | Parsing and OCR engine |
| `starlette` | 1.10.0 | Web UI HTTP server |
| `uvicorn` | 0.55.0 | ASGI server for the web UI |
| `python-multipart` | 0.0.34 | Multipart upload parsing |

Transitive dependencies in the lockfile include numpy, pandas, pyarrow, pillow, and others.

**First run:** `DocNano.__init__` calls `models.pull("ocria-nano")`, which fetches the OCR model if it is not already present. The first run therefore needs network access and some extra time. Later runs reuse the local model.

---

## 4. Usage

### 4.1 Command line

```bash
uv run docnano <file> [-f {markdown,json,text}] [-o OUTPUT]
```

| Argument | Description | Default |
|---|---|---|
| `file` | Path to a PDF, image, or document | required |
| `-f`, `--format` | `markdown`, `json`, or `text` | `markdown` |
| `-o`, `--output` | Write the result to this file instead of stdout | stdout |

Examples:

```bash
# Print Markdown to the terminal
uv run docnano samples/sample_invoice.pdf

# Save JSON to a file
uv run docnano samples/attention_is_all_you_need.pdf -f json -o paper.json
```

On any exception the CLI prints `Error: <message>` to stderr and exits with status 1.

### 4.2 Web UI

```bash
cd ui && pnpm install && pnpm build     # one-time: build the static site into ui/dist
uv run docnano-ui [-p PORT]             # then open http://127.0.0.1:8501/app/
```

The `/app` page of the site provides:

- A drop zone accepting `pdf, png, jpg, jpeg, docx, pptx, xlsx` (up to 50 MB).
- An output format toggle (`markdown`, `json`, `text`) and `extract blocks` / `extract images` options.
- A result panel with the raw output, parse time, **Copy** and **Download** (with the matching MIME type).

The server binds to `127.0.0.1` only. Endpoints: `GET /api/health`, `POST /api/parse` (multipart fields `file`, `format`, `extract_blocks`, `extract_images`; returns `{text, format, elapsed_ms}`), and the static site at `/`. Errors are generic JSON (`400`, `413`, `415`, `500`).

### 4.3 Python API

```python
from docnano import DocNano, parse_document

# Convenience helper: returns the parsed text as a string
text = parse_document("samples/sample_invoice.pdf", output_format="markdown")

# Reusable parser (preferred when parsing many files)
nano = DocNano(output_format="json", extract_blocks=True, extract_images=False)
result = nano.parse("samples/attention_is_all_you_need.pdf")
print(result.text)
```

---

## 5. Module Reference

### 5.1 `docnano/__init__.py`

Exports `DocNano` and `parse_document`, and defines `__version__ = "0.1.0"`.

### 5.2 `docnano/core.py`

**`class DocNano(output_format="markdown", extract_blocks=False, extract_images=False)`**

| Parameter | Type | Meaning |
|---|---|---|
| `output_format` | `"markdown" \| "json" \| "text"` | Format of the parsed output |
| `extract_blocks` | `bool` | Passed through to LiteParse to extract structural blocks |
| `extract_images` | `bool` | Passed through to LiteParse to extract images |

Constructor behavior:

1. Calls `liteparse.models.pull("ocria-nano")` to ensure the OCR model is available.
2. Stores the options as attributes.
3. Builds `LiteParse(ocr_backend="ocria-nano", output_format=..., extract_blocks=..., extract_images=...)` and keeps it as `self._parser`.

**`DocNano.parse(file_path) -> Any`**

- Accepts a `str` or `Path`, expands `~`, and resolves it to an absolute path.
- Raises `FileNotFoundError("File not found: <path>")` if the path does not exist.
- Returns the LiteParse result object. The code reads its `.text` attribute for the output string.

**`parse_document(file_path, output_format="markdown") -> str`**

A one-shot helper that creates a new `DocNano`, parses the file, and returns `result.text` (or `str(result)` if there is no `.text`). It re-creates the parser on every call, so use `DocNano` directly for batches.

### 5.3 `docnano/cli.py`

`main()` builds an `argparse` parser (see 4.1), creates a `DocNano` for the chosen format, parses the file, and either writes UTF-8 text to `--output` or prints it. It is registered as the `docnano` console script and can also run via `python -m docnano.cli`.

### 5.4 `docnano/server.py`

A Starlette app (`create_app`) run by `main()` through uvicorn on `127.0.0.1`:

1. `POST /api/parse` validates the extension and format against allowlists, enforces the 50 MB limit and a single-file form, and writes the upload to a `TemporaryDirectory`.
2. Parsing runs in a threadpool; one `DocNano` is cached per `(format, extract_blocks, extract_images)` under a lock, so the model is loaded once per combination.
3. Errors return generic JSON messages; details are not exposed to the client.
4. When `ui/dist` exists it is mounted at `/` (`StaticFiles(html=True)`).

---

## 6. Data Flow

```mermaid
flowchart LR
    A[Input file<br/>PDF / image / Office] --> B{Interface}
    B -->|CLI| C[cli.main]
    B -->|Web| D[server.py<br/>temp file]
    B -->|Python| E[DocNano / parse_document]
    C --> F[DocNano.parse]
    D --> F
    E --> F
    F --> G[LiteParse<br/>ocr_backend=ocria-nano]
    G --> H[Result .text<br/>markdown / json / text]
```

---

## 7. Sample Files

| File | Intended use |
|---|---|
| `samples/attention_is_all_you_need.pdf` | A multi-page research paper, useful for testing layout, headings, tables, and equations |
| `samples/sample_invoice.pdf` | An invoice, useful for testing tabular and key-value extraction |

---

## 8. Observations and Known Limitations

These come from reading the code. None were verified by running it.

1. **Network on first use.** `models.pull("ocria-nano")` runs on every `DocNano()` construction. It may be a cheap no-op when the model is cached, but the first run needs network access, which sits slightly at odds with the "fully local" claim.
2. **No tests.** The repository has no test suite or CI configuration.
3. **Web UI needs a build step.** `ui/dist` must be built with `pnpm build` before `docnano-ui` can serve the page; without it only the API is available.
4. **Raw output only.** The `/app` result panel shows the output as raw text; it does not render Markdown or JSON.
5. **Upload types vs. CLI.** The UI limits uploads to `pdf, png, jpg, jpeg, docx, pptx, xlsx` and 50 MB. The CLI imposes no restriction beyond what LiteParse supports.
6. **`extract_blocks` / `extract_images`** are available on `DocNano` and in the UI, but are not exposed through the CLI.
7. **Local only.** The server has no authentication and is meant for loopback use.
8. **Metadata.** `pyproject.toml` still has the placeholder description "Add your description here".
9. **Version duplication.** The version is defined in both `pyproject.toml` and `__init__.py`, so they can drift apart.
10. **Git state.** Everything is untracked (no commits yet), and `.DS_Store` is not in `.gitignore`.
11. **Error handling.** The CLI catches a broad `Exception` and prints only its message, which is simple but hides tracebacks when debugging.

---

## 9. Suggested Next Steps

- Add a short description in `pyproject.toml` and add `.DS_Store` to `.gitignore`.
- Add `pytest` tests that parse the two sample PDFs and assert on non-empty output.
- Expose `--extract-blocks` / `--extract-images` flags in the CLI.
- Read the version from a single source (for example `importlib.metadata.version("docnano")`).

---

## 10. Quick Reference

```bash
uv sync                                          # install
uv run docnano samples/sample_invoice.pdf        # CLI, Markdown to stdout
uv run docnano file.pdf -f json -o out.json      # CLI, JSON to file
(cd ui && pnpm build) && uv run docnano-ui       # web UI at http://127.0.0.1:8501/app/
```
