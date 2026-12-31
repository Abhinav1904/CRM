/** Download rows as an .xlsx file. exceljs is loaded on demand so it never weighs down normal pages. */
export async function exportXlsx(filename: string, headers: string[], rows: (string | number | null)[][]) {
  const ExcelJS = (await import("exceljs")).default;
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Sheet1");
  ws.addRow(headers).font = { bold: true };
  rows.forEach((r) => ws.addRow(r));
  ws.columns.forEach((c) => { c.width = 22; });
  const buf = await wb.xlsx.writeBuffer();
  const url = URL.createObjectURL(new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename.endsWith(".xlsx") ? filename : `${filename}.xlsx`;
  a.click();
  URL.revokeObjectURL(url);
}

/** Read the first sheet of an .xlsx file as objects keyed by lower-cased header text. */
export async function readXlsx(file: File): Promise<Record<string, string>[]> {
  const ExcelJS = (await import("exceljs")).default;
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(await file.arrayBuffer());
  const ws = wb.worksheets[0];
  if (!ws) return [];
  const cell = (v: unknown) => {
    if (v == null) return "";
    if (typeof v === "object") {
      const o = v as { text?: string; result?: unknown; richText?: { text: string }[] };
      if (o.richText) return o.richText.map((t) => t.text).join("").trim();
      if (o.text) return String(o.text).trim();
      if (o.result != null) return String(o.result).trim();
      return "";
    }
    return String(v).trim();
  };
  const head = (ws.getRow(1).values as unknown[]).slice(1).map((v) => cell(v).toLowerCase());
  const out: Record<string, string>[] = [];
  ws.eachRow((row, n) => {
    if (n === 1) return;
    const vals = (row.values as unknown[]).slice(1);
    const rec: Record<string, string> = {};
    head.forEach((h, i) => { if (h) rec[h] = cell(vals[i]); });
    if (Object.values(rec).some(Boolean)) out.push(rec);
  });
  return out;
}
