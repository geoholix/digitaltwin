import type ArcGISMap from "@arcgis/core/Map.js";
import type Layer from "@arcgis/core/layers/Layer.js";

export interface ManagedLayer {
  id: string;
  layer: Layer;
  blobUrl?: string;
}

export class LayerManager {
  private readonly layers = new globalThis.Map<string, ManagedLayer>();
  private readonly map: ArcGISMap;
  private readonly onChange: (layers: ManagedLayer[]) => void;

  constructor(
    map: ArcGISMap,
    onChange: (layers: ManagedLayer[]) => void,
  ) {
    this.map = map;
    this.onChange = onChange;
  }

  add(layer: Layer, blobUrl?: string): void {
    const id = crypto.randomUUID();
    const managedLayer: ManagedLayer = blobUrl
      ? { id, layer, blobUrl }
      : { id, layer };

    this.layers.set(id, managedLayer);
    this.map.add(layer);
    this.emit();
  }

  remove(id: string): void {
    const managedLayer = this.layers.get(id);
    if (!managedLayer) {
      return;
    }

    this.map.remove(managedLayer.layer);
    managedLayer.layer.destroy();
    if (managedLayer.blobUrl) {
      URL.revokeObjectURL(managedLayer.blobUrl);
    }
    this.layers.delete(id);
    this.emit();
  }

  setVisibility(id: string, visible: boolean): void {
    const managedLayer = this.layers.get(id);
    if (!managedLayer) {
      return;
    }
    managedLayer.layer.visible = visible;
    this.emit();
  }

  private emit(): void {
    this.onChange(Array.from(this.layers.values()));
  }
}
