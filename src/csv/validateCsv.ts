import type { CsvRow } from "./parseCsv.js";

export interface CoordinateValidation {
  validRows: CsvRow[];
  invalidRows: Array<{ rowNumber: number; reason: string }>;
}

export function validateCoordinateRows(
  rows: CsvRow[],
  longitudeField: string,
  latitudeField: string,
  heightField?: string,
): CoordinateValidation {
  const validRows: CsvRow[] = [];
  const invalidRows: Array<{ rowNumber: number; reason: string }> = [];

  rows.forEach((row, index) => {
    const longitude = Number(row[longitudeField]);
    const latitude = Number(row[latitudeField]);
    if (!row[longitudeField]?.trim() || !Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
      invalidRows.push({ rowNumber: index + 2, reason: "Longitude tidak valid." });
      return;
    }
    if (!row[latitudeField]?.trim() || !Number.isFinite(latitude) || latitude < -90 || latitude > 90) {
      invalidRows.push({ rowNumber: index + 2, reason: "Latitude tidak valid." });
      return;
    }
    if (heightField && (!row[heightField]?.trim() || !Number.isFinite(Number(row[heightField])))) {
      invalidRows.push({ rowNumber: index + 2, reason: "Tinggi/Z harus berupa angka." });
      return;
    }
    validRows.push(row);
  });

  return { validRows, invalidRows };
}

export function createUniqueFieldName(fields: string[], baseName: string): string {
  let candidate = baseName;
  let suffix = 1;
  while (fields.includes(candidate)) {
    candidate = `${baseName}_${suffix}`;
    suffix += 1;
  }
  return candidate;
}
