/** A cell is text, a trusted number, an empty value, or { raw } for numeric text such as "-12.50". */
export type Cell = string | number | null | undefined | { raw: string };

const NUMERIC = /^-?\d+(\.\d+)?$/;
const FORMULA_START = /^\s*[=+\-@]/;

/** Numeric text that must stay a number in the spreadsheet (so "-12.50" is not treated as a formula). */
export const raw = (value: string): Cell => ({ raw: value });

/**
 * One CSV cell, RFC 4180 quoting. Text that a spreadsheet could run as a formula (starts with = + - @ or
 * whitespace before them) gets a leading apostrophe, which blocks "CSV injection" from descriptions and notes.
 */
export function csvCell(cell: Cell): string {
  if (cell === null || cell === undefined) return "";
  if (typeof cell === "object") return NUMERIC.test(cell.raw) ? cell.raw : csvCell(cell.raw);
  if (typeof cell === "number") return Number.isFinite(cell) ? String(cell) : "";
  let s = cell;
  if (FORMULA_START.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) || s !== s.trim() ? `"${s.replace(/"/g, '""')}"` : s;
}

/** A whole file: UTF-8 byte order mark (so Excel reads accents and Arabic correctly) and CRLF line ends. */
export function toCsv(headers: string[], rows: Cell[][]): string {
  return "\uFEFF" + [headers, ...rows].map((r) => r.map(csvCell).join(",")).join("\r\n") + "\r\n";
}
