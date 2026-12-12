import argparse
import sys
from pathlib import Path

from docnano.core import DocNano


def main():
    parser = argparse.ArgumentParser(
        description="DocNano: Fast local document parsing with OCRia-nano-1.5"
    )
    parser.add_argument("file", help="Path to PDF, image, or document to parse")
    parser.add_argument(
        "-f",
        "--format",
        choices=["markdown", "json", "text"],
        default="markdown",
        help="Output format (default: markdown)",
    )
    parser.add_argument(
        "-o",
        "--output",
        type=str,
        default=None,
        help="Output file path (prints to stdout if omitted)",
    )

    args = parser.parse_args()

    try:
        nano = DocNano(output_format=args.format)
        result = nano.parse(args.file)
        content = result.text if hasattr(result, "text") else str(result)

        if args.output:
            Path(args.output).write_text(content, encoding="utf-8")
            print(f"Parsed output saved to {args.output}")
        else:
            print(content)
    except Exception as e:
        print(f"Error: {e}", file=sys.stderr)
        sys.exit(1)


if __name__ == "__main__":
    main()
