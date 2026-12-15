import type { Line } from "../lib/docnano/parse-client";

export function readingOrder(lines: Line[], width: number): Line[] {
  if (lines.length < 2) return lines;
  const horizontally = [...lines].sort((a, b) => a.box[0] - b.box[0]);
  let end = horizontally[0].box[2];
  let split = 0;
  let widest = width * 0.035;
  for (let i = 1; i < horizontally.length; i++) {
    const gap = horizontally[i].box[0] - end;
    if (gap > widest && i >= 2 && horizontally.length - i >= 2) {
      widest = gap;
      split = i;
    }
    end = Math.max(end, horizontally[i].box[2]);
  }
  if (split) {
    const left = horizontally.slice(0, split);
    const right = horizontally.slice(split);
    const rowOverlap = Math.min(...left.map(l => l.box[1])) <= Math.max(...right.map(l => l.box[3])) &&
      Math.min(...right.map(l => l.box[1])) <= Math.max(...left.map(l => l.box[3]));
    if (rowOverlap) return [...readingOrder(left, width), ...readingOrder(right, width)];
  }
  return [...lines].sort((a, b) => {
    const tolerance = 0.35 * Math.min(a.box[3] - a.box[1], b.box[3] - b.box[1]);
    return Math.abs(a.box[1] - b.box[1]) <= tolerance ? a.box[0] - b.box[0] : a.box[1] - b.box[1];
  });
}
