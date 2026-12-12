import type { Metadata } from "next";
import { CodeBlock } from "@/components/code-block";
import { Callout, Code, DocSection, DocTable, P, UL, DefinitionList } from "@/components/docs/doc-primitives";
import { DocPageHeader } from "@/components/docs/doc-page-header";

export const metadata: Metadata = {
  title: "DocNano - Documentation",
  description:
    "Complete reference for DocNano: Python API, CLI, Web UI, and local document parsing with OCRia-nano-1.5 and LiteParse.",
};

export default function DocsPage() {
  return (
    <>
      <DocPageHeader
        title="Documentation"
        lead="DocNano parses PDFs, images, and Office files into Markdown, JSON, or plain text. Everything runs locally on your CPU with zero external API calls."
      />
      <div className="mt-8 space-y-12">
        {/* Overview */}
        <DocSection id="overview" title="1. Overview & Architecture">
          <P>
            DocNano is a lightweight Python package and local web application that wraps two core components:
          </P>
          <UL
            items={[
              <>
                <strong className="text-foreground">LiteParse (≥ 2.23.3)</strong> — The high-performance document parsing engine that recovers layouts, reading order, and complex tables.
              </>,
              <>
                <strong className="text-foreground">OCRia-nano-1.5</strong> — The CPU-first neural OCR model loaded in LiteParse as the <Code>ocria-nano</Code> backend.
              </>,
            ]}
          />
          <DocTable
            head={["Interface", "Entry point", "Purpose"]}
            rows={[
              ["Web UI", <Code key="ui">docnano-ui</Code>, "Interactive browser dropzone and live parsing on 127.0.0.1"],
              ["Python API", <Code key="api">docnano.DocNano</Code>, "Programmatic parsing inside Python pipelines"],
              ["Command Line", <Code key="cli">docnano</Code>, "Terminal command for CLI parsing and batch scripts"],
            ]}
          />
          <Callout tone="note" title="100% Local & Private">
            <p>
              Documents are processed directly in your local Python environment. Files uploaded to the Web UI are saved
              temporarily on <Code>127.0.0.1</Code> and deleted immediately once parsing completes. No data leaves your machine.
            </p>
          </Callout>
        </DocSection>

        {/* Installation */}
        <DocSection id="installation" title="2. Installation">
          <P>
            DocNano targets Python 3.12 or newer and uses <Code>uv</Code> for dependency management:
          </P>
          <CodeBlock label="bash" code={"# Clone and install dependencies with uv\nuv sync"} />
          <P>
            The first time you run a parse, DocNano automatically downloads the OCR model weights (~100 MB) via{" "}
            <Code>models.pull(&quot;ocria-nano&quot;)</Code>. This initial setup requires internet access; subsequent runs
            execute completely offline.
          </P>
        </DocSection>

        {/* Web UI & REST API */}
        <DocSection id="web-ui" title="3. Web UI & REST API">
          <P>Start the local Starlette/Uvicorn server with the pre-built static UI:</P>
          <CodeBlock label="bash" code={"uv run docnano-ui   # Opens at http://127.0.0.1:8501/"} />
          <P>
            The server exposes two HTTP endpoints bound strictly to loopback:
          </P>
          <DocTable
            head={["Endpoint", "Method", "Description"]}
            rows={[
              [<Code key="health">/api/health</Code>, "GET", "Health check endpoint; returns {\"status\": \"ok\"}"],
              [<Code key="parse">/api/parse</Code>, "POST", "Multipart upload endpoint; accepts file (up to 50 MB) and options"],
            ]}
          />
          <P>Supported upload formats: <Code>.pdf, .png, .jpg, .jpeg, .docx, .pptx, .xlsx</Code>.</P>
        </DocSection>

        {/* Python API */}
        <DocSection id="python-api" title="4. Python API Reference">
          <P>
            For Python applications, use <Code>DocNano</Code> for batch operations or <Code>parse_document</Code> for one-shot parsing:
          </P>
          <CodeBlock
            label="python"
            code={`from docnano import DocNano, parse_document

# 1. One-shot helper (returns parsed string)
text = parse_document("sample_invoice.pdf", output_format="markdown")

# 2. Reusable DocNano instance (avoids reloading model weights)
parser = DocNano(output_format="json", extract_blocks=True, extract_images=False)
result = parser.parse("document.pdf")
print(result.text)`}
          />
          <DefinitionList
            items={[
              {
                term: "output_format",
                detail: "\"markdown\" (default), \"json\", or \"text\".",
              },
              {
                term: "extract_blocks",
                detail: "Boolean. When True, extracts structured bounding boxes and layout blocks.",
              },
              {
                term: "extract_images",
                detail: "Boolean. When True, extracts embedded document images.",
              },
            ]}
          />
        </DocSection>

        {/* CLI */}
        <DocSection id="cli" title="5. Command Line (CLI) Reference">
          <P>Parse files directly from terminal scripts:</P>
          <CodeBlock
            label="bash"
            code={`# Default Markdown to stdout
uv run docnano samples/sample_invoice.pdf

# Structured JSON to a file
uv run docnano samples/attention_is_all_you_need.pdf -f json -o paper.json

# Plain text
uv run docnano scan.png -f text`}
          />
          <DocTable
            head={["Argument", "Flag", "Description", "Default"]}
            rows={[
              ["file", "Positional", "Path to PDF, image, or Office document", "Required"],
              ["--format", "-f", "Output format: markdown, json, or text", "markdown"],
              ["--output", "-o", "Output file path (prints to stdout if omitted)", "stdout"],
            ]}
          />
        </DocSection>

        {/* Module Reference */}
        <DocSection id="module-reference" title="6. Module Reference & Structure">
          <DocTable
            head={["Module", "Purpose"]}
            rows={[
              [<Code key="init">docnano.__init__</Code>, "Exports DocNano, parse_document, and version metadata"],
              [<Code key="core">docnano.core</Code>, "DocNano class implementation and LiteParse wrapper"],
              [<Code key="cli">docnano.cli</Code>, "Command line interface argument parser and entry point"],
              [<Code key="server">docnano.server</Code>, "Starlette/Uvicorn server hosting REST API and static UI"],
            ]}
          />
          <P>
            Bundled test samples are available in the <Code>samples/</Code> directory:
          </P>
          <UL
            items={[
              <>
                <Code>samples/sample_invoice.pdf</Code> — Single-page invoice for table and key-value extraction tests.
              </>,
              <>
                <Code>samples/attention_is_all_you_need.pdf</Code> — Multi-page academic paper for layout and heading hierarchy tests.
              </>,
            ]}
          />
        </DocSection>
      </div>
    </>
  );
}
