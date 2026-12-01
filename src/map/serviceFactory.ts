import FeatureLayer from "@arcgis/core/layers/FeatureLayer.js";
import ImageryLayer from "@arcgis/core/layers/ImageryLayer.js";
import ImageryTileLayer from "@arcgis/core/layers/ImageryTileLayer.js";
import MapImageLayer from "@arcgis/core/layers/MapImageLayer.js";
import TileLayer from "@arcgis/core/layers/TileLayer.js";
import esriRequest from "@arcgis/core/request.js";
import type Layer from "@arcgis/core/layers/Layer.js";
import { parseArcGISServiceUrl } from "./serviceTypes.js";

interface ServiceMetadata {
  name?: string;
  layers?: Array<{ id: number; name: string }>;
  tileInfo?: unknown;
}

export async function createArcGISServiceLayer(
  rawUrl: string,
  requestedLayerId?: string,
): Promise<Layer> {
  const parsed = parseArcGISServiceUrl(rawUrl);
  const metadata = await fetchServiceMetadata(parsed.serviceUrl);
  const serviceTitle = metadata.name || getServiceName(parsed.serviceUrl);
  const explicitLayerId = requestedLayerId?.trim()
    ? parseLayerId(requestedLayerId)
    : parsed.layerId;

  let layer: Layer;
  if (parsed.kind === "FeatureServer") {
    const layers = metadata.layers ?? [];
    const layerId =
      explicitLayerId ?? (layers.length === 1 ? layers[0]?.id : undefined);

    if (layerId === undefined) {
      throw new Error(
        `Service memiliki ${layers.length} layer. Masukkan ID layer yang ingin ditambahkan.`,
      );
    }

    const layerMetadata = layers.find((item) => item.id === layerId);
    if (layers.length > 0 && !layerMetadata) {
      throw new Error(`Layer ID ${layerId} tidak ditemukan pada FeatureServer.`);
    }

    layer = new FeatureLayer({
      url: `${parsed.serviceUrl}/${layerId}`,
      title: layerMetadata?.name || metadata.name || `Feature layer ${layerId}`,
      outFields: ["*"],
    });
  } else if (parsed.kind === "MapServer") {
    if (metadata.tileInfo) {
      if (explicitLayerId !== undefined) {
        throw new Error("MapServer cached harus ditambahkan dari URL service tanpa ID sublayer.");
      }
      layer = new TileLayer({ url: parsed.serviceUrl, title: serviceTitle });
    } else {
      const mapImageLayer = new MapImageLayer({
        url: parsed.serviceUrl,
        title: serviceTitle,
      });
      if (explicitLayerId !== undefined) {
        await mapImageLayer.load();
        const sublayers = mapImageLayer.sublayers;
        const selectedSubLayer = sublayers?.find(
          (sublayer) => sublayer.id === explicitLayerId,
        );
        if (!selectedSubLayer) {
          mapImageLayer.destroy();
          throw new Error(`Sublayer ID ${explicitLayerId} tidak ditemukan pada MapServer.`);
        }
        sublayers?.forEach((sublayer) => {
          sublayer.visible = sublayer.id === explicitLayerId;
        });
      }
      layer = mapImageLayer;
    }
  } else if (metadata.tileInfo) {
    layer = new ImageryTileLayer({ url: parsed.serviceUrl, title: serviceTitle });
  } else {
    layer = new ImageryLayer({ url: parsed.serviceUrl, title: serviceTitle });
  }

  try {
    await layer.load();
  } catch (error) {
    layer.destroy();
    throw new Error(`Service gagal dimuat: ${getErrorMessage(error)}`);
  }

  return layer;
}

function getServiceName(serviceUrl: string): string {
  const pathSegments = new URL(serviceUrl).pathname.split("/").filter(Boolean);
  return decodeURIComponent(pathSegments.at(-2) ?? "ArcGIS service");
}

async function fetchServiceMetadata(serviceUrl: string): Promise<ServiceMetadata> {
  const response = await esriRequest(serviceUrl, {
    query: { f: "json" },
    responseType: "json",
  });
  const data: unknown = response.data;
  if (!isRecord(data) || data.error) {
    const errorMessage =
      isRecord(data) && isRecord(data.error) && typeof data.error.message === "string"
        ? data.error.message
        : "Metadata service tidak valid.";
    throw new Error(errorMessage);
  }

  return data as ServiceMetadata;
}

function parseLayerId(rawLayerId: string): number {
  if (!/^\d+$/.test(rawLayerId)) {
    throw new Error("ID layer harus berupa bilangan bulat positif atau nol.");
  }
  return Number(rawLayerId);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Terjadi kesalahan yang tidak diketahui.";
}
