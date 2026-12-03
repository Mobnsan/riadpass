import { describe, expect, it } from "vitest";
import { isAdultOn, submissionSchema } from "./domain";

const adult = {
  lastName: "Dubois",
  firstNames: "Claire Marie",
  sex: "F",
  dateOfBirth: "1988-03-14",
  placeOfBirth: "Lyon, France",
  nationality: "FRA",
  countryOfResidence: "FRA",
  address: "12 rue des Tanneurs",
  city: "Lyon",
  documentType: "passport",
  documentNumber: "21ab34567",
  occupation: "employee",
  scannedFields: ["lastName"],
  signaturePng: "data:image/png;base64,iVBORw0KGgo=",
};

const inDays = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);

const submission = {
  language: "en",
  arrivalDate: inDays(2),
  departureDate: inDays(5),
  childrenUnder18: 1,
  purpose: "holiday",
  organisation: "direct",
  sworn: true,
  adults: [adult],
};

describe("submissionSchema", () => {
  const withAdult = (patch: Partial<typeof adult>) => ({ ...submission, adults: [{ ...adult, ...patch }] });
  const ok = (value: unknown) => submissionSchema.safeParse(value).success;

  it("rejects dates that don't exist instead of moving them", () => {
    expect(ok({ ...submission, arrivalDate: "2027-02-31", departureDate: "2027-03-05" })).toBe(false);
    expect(ok(withAdult({ dateOfBirth: "1990-02-30" }))).toBe(false);
    expect(ok(withAdult({ dateOfBirth: "1992-02-29" }))).toBe(true);
  });

  it("rejects a child signing as the adult", () => {
    expect(ok(withAdult({ dateOfBirth: inDays(-3650) }))).toBe(false);
  });

  it("rejects impossible birth years and arrivals far from today", () => {
    expect(ok(withAdult({ dateOfBirth: "0001-01-01" }))).toBe(false);
    expect(ok({ ...submission, arrivalDate: "1999-01-01", departureDate: "1999-01-02" })).toBe(false);
    expect(ok({ ...submission, arrivalDate: "2999-01-01", departureDate: "2999-01-02" })).toBe(false);
    expect(ok({ ...submission, arrivalDate: inDays(-2), departureDate: inDays(1) })).toBe(true);
  });

  it("rejects stays longer than a year", () => {
    expect(ok({ ...submission, departureDate: inDays(2 + 366) })).toBe(false);
  });

  it("rejects names with no letters", () => {
    expect(ok(withAdult({ lastName: "\u200b\u200b" }))).toBe(false);
    expect(ok(withAdult({ lastName: "123" }))).toBe(false);
    expect(ok(withAdult({ lastName: "بنعلي" }))).toBe(true);
    expect(ok(withAdult({ lastName: "O'Brien-Núñez" }))).toBe(true);
  });

  it("accepts a complete form and upper-cases the document number", () => {
    const parsed = submissionSchema.parse(submission);
    expect(parsed.adults[0].documentNumber).toBe("21AB34567");
  });

  it("rejects a departure before arrival", () => {
    expect(submissionSchema.safeParse({ ...submission, departureDate: inDays(1) }).success).toBe(false);
  });

  it("requires the sworn statement", () => {
    expect(submissionSchema.safeParse({ ...submission, sworn: false }).success).toBe(false);
  });

  it("rejects an unknown nationality code", () => {
    const bad = { ...submission, adults: [{ ...adult, nationality: "XXX" }] };
    expect(submissionSchema.safeParse(bad).success).toBe(false);
  });

  it("rejects a signature that is not a PNG data URL", () => {
    const bad = { ...submission, adults: [{ ...adult, signaturePng: "https://example.com/x.png" }] };
    expect(submissionSchema.safeParse(bad).success).toBe(false);
  });

  it("requires at least one adult", () => {
    expect(submissionSchema.safeParse({ ...submission, adults: [] }).success).toBe(false);
  });
});

describe("isAdultOn", () => {
  it("counts the 18th birthday as adult", () => {
    expect(isAdultOn("2008-12-05", "2026-12-05")).toBe(true);
    expect(isAdultOn("2008-12-06", "2026-12-05")).toBe(false);
  });
});
