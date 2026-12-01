import Map from "@arcgis/core/Map.js";
import SceneView from "@arcgis/core/views/SceneView.js";
import { arcgisConfig } from "../config/arcgis.js";

export function createScene(container: HTMLDivElement): {
  map: Map;
  view: SceneView;
} {
  const map = new Map({
    basemap: arcgisConfig.hasApiKey ? "arcgis/topographic" : null,
    ground: arcgisConfig.hasApiKey ? "world-elevation" : null,
  });

  const view = new SceneView({
    container,
    map,
    camera: {
      position: {
        longitude: 106.8456,
        latitude: -6.2088,
        z: 45000,
      },
      tilt: 65,
    },
    qualityProfile: "medium",
  });

  return { map, view };
}
