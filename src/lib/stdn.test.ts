import { strFromU8, unzipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { buildStdnWorkbook, excelSerial, stdnFileName } from "./stdn";

const salma = {
  arrivalDate: "2026-12-05",
  departureDate: "2026-12-11",
  documentType: "cnie",
  documentNumber: "xl44556",
  lastName: "Dahbi",
  firstNames: "Salma",
  sex: "F",
  nationality: "MAR",
};

describe("stdn workbook", () => {
  it("names the file after the date and time, day first", () => {
    expect(stdnFileName(new Date("2026-12-04T03:17:00Z"))).toBe("041220260317.xlsx");
  });

  it("converts dates to Excel serial numbers", () => {
    expect(excelSerial("1900-03-01")).toBe(61);
    expect(excelSerial("2026-12-05")).toBe(46361);
  });

  it("writes the Nuitées sheet with the STDN columns and codes", () => {
    const files = unzipSync(buildStdnWorkbook([salma, { ...salma, documentType: "passport", sex: "M", lastName: "O'Brien & <Co>", nationality: "irl" }]));
    expect(strFromU8(files["xl/workbook.xml"])).toContain('name="Nuitées"');
    const sheet = strFromU8(files["xl/worksheets/sheet1.xml"]);
    const rows = sheet.match(/<row [^>]*>.*?<\/row>/g) ?? [];
    expect(rows).toHaveLength(3);
    for (const h of ["Date Arrivée", "Date Départ prévisionnelle", "Nature Document", "Type Document", "N Document", "Nom", "Prénom", "Sexe", "Nationalité"]) expect(rows[0]).toContain(`>${h}<`);
    expect(rows[1]).toContain('<c r="A2" s="1"><v>46361</v></c>');
    expect(rows[1]).toContain('<c r="C2"><v>1</v></c><c r="D2"><v>1</v></c>');
    expect(rows[1]).toContain(">XL44556<");
    expect(rows[1]).toContain('<c r="H2"><v>2</v></c>');
    expect(rows[1]).toContain('<c r="I2" t="inlineStr"><is><t xml:space="preserve">MAR</t>');
    expect(rows[2]).toContain('<c r="D3"><v>2</v></c>');
    expect(rows[2]).toContain("O&apos;Brien".replace("&apos;", "'") + " &amp; &lt;Co&gt;");
    expect(rows[2]).toContain(">IRL<");
    expect(sheet).not.toContain('r="J');
  });
});
