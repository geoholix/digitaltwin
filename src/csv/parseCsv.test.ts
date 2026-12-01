import { describe, expect, it } from "vitest";
import { parseCsvText } from "./parseCsv.js";
import { validateCoordinateRows } from "./validateCsv.js";

describe("parseCsvText", () => {
  it("trims headers and parses quoted values", () => {
    const data = parseCsvText(' longitude , latitude ,name\n106.8,-6.2,"Jakarta, Indonesia"\n');

    expect(data.fields).toEqual(["longitude", "latitude", "name"]);
    expect(data.rows[0]?.name).toBe("Jakarta, Indonesia");
  });

  it("rejects empty CSV and duplicate headers", () => {
    expect(() => parseCsvText(" \n")).toThrow("File CSV kosong.");
    expect(() => parseCsvText("x,x\n1,2")).toThrow("Nama kolom CSV harus unik.");
  });
});

describe("validateCoordinateRows", () => {
  it("keeps coordinates in range and reports invalid rows", () => {
    const result = validateCoordinateRows(
      [
        { longitude: "106.8", latitude: "-6.2", z: "25" },
        { longitude: "181", latitude: "0", z: "10" },
        { longitude: "0", latitude: "2", z: "bad" },
      ],
      "longitude",
      "latitude",
      "z",
    );

    expect(result.validRows).toHaveLength(1);
    expect(result.invalidRows).toEqual([
      { rowNumber: 3, reason: "Longitude tidak valid." },
      { rowNumber: 4, reason: "Tinggi/Z harus berupa angka." },
    ]);
  });
});
