import { parse } from "mrz";
import { normalizeCountryCode } from "./countries";
import type { DocumentType } from "./domain";

export type MrzResult = {
  lastName?: string;
  firstNames?: string;
  sex?: "F" | "M";
  dateOfBirth?: string;
  nationality?: string;
  documentType?: DocumentType;
  documentNumber?: string;
  valid: boolean;
};

const LINE_LENGTHS = [44, 36, 30];

function cleanFillerNoise(line: string, namesStart: number): string {
  const tidy = line.replace(/<[<LKC]{3,}$/, (tail) => "<".repeat(tail.length));
  const names = tidy.slice(namesStart);
  const split = names.indexOf("<<");
  const end = split < 0 ? -1 : names.indexOf("<<", split + 2);
  if (end < 0) return tidy;
  return (tidy.slice(0, namesStart) + names.slice(0, end)).padEnd(line.length, "<");
}

export function extractMrzLines(rawText: string): string[] | null {
  const candidates = rawText
    .toUpperCase()
    .split(/\r?\n/)
    .map((line) => line.replace(/\s+/g, "").replace(/[«‹]/g, "<").replace(/[^A-Z0-9<]/g, ""))
    .filter((line) => line.length >= 28 && /</.test(line));

  for (const length of LINE_LENGTHS) {
    const count = length === 30 ? 3 : 2;
    const fitting = candidates.filter((line) => Math.abs(line.length - length) <= 2);
    if (fitting.length >= count) {
      const lines = fitting.slice(-count).map((line) => line.slice(0, length).padEnd(length, "<"));
      const nameLine = length === 30 ? 2 : 0;
      lines[nameLine] = cleanFillerNoise(lines[nameLine], length === 30 ? 0 : 5);
      return lines;
    }
  }
  return null;
}

function mrzDateToIso(value: string | null | undefined, kind: "birth"): string | undefined {
  if (!value || !/^\d{6}$/.test(value)) return undefined;
  const yy = Number(value.slice(0, 2));
  const mm = value.slice(2, 4);
  const dd = value.slice(4, 6);
  const currentYY = new Date().getUTCFullYear() % 100;
  const century = kind === "birth" && yy > currentYY ? 1900 : 2000;
  const iso = `${century + yy}-${mm}-${dd}`;
  return Number.isNaN(Date.parse(`${iso}T00:00:00Z`)) ? undefined : iso;
}

function cleanName(value: string | null | undefined): string | undefined {
  if (!value) return undefined;
  const cleaned = value.replace(/</g, " ").replace(/\s+/g, " ").trim();
  return cleaned || undefined;
}

function titleCase(value: string | undefined): string | undefined {
  if (!value) return undefined;
  return value.toLowerCase().replace(/(^|[\s'-])(\p{L})/gu, (_, sep: string, ch: string) => sep + ch.toUpperCase());
}

function documentTypeFromCode(code: string | null | undefined, issuer: string | undefined): DocumentType {
  const c = (code ?? "").toUpperCase();
  if (c.startsWith("P")) return "passport";
  if (c.startsWith("I") && issuer === "MAR") return "cnie";
  if (c.startsWith("I") || c.startsWith("A") || c.startsWith("C")) return "residence_permit";
  return "other";
}

export function parseMrz(lines: string[]): MrzResult {
  const result = parse(lines, { autocorrect: true });
  const f = result.fields;
  const issuer = normalizeCountryCode(f.issuingState ?? "") ?? undefined;
  const nationality = normalizeCountryCode(f.nationality ?? "") ?? undefined;
  const sex = f.sex === "female" ? "F" : f.sex === "male" ? "M" : undefined;
  return {
    lastName: cleanName(f.lastName)?.toUpperCase(),
    firstNames: titleCase(cleanName(f.firstName)),
    sex,
    dateOfBirth: mrzDateToIso(f.birthDate, "birth"),
    nationality,
    documentType: documentTypeFromCode(f.documentCode, issuer),
    documentNumber: f.documentNumber?.replace(/</g, "") || undefined,
    valid: result.valid,
  };
}

export function readMrzFromText(rawText: string): MrzResult | null {
  const lines = extractMrzLines(rawText);
  if (!lines) return null;
  try {
    return parseMrz(lines);
  } catch {
    return null;
  }
}
