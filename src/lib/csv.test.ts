import { describe, it, expect } from "vitest";
import { csvCell, raw, toCsv } from "./csv";

/** Minimal RFC 4180 reader, to prove what we write can be read back unchanged. */
function parse(csv: string): string[][] {
  const text = csv.replace(/^\uFEFF/, "");
  const rows: string[][] = [[]];
  let cur = ""; let q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) { if (ch === '"' && text[i + 1] === '"') { cur += '"'; i++; } else if (ch === '"') q = false; else cur += ch; }
    else if (ch === '"') q = true;
    else if (ch === ",") { rows[rows.length - 1].push(cur); cur = ""; }
    else if (ch === "\r" && text[i + 1] === "\n") { rows[rows.length - 1].push(cur); cur = ""; rows.push([]); i++; }
    else cur += ch;
  }
  return rows.filter((r) => r.length);
}

describe("csvCell", () => {
  it("leaves plain text alone and blanks empties", () => {
    expect(csvCell("Groceries")).toBe("Groceries");
    expect(csvCell(null)).toBe("");
    expect(csvCell(undefined)).toBe("");
    expect(csvCell(42)).toBe("42");
    expect(csvCell(Number.NaN)).toBe("");
  });
  it("quotes commas, quotes and line breaks", () => {
    expect(csvCell("a,b")).toBe('"a,b"');
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
    expect(csvCell("line1\nline2")).toBe('"line1\nline2"');
    expect(csvCell(" padded ")).toBe('" padded "');
  });
  it("neutralises spreadsheet formulas in text", () => {
    for (const evil of ["=1+1", "+SUM(A1)", "-2+3", "@cmd", "=HYPERLINK(\"http://evil\",\"x\")", "  =1+1", "\t=1", "\r=1"]) {
      expect(csvCell(evil).replace(/^"/, "")).toMatch(/^'/);
    }
    expect(csvCell("5 = 5")).toBe("5 = 5");          // only a leading operator is dangerous
  });
  it("keeps genuine numbers numeric, including negatives", () => {
    expect(csvCell(raw("-12.50"))).toBe("-12.50");
    expect(csvCell(raw("555.00"))).toBe("555.00");
    expect(csvCell(raw("=1+1"))).toBe("'=1+1");      // anything not numeric is treated as text
    expect(csvCell(raw("1e5"))).toBe("1e5");
  });
});

describe("toCsv", () => {
  it("starts with a byte order mark and uses CRLF", () => {
    const out = toCsv(["a", "b"], [["1", "2"]]);
    expect(out.startsWith("\uFEFF")).toBe(true);
    expect(out).toBe("\uFEFFa,b\r\n1,2\r\n");
  });
  it("round-trips awkward real-world text", () => {
    const tricky = ['He said "no", twice', "Café, crème brûlée", "Polish złoty, đồng, دينار", "multi\nline\nnote", "", "=cmd|' /C calc'!A0"];
    const back = parse(toCsv(["text"], tricky.map((t) => [t])));
    expect(back[0]).toEqual(["text"]);
    const got = back.slice(1).map((r) => r[0]);
    expect(got.slice(0, 5)).toEqual(tricky.slice(0, 5));
    expect(got[5].startsWith("'=")).toBe(true);
  });
});
