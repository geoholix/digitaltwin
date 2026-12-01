import { describe, expect, it } from "vitest";
import { geocodeAddressRows, MAX_GEOCODE_ROWS } from "./geocodeAddresses.js";

describe("geocodeAddressRows", () => {
  it("rejects oversized browser geocoding jobs before making requests", async () => {
    const rows = Array.from({ length: MAX_GEOCODE_ROWS + 1 }, () => ({ address: "Jakarta" }));

    await expect(
      geocodeAddressRows(
        rows,
        ["address"],
        "address",
        undefined,
        new AbortController().signal,
        () => undefined,
      ),
    ).rejects.toThrow(`Batas geocoding browser adalah ${MAX_GEOCODE_ROWS} baris.`);
  });
});
