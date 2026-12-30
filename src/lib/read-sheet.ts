"use client";
// Opens a .xlsx or CSV file in the browser. Nothing is uploaded by doing this.
import Papa from "papaparse";
import { MAX_SHEET_BYTES, Sheet, tidy } from "./sheets";

export async function readSheets(file: File): Promise<Sheet[]> {
  if (file.size > MAX_SHEET_BYTES) throw new Error("Spreadsheets can be up to 2 MB. Split it into smaller files.");
  if (/\.xlsx$/i.test(file.name)) {
    try {
      const { default: read } = await import("read-excel-file/browser");
      return (await read(file)).map((s) => ({ name: s.sheet, rows: tidy(s.data) }));
    } catch {
      throw new Error("That Excel file could not be opened. Save it again as .xlsx and retry.");
    }
  }
  const text = (await file.text()).replace(/^\uFEFF/, "");
  return [{ name: "CSV", rows: tidy(Papa.parse<string[]>(text, { skipEmptyLines: "greedy" }).data) }];
}
