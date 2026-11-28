import { describe, expect, it } from "vitest";
import { extractMrzLines, parseMrz, readMrzFromText } from "./mrz";

const ICAO_PASSPORT = [
  "P<UTOERIKSSON<<ANNA<MARIA<<<<<<<<<<<<<<<<<<<",
  "L898902C36UTO7408122F1204159ZE184226B<<<<<10",
];

describe("extractMrzLines", () => {
  it("finds the two passport lines inside noisy OCR text", () => {
    const ocr = `PASSPORT  PASSEPORT\nSurname ERIKSSON\n${ICAO_PASSPORT[0].replace(/</g, "< ")}\n${ICAO_PASSPORT[1]}\n`;
    expect(extractMrzLines(ocr)).toEqual(ICAO_PASSPORT);
  });

  it("finds the three lines of an ID card", () => {
    const lines = [
      "I<UTOD231458907<<<<<<<<<<<<<<<",
      "7408122F1204159UTO<<<<<<<<<<<6",
      "ERIKSSON<<ANNA<MARIA<<<<<<<<<<",
    ];
    expect(extractMrzLines(lines.join("\n"))).toEqual(lines);
  });

  it("turns filler characters misread as L or K back into fillers", () => {
    const noisy = `P<FRADUBOIS<<CLAIRE<MARIE<LLLLLLLLLKLLLLLLLLLL\n21AB345674FRA8803142F3112310<<<<<<<<<<<<<<04`;
    const result = readMrzFromText(noisy);
    expect(result?.firstNames).toBe("Claire Marie");
    expect(result?.lastName).toBe("DUBOIS");
  });

  it("returns null when there is no machine-readable zone", () => {
    expect(extractMrzLines("Royaume du Maroc\nCarte nationale")).toBeNull();
  });
});

describe("parseMrz", () => {
  it("reads the identity fields of a passport", () => {
    const result = parseMrz(ICAO_PASSPORT);
    expect(result).toMatchObject({
      lastName: "ERIKSSON",
      firstNames: "Anna Maria",
      sex: "F",
      dateOfBirth: "1974-08-12",
      documentType: "passport",
      documentNumber: "L898902C3",
    });
  });

  it("maps a French passport nationality to its ISO code", () => {
    const lines = [
      "P<FRADUBOIS<<CLAIRE<MARIE<<<<<<<<<<<<<<<<<<<",
      "21AB345674FRA8803142F3112310<<<<<<<<<<<<<<04",
    ];
    const result = parseMrz(lines);
    expect(result.nationality).toBe("FRA");
    expect(result.lastName).toBe("DUBOIS");
    expect(result.firstNames).toBe("Claire Marie");
    expect(result.dateOfBirth).toBe("1988-03-14");
  });
});

describe("readMrzFromText", () => {
  it("returns null instead of throwing on garbage", () => {
    expect(readMrzFromText("<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<\n<<<<")).toBeNull();
  });
});
