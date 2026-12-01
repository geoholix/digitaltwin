import { describe, expect, it } from "vitest";
import { parseArcGISServiceUrl } from "./serviceTypes.js";

describe("parseArcGISServiceUrl", () => {
  it("normalizes a FeatureServer layer URL", () => {
    expect(
      parseArcGISServiceUrl("https://example.com/arcgis/rest/services/roads/FeatureServer/2"),
    ).toEqual({
      kind: "FeatureServer",
      serviceUrl: "https://example.com/arcgis/rest/services/roads/FeatureServer",
      layerId: 2,
    });
  });

  it("rejects URLs containing tokens or unsupported service types", () => {
    expect(() =>
      parseArcGISServiceUrl("https://example.com/arcgis/rest/services/roads/FeatureServer?token=secret"),
    ).toThrow("Hapus username, password, query, atau token dari URL service.");
    expect(() =>
      parseArcGISServiceUrl("https://example.com/arcgis/rest/services/roads/MapServer/0"),
    ).not.toThrow();
    expect(() =>
      parseArcGISServiceUrl("https://example.com/arcgis/rest/services/roads/GeoJSONServer"),
    ).toThrow("URL harus menunjuk ke FeatureServer, MapServer, atau ImageServer.");
  });

  it("requires HTTPS except for localhost", () => {
    expect(() =>
      parseArcGISServiceUrl("http://services.example.com/arcgis/rest/services/roads/MapServer"),
    ).toThrow("Service harus menggunakan HTTPS (HTTP hanya diizinkan untuk localhost).");
    expect(
      parseArcGISServiceUrl("http://localhost:3000/arcgis/rest/services/roads/MapServer"),
    ).toEqual({
      kind: "MapServer",
      serviceUrl: "http://localhost:3000/arcgis/rest/services/roads/MapServer",
    });
  });
});
