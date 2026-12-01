import { addressToLocations } from "@arcgis/core/rest/locator.js";
import { arcgisConfig } from "../config/arcgis.js";
import type { CsvRow } from "./parseCsv.js";
import { createUniqueFieldName } from "./validateCsv.js";

export interface GeocodeResult {
  rows: CsvRow[];
  longitudeField: string;
  latitudeField: string;
  failed: Array<{ rowNumber: number; address: string; reason: string }>;
}

export const MAX_GEOCODE_ROWS = 500;

export async function geocodeAddressRows(
  rows: CsvRow[],
  fields: string[],
  addressField: string,
  cityField: string | undefined,
  signal: AbortSignal,
  onProgress: (completed: number, total: number) => void,
): Promise<GeocodeResult> {
  if (rows.length > MAX_GEOCODE_ROWS) {
    throw new Error(
      `Batas geocoding browser adalah ${MAX_GEOCODE_ROWS} baris. Pecah file atau gunakan alur BatchGeocode yang dikelola server.`,
    );
  }

  const longitudeField = createUniqueFieldName(fields, "__webgis_longitude");
  const latitudeField = createUniqueFieldName(fields, "__webgis_latitude");
  const outputRows: CsvRow[] = [];
  const failed: GeocodeResult["failed"] = [];

  for (const [index, row] of rows.entries()) {
    if (signal.aborted) {
      throw new DOMException("Proses geocoding dibatalkan.", "AbortError");
    }

    const address = [row[addressField]?.trim(), cityField ? row[cityField]?.trim() : ""]
      .filter(Boolean)
      .join(", ");

    if (!address) {
      failed.push({ rowNumber: index + 2, address, reason: "Alamat kosong." });
      onProgress(index + 1, rows.length);
      continue;
    }

    const candidates = await addressToLocations(
      arcgisConfig.geocoderUrl,
      {
        address: { SingleLine: address },
        maxLocations: 1,
        outFields: ["Addr_type"],
      },
      { signal },
    );

    const candidate = candidates[0];
    const location = candidate?.location;
    if (!location || !Number.isFinite(location.x) || !Number.isFinite(location.y)) {
      failed.push({ rowNumber: index + 2, address, reason: "Alamat tidak ditemukan." });
    } else {
      outputRows.push({
        ...row,
        [longitudeField]: String(location.x),
        [latitudeField]: String(location.y),
      });
    }
    onProgress(index + 1, rows.length);
  }

  return { rows: outputRows, longitudeField, latitudeField, failed };
}
