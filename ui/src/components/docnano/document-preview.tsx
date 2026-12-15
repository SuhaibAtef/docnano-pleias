"use client";

import { useState } from "react";
import type { Box, Page } from "@/lib/docnano/parse-client";
import { cn } from "@/lib/utils";

function outline([left, top, right, bottom]: Box) {
  return { x: left, y: top, width: Math.max(0, right - left), height: Math.max(0, bottom - top) };
}

export function DocumentPreview({ url, isPdf, page }: { url: string; isPdf: boolean; page?: Page }) {
  const [showLayout, setShowLayout] = useState(false);
  const layout = showLayout ? page : undefined;
  const tables = layout?.tables ?? [];
  const regions = layout?.layoutRegions;
  const tableRegions = regions?.filter(region => region.label === "table").length ?? 0;

  return (
    <div className="mt-3 space-y-2">
      {page && (
        <button type="button" aria-pressed={showLayout} onClick={() => setShowLayout(value => !value)}
          className="rounded-sm border border-rule px-2.5 py-1 text-xs text-foreground hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring aria-pressed:bg-secondary">
          Layout overlay
        </button>
      )}
      <div className="relative overflow-hidden rounded border border-rule">
        {/* eslint-disable-next-line @next/next/no-img-element -- The source is a blob rendered by the local worker. */}
        <img src={url} alt={isPdf ? "First page preview" : "Image preview"}
          className={cn("block w-full object-contain", layout ? "max-h-[70vh]" : "max-h-64")} />
        {layout && (
          <svg className="pointer-events-none absolute inset-0 h-full w-full"
            viewBox={`0 0 ${layout.width} ${layout.height}`} role="img"
            aria-label={isPdf ? "First page layout overlay" : "Image layout overlay"}>
            {regions && (
              <g aria-label="Advanced layout regions" fill="none" stroke="#7e22ce" strokeWidth="1.5" strokeDasharray="3 3">
                {regions.map(({ polygon, label, confidence }, index) => (
                  <polygon key={index} points={polygon.map(point => point.join(",")).join(" ")}
                    vectorEffect="non-scaling-stroke" className="pointer-events-auto">
                    <title>{label.replaceAll("_", " ")} ({Math.round(confidence * 100)}%)</title>
                  </polygon>
                ))}
              </g>
            )}
            <g aria-label="Detected text" fill="#0ea5e9" fillOpacity="0.10" stroke="#0369a1">
              {layout.lines.map((line, index) => (
                <rect key={index} {...outline(line.box)} vectorEffect="non-scaling-stroke" />
              ))}
            </g>
            <g aria-label="Detected tables" fill="none" stroke="#b45309" strokeWidth="2" strokeDasharray="5 3">
              {tables.map((table, index) => (
                <rect key={index} {...outline(table.box)} vectorEffect="non-scaling-stroke" />
              ))}
            </g>
          </svg>
        )}
      </div>
      {layout && (
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
          {isPdf && <span>Page 1</span>}
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2.5 border border-sky-700 bg-sky-500/10" aria-hidden="true" />
            {layout.lines.length} {layout.lines.length === 1 ? "text box" : "text boxes"}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2.5 border border-dashed border-amber-700" aria-hidden="true" />
            {tables.length} {tables.length === 1 ? "table" : "tables"}
          </span>
          {regions && (
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2.5 border border-dotted border-purple-700" aria-hidden="true" />
              {regions.length} layout {regions.length === 1 ? "region" : "regions"} ({tableRegions} {tableRegions === 1 ? "table region" : "table regions"})
            </span>
          )}
        </div>
      )}
    </div>
  );
}
