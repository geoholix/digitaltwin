import esriConfig from "@arcgis/core/config.js";

const apiKey = import.meta.env.VITE_ARCGIS_API_KEY?.trim();

if (apiKey) {
  esriConfig.apiKey = apiKey;
}

esriConfig.request.useIdentity = false;

export function setArcGISIdentityEnabled(enabled: boolean): void {
  esriConfig.request.useIdentity = enabled;
}

export const arcgisConfig = {
  appId: import.meta.env.VITE_ARCGIS_APP_ID?.trim() ?? "",
  hasApiKey: Boolean(apiKey),
  portalUrl: "https://www.arcgis.com",
  geocoderUrl:
    import.meta.env.VITE_ARCGIS_GEOCODER_URL?.trim() ||
    "https://geocode-api.arcgis.com/arcgis/rest/services/World/GeocodeServer",
} as const;
