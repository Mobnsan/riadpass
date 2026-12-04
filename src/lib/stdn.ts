import { zipSync, strToU8 } from "fflate";

export type StdnGuest = {
  arrivalDate: string;
  departureDate: string;
  documentType: string;
  documentNumber: string;
  lastName: string;
  firstNames: string;
  sex: string;
  nationality: string;
};

export const STDN_HEADERS = [
  "Date Arrivée",
  "Date Départ prévisionnelle",
  "Nature Document",
  "Type Document",
  "N Document",
  "Nom",
  "Prénom",
  "Sexe",
  "Nationalité",
] as const;

export const STDN_NATURE: Record<string, number> = { cnie: 1, passport: 1, residence_permit: 1, other: 1 };
export const STDN_TYPE: Record<string, number> = { cnie: 1, passport: 2, residence_permit: 3, other: 4 };
export const STDN_SEX: Record<string, number> = { M: 1, F: 2 };

const EPOCH = Date.UTC(1899, 11, 30);

export function excelSerial(iso: string): number {
  const [y, m, d] = iso.split("-").map(Number);
  return Math.round((Date.UTC(y, m - 1, d) - EPOCH) / 86400000);
}

export function stdnFileName(at: Date, timeZone = "Africa/Casablanca"): string {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", { timeZone, day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
      .formatToParts(at)
      .map((p) => [p.type, p.value]),
  );
  return `${parts.day}${parts.month}${parts.year}${parts.hour}${parts.minute}.xlsx`;
}

function esc(value: string): string {
  return value
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function column(index: number): string {
  let n = index + 1;
  let out = "";
  while (n > 0) {
    const r = (n - 1) % 26;
    out = String.fromCharCode(65 + r) + out;
    n = Math.floor((n - 1) / 26);
  }
  return out;
}

type Cell = { kind: "text"; value: string } | { kind: "number"; value: number } | { kind: "date"; value: number };

function cellXml(cell: Cell, ref: string): string {
  if (cell.kind === "text") return `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${esc(cell.value)}</t></is></c>`;
  if (cell.kind === "date") return `<c r="${ref}" s="1"><v>${cell.value}</v></c>`;
  return `<c r="${ref}"><v>${cell.value}</v></c>`;
}

export function stdnRow(g: StdnGuest): Cell[] {
  return [
    { kind: "date", value: excelSerial(g.arrivalDate) },
    { kind: "date", value: excelSerial(g.departureDate) },
    { kind: "number", value: STDN_NATURE[g.documentType] ?? 1 },
    { kind: "number", value: STDN_TYPE[g.documentType] ?? STDN_TYPE.other },
    { kind: "text", value: g.documentNumber.trim().toUpperCase() },
    { kind: "text", value: g.lastName.trim() },
    { kind: "text", value: g.firstNames.trim() },
    { kind: "number", value: STDN_SEX[g.sex] ?? 1 },
    { kind: "text", value: g.nationality.trim().toUpperCase() },
  ];
}

export function buildStdnWorkbook(guests: StdnGuest[]): Uint8Array {
  const header: Cell[] = STDN_HEADERS.map((h) => ({ kind: "text", value: h }));
  const rows = [header, ...guests.map(stdnRow)]
    .map((cells, r) => `<row r="${r + 1}">${cells.map((c, i) => cellXml(c, `${column(i)}${r + 1}`)).join("")}</row>`)
    .join("");
  const widths = [14, 24, 16, 15, 16, 22, 22, 7, 12].map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join("");
  const sheet = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><cols>${widths}</cols><sheetData>${rows}</sheetData></worksheet>`;
  const files: Record<string, string> = {
    "[Content_Types].xml": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/><Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/></Types>`,
    "_rels/.rels": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/></Relationships>`,
    "docProps/core.xml": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:creator>RiadPass</dc:creator></cp:coreProperties>`,
    "docProps/app.xml": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>Microsoft Excel</Application></Properties>`,
    "xl/workbook.xml": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Nuitées" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    "xl/_rels/workbook.xml.rels": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`,
    "xl/styles.xml": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="dd/mm/yyyy"/></numFmts><fonts count="1"><font><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs></styleSheet>`,
    "xl/worksheets/sheet1.xml": sheet,
  };
  return zipSync(Object.fromEntries(Object.entries(files).map(([name, xml]) => [name, strToU8(xml)])), { level: 6 });
}
