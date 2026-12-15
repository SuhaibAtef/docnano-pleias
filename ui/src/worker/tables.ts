import type { Box, Line, Table } from "../lib/docnano/parse-client";
import type { Raster } from "./pixels";

type Rule = { at: number; start: number; end: number };
export type TableGrid = { x: number[]; y: number[] };

function rules(image: Raster, horizontal: boolean): Rule[] {
  const length = horizontal ? image.width : image.height;
  const cross = horizontal ? image.height : image.width;
  const minimum = Math.max(32, Math.round(length * .08));
  const found: Rule[] = [];
  for (let at = 0; at < cross; at++) {
    let start = 0;
    for (let p = 0; p <= length; p++) {
      const color = p === length ? 255 : image.data[horizontal ? at * image.width + p : p * image.width + at];
      if (color < 175) continue;
      if (p - start >= minimum) {
        const previous = found.findLast(rule => rule.at >= at - 2 && Math.abs(rule.start - start) <= 3 && Math.abs(rule.end - p) <= 3);
        if (previous) previous.at = at;
        else found.push({ at, start, end: p });
        if (found.length > 300) return [];
      }
      start = p + 1;
    }
  }
  return found;
}

export function findRuledGrids(image: Raster): TableGrid[] {
  const horizontal = rules(image, true);
  if (horizontal.length < 3) return [];
  const vertical = rules(image, false);
  const groups: Rule[][] = [];
  const tolerance = 6;
  for (const rule of horizontal) {
    const group = groups.find(([first]) => Math.abs(first.start - rule.start) <= tolerance && Math.abs(first.end - rule.end) <= tolerance);
    if (group) group.push(rule);
    else groups.push([rule]);
  }

  const grids: TableGrid[] = [];
  for (const rows of groups) {
    if (rows.length < 3 || rows.length > 32) continue;
    const first = rows[0], last = rows[rows.length - 1];
    const columns = vertical.filter(rule => rule.at >= first.start - tolerance && rule.at <= first.end + tolerance &&
      Math.abs(rule.start - first.at) <= tolerance && Math.abs(rule.end - last.at) <= tolerance);
    if (columns.length < 3 || columns.length > 16) continue;
    const left = columns[0].at, right = columns[columns.length - 1].at;
    if (Math.abs(left - first.start) > tolerance || Math.abs(right - first.end) > tolerance) continue;
    const x = columns.map(rule => rule.at), y = rows.map(rule => rule.at);
    if ([x, y].some(values => values.some((value, i) => i > 0 && value - values[i - 1] < 10))) continue;
    grids.push({ x, y });
  }
  return grids;
}

export function cellAt({ x, y }: TableGrid, [l, t, r, b]: Box) {
  const cx = (l + r) / 2, cy = (t + b) / 2;
  if (cx <= x[0] || cx >= x.at(-1)! || cy <= y[0] || cy >= y.at(-1)!) return null;
  return { column: x.findIndex(edge => edge > cx) - 1, row: y.findIndex(edge => edge > cy) - 1 };
}

export function readTables(grids: TableGrid[], lines: Line[], tolerance = 6): Table[] {
  if (lines.length < 4) return [];
  const tables: Table[] = [];
  for (const grid of grids) {
    const { x, y } = grid;
    const cells = y.slice(1).map(() => x.slice(1).map((): Line[] => []));
    let overlapsRule = false;
    for (const line of lines) {
      const [l, t, r, b] = line.box;
      const position = cellAt(grid, line.box);
      if (!position) continue;
      const { column: col, row } = position;
      if (l < x[col] - tolerance || r > x[col + 1] + tolerance ||
          t < y[row] - tolerance || b > y[row + 1] + tolerance) overlapsRule = true;
      cells[row][col].push(line);
    }
    if (overlapsRule || cells.filter(row => row.some(cell => cell.length)).length < 2 ||
        x.slice(1).filter((_, col) => cells.some(row => row[col].length)).length < 2) continue;
    const box: Box = [x[0], y[0], x.at(-1)!, y.at(-1)!];
    tables.push({ box, rows: cells.map(row => row.map(cell => cell.sort((a, b) => a.box[1] - b.box[1])
      .map(line => line.text).join(" "))) });
  }
  return tables;
}

export function ruledTables(image: Raster, lines: Line[]): Table[] {
  return lines.length >= 4 ? readTables(findRuledGrids(image), lines) : [];
}
