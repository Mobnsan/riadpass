import { z } from "zod";
import { COUNTRY_CODES } from "./countries";

export const LANGUAGES = ["fr", "en", "es", "ar"] as const;
export type Language = (typeof LANGUAGES)[number];

export const DOCUMENT_TYPES = ["passport", "cnie", "residence_permit", "other"] as const;
export type DocumentType = (typeof DOCUMENT_TYPES)[number];

export const OCCUPATIONS = [
  "employee",
  "executive",
  "self_employed",
  "business_owner",
  "civil_servant",
  "student",
  "retired",
  "unemployed",
  "homemaker",
  "other",
] as const;

export const PURPOSES = ["holiday", "business", "family", "event", "health", "religious", "other"] as const;

export const ORGANISATIONS = ["direct", "package", "none", "other"] as const;

export const GUEST_STATUSES = ["to_review", "confirmed", "rejected", "declared"] as const;
export type GuestStatus = (typeof GUEST_STATUSES)[number];

export const SCANNABLE_FIELDS = [
  "lastName",
  "firstNames",
  "sex",
  "dateOfBirth",
  "nationality",
  "documentType",
  "documentNumber",
] as const;

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((v) => !Number.isNaN(Date.parse(`${v}T00:00:00Z`)));
const text = (max: number) => z.string().trim().min(1).max(max);
const country = z.string().refine((v) => COUNTRY_CODES.includes(v));

export const adultSchema = z.object({
  lastName: text(80),
  firstNames: text(120),
  sex: z.enum(["F", "M"]),
  dateOfBirth: isoDate,
  placeOfBirth: text(120),
  nationality: country,
  countryOfResidence: country,
  address: text(200),
  city: text(100),
  documentType: z.enum(DOCUMENT_TYPES),
  documentNumber: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9-]{4,20}$/),
  occupation: z.enum(OCCUPATIONS),
  scannedFields: z.array(z.enum(SCANNABLE_FIELDS)).max(SCANNABLE_FIELDS.length),
  signaturePng: z
    .string()
    .startsWith("data:image/png;base64,")
    .max(400_000),
});
export type AdultInput = z.infer<typeof adultSchema>;

export const submissionSchema = z
  .object({
    language: z.enum(LANGUAGES),
    arrivalDate: isoDate,
    departureDate: isoDate,
    childrenUnder18: z.number().int().min(0).max(20),
    purpose: z.enum(PURPOSES),
    organisation: z.enum(ORGANISATIONS),
    sworn: z.literal(true),
    adults: z.array(adultSchema).min(1).max(20),
  })
  .refine((v) => v.departureDate >= v.arrivalDate, { path: ["departureDate"], message: "departure_before_arrival" })
  .refine((v) => v.adults.every((a) => a.dateOfBirth <= v.arrivalDate), { path: ["adults"], message: "birth_after_arrival" });
export type SubmissionInput = z.infer<typeof submissionSchema>;

export function isAdultOn(dateOfBirth: string, onDate: string): boolean {
  const [by, bm, bd] = dateOfBirth.split("-").map(Number);
  const [y, m, d] = onDate.split("-").map(Number);
  const age = y - by - (m < bm || (m === bm && d < bd) ? 1 : 0);
  return age >= 18;
}
