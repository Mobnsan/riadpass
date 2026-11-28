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

const submission = {
  language: "en",
  arrivalDate: "2026-12-05",
  departureDate: "2026-12-08",
  childrenUnder18: 1,
  purpose: "holiday",
  organisation: "direct",
  sworn: true,
  adults: [adult],
};

describe("submissionSchema", () => {
  it("accepts a complete form and upper-cases the document number", () => {
    const parsed = submissionSchema.parse(submission);
    expect(parsed.adults[0].documentNumber).toBe("21AB34567");
  });

  it("rejects a departure before arrival", () => {
    expect(submissionSchema.safeParse({ ...submission, departureDate: "2026-12-01" }).success).toBe(false);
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
