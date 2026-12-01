export type ArcGISServiceKind = "FeatureServer" | "MapServer" | "ImageServer";

export interface ParsedArcGISServiceUrl {
  kind: ArcGISServiceKind;
  serviceUrl: string;
  layerId?: number;
}

export function parseArcGISServiceUrl(rawUrl: string): ParsedArcGISServiceUrl {
  let url: URL;
  try {
    url = new URL(rawUrl.trim());
  } catch {
    throw new Error("Masukkan URL service ArcGIS yang valid.");
  }

  if (url.protocol !== "https:" && url.hostname !== "localhost") {
    throw new Error("Service harus menggunakan HTTPS (HTTP hanya diizinkan untuk localhost).");
  }
  if (url.username || url.password || url.search || url.hash) {
    throw new Error("Hapus username, password, query, atau token dari URL service.");
  }

  const match = url.pathname.match(/^(.*\/(FeatureServer|MapServer|ImageServer))(?:\/(\d+))?\/?$/i);
  if (!match) {
    throw new Error("URL harus menunjuk ke FeatureServer, MapServer, atau ImageServer.");
  }

  const kind = match[2] as ArcGISServiceKind;
  const servicePath = match[1];
  const serviceUrl = `${url.origin}${servicePath}`;
  const layerId = match[3] ? Number(match[3]) : undefined;

  return layerId === undefined ? { kind, serviceUrl } : { kind, serviceUrl, layerId };
}
