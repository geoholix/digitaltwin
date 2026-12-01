import Papa from "papaparse";

export type CsvRow = Record<string, string>;

export interface CsvDataset {
  fields: string[];
  rows: CsvRow[];
}

export function parseCsvText(text: string): CsvDataset {
  if (!text.trim()) {
    throw new Error("File CSV kosong.");
  }

  const result = Papa.parse<string[]>(text, {
    skipEmptyLines: "greedy",
  });

  if (result.errors.length > 0) {
    const firstError = result.errors[0];
    throw new Error(
      `CSV tidak dapat dibaca pada baris ${(firstError.row ?? 0) + 1}: ${firstError.message}`,
    );
  }
  const headerRow = result.data[0];
  if (!headerRow?.length) {
    throw new Error("CSV harus memiliki baris header dengan nama kolom.");
  }
  const fields = headerRow.map((field, index) =>
    (index === 0 ? field.replace(/^\uFEFF/, "") : field).trim(),
  );
  if (fields.some((field) => !field)) {
    throw new Error("Nama kolom CSV tidak boleh kosong.");
  }
  if (new Set(fields).size !== fields.length) {
    throw new Error("Nama kolom CSV harus unik.");
  }

  return {
    fields,
    rows: result.data.slice(1).map((values, index) => {
      if (values.length !== fields.length) {
        throw new Error(`Jumlah kolom pada baris ${index + 2} tidak sesuai dengan header.`);
      }
      return Object.fromEntries(fields.map((field, fieldIndex) => [field, values[fieldIndex] ?? ""]));
    }),
  };
}

export function serializeCsv(rows: CsvRow[]): string {
  return Papa.unparse(rows);
}
