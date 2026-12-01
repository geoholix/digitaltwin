import CSVLayer from "@arcgis/core/layers/CSVLayer.js";
import Basemap from "@arcgis/core/Basemap.js";
import SimpleMarkerSymbol from "@arcgis/core/symbols/SimpleMarkerSymbol.js";
import SimpleRenderer from "@arcgis/core/renderers/SimpleRenderer.js";
import {
  initializeArcGISAuth,
  signInToArcGIS,
  signOutFromArcGIS,
  type AuthState,
} from "./auth/arcgisAuth.js";
import { arcgisConfig } from "./config/arcgis.js";
import { parseCsvText, serializeCsv, type CsvDataset } from "./csv/parseCsv.js";
import { geocodeAddressRows } from "./csv/geocodeAddresses.js";
import { validateCoordinateRows } from "./csv/validateCsv.js";
import { createScene } from "./map/createScene.js";
import { LayerManager, type ManagedLayer } from "./map/layerManager.js";
import { createArcGISServiceLayer } from "./map/serviceFactory.js";
import { showNotification } from "./ui/notifications.js";

const app = document.querySelector<HTMLDivElement>("#app");
if (!app) {
  throw new Error("Elemen aplikasi #app tidak ditemukan.");
}

app.innerHTML = `
  <div class="app-shell">
    <aside class="control-panel" aria-label="Panel kontrol WebGIS">
      <header class="brand">
        <span class="brand-mark" aria-hidden="true">3D</span>
        <div>
          <p class="eyebrow">ArcGIS Maps SDK</p>
          <h1>WebGIS Explorer</h1>
        </div>
      </header>

      <section class="panel-section auth-section" aria-labelledby="auth-heading">
        <div class="section-heading">
          <span class="section-number">01</span>
          <h2 id="auth-heading">Akun ArcGIS</h2>
        </div>
        <p id="auth-status" class="help-text" role="status" aria-live="polite">Memeriksa sesi...</p>
        <div class="button-row">
          <button id="login-button" class="button button-primary" type="button">Login</button>
          <button id="logout-button" class="button button-secondary" type="button" hidden>Logout</button>
        </div>
      </section>

      <section class="panel-section" aria-labelledby="service-heading">
        <div class="section-heading">
          <span class="section-number">02</span>
          <h2 id="service-heading">Tambah service</h2>
        </div>
        <form id="service-form" class="stack">
          <label for="service-url">URL ArcGIS REST service</label>
          <input id="service-url" name="serviceUrl" type="url" required
            placeholder="https://.../FeatureServer/0" autocomplete="url" />
          <label for="service-layer-id">ID layer / sublayer <span class="optional">(opsional)</span></label>
          <input id="service-layer-id" name="layerId" type="number" min="0" step="1"
            placeholder="Contoh: 0" inputmode="numeric" />
          <p class="field-help">FeatureServer dengan beberapa layer memerlukan ID layer. MapServer dapat memakai ID sublayer.</p>
          <button id="service-submit" class="button button-primary" type="submit">Tambahkan ke peta</button>
          <p id="service-status" class="form-status" role="status" aria-live="polite"></p>
        </form>
      </section>

      <section class="panel-section" aria-labelledby="csv-heading">
        <div class="section-heading">
          <span class="section-number">03</span>
          <h2 id="csv-heading">Impor CSV</h2>
        </div>
        <div class="stack">
          <label for="csv-file">Pilih file CSV</label>
          <input id="csv-file" type="file" accept=".csv,text/csv" />
          <p id="csv-file-status" class="field-help" role="status" aria-live="polite">File diproses di browser dan tidak diunggah sebagai file.</p>
          <div id="csv-workflow" class="csv-workflow" hidden>
            <label for="csv-mode">Jenis lokasi</label>
            <select id="csv-mode">
              <option value="coordinates">Koordinat longitude/latitude</option>
              <option value="address">Alamat (geocoding ArcGIS)</option>
            </select>
            <div id="csv-mapping" class="mapping-fields"></div>
            <label id="pii-confirmation" class="checkbox-label" hidden>
              <input id="pii-confirm" type="checkbox" />
              <span>Saya memastikan data yang dikirim untuk geocoding tidak berisi PII (mis. nama, email, atau nomor telepon).</span>
            </label>
            <div class="button-row">
              <button id="csv-submit" class="button button-primary" type="button">Tampilkan CSV</button>
              <button id="cancel-geocode" class="button button-secondary" type="button" hidden>Batalkan</button>
            </div>
            <p id="csv-status" class="form-status" role="status" aria-live="polite"></p>
            <div id="csv-preview" class="csv-preview"></div>
          </div>
        </div>
      </section>

      <section class="panel-section layers-section" aria-labelledby="layers-heading">
        <div class="section-heading">
          <span class="section-number">04</span>
          <h2 id="layers-heading">Layer di peta</h2>
          <span id="layer-count" class="layer-count">0</span>
        </div>
        <ul id="layer-list" class="layer-list" aria-live="polite">
          <li class="empty-state">Belum ada layer tambahan.</li>
        </ul>
      </section>

      <footer class="panel-footer">
        <span class="connection-dot" aria-hidden="true"></span>
        Data ArcGIS dimuat langsung dari layanan sumber
      </footer>
    </aside>

    <main class="map-region" aria-label="Peta 3D">
      <div id="scene-view" class="scene-view"></div>
      <div class="map-toolbar">
        <label for="basemap-select">Basemap</label>
        <select id="basemap-select" aria-label="Pilih basemap">
          <option value="arcgis/topographic">Topografi</option>
          <option value="arcgis/streets">Jalan</option>
          <option value="arcgis/imagery">Citra satelit</option>
          <option value="arcgis/outdoor">Outdoor</option>
        </select>
      </div>
      <p id="map-status" class="map-status" role="status" aria-live="polite">Memuat scene 3D...</p>
    </main>
  </div>
  <div id="notification" class="notification" role="status" aria-live="polite" hidden></div>
`;

const viewContainer = requiredElement<HTMLDivElement>("#scene-view");
const { map, view } = createScene(viewContainer);
const layerList = requiredElement<HTMLUListElement>("#layer-list");
const layerCount = requiredElement<HTMLSpanElement>("#layer-count");
const layerManager = new LayerManager(map, renderLayers);
const mappingContainer = requiredElement<HTMLDivElement>("#csv-mapping");
const csvWorkflow = requiredElement<HTMLDivElement>("#csv-workflow");
const csvFileStatus = requiredElement<HTMLParagraphElement>("#csv-file-status");
const csvPreview = requiredElement<HTMLDivElement>("#csv-preview");
const csvStatus = requiredElement<HTMLParagraphElement>("#csv-status");
const csvSubmit = requiredElement<HTMLButtonElement>("#csv-submit");
const piiConfirmation = requiredElement<HTMLLabelElement>("#pii-confirmation");
const piiConfirm = requiredElement<HTMLInputElement>("#pii-confirm");
const cancelGeocodeButton = requiredElement<HTMLButtonElement>("#cancel-geocode");

let csvDataset: CsvDataset | undefined;
let csvFileName = "";
let geocodeController: AbortController | undefined;
let authState: AuthState = {
  status: "signed-out",
  message: "Belum login ke ArcGIS Online.",
};

void initializeApp();

async function initializeApp(): Promise<void> {
  authState = await initializeArcGISAuth();
  renderAuthState();
  if (authState.status === "signed-in" || arcgisConfig.hasApiKey) {
    refreshBasemap();
  } else {
    showMapStatus(
      "Basemap memerlukan akses ArcGIS. Isi VITE_ARCGIS_API_KEY dengan key terbatas, atau konfigurasi OAuth lalu login.",
      "error",
    );
  }
  bindUI();
}

function bindUI(): void {
  requiredElement<HTMLButtonElement>("#login-button").addEventListener("click", async () => {
    const loginButton = requiredElement<HTMLButtonElement>("#login-button");
    loginButton.disabled = true;
    try {
      const userId = await signInToArcGIS();
      authState = { status: "signed-in", userId };
      renderAuthState();
      refreshBasemap();
      showNotification(`Login berhasil sebagai ${userId}.`, "success");
    } catch (error) {
      showNotification(`Login gagal: ${getErrorMessage(error)}`, "error");
    } finally {
      loginButton.disabled = false;
    }
  });

  requiredElement<HTMLButtonElement>("#logout-button").addEventListener("click", () => {
    signOutFromArcGIS();
    authState = { status: "signed-out", message: "Anda telah logout dari ArcGIS Online." };
    renderAuthState();
    refreshBasemap();
    showNotification("Sesi ArcGIS sudah dibersihkan.", "success");
  });

  requiredElement<HTMLFormElement>("#service-form").addEventListener("submit", (event) => {
    event.preventDefault();
    void addServiceLayer();
  });

  requiredElement<HTMLInputElement>("#csv-file").addEventListener("change", (event) => {
    const input = event.currentTarget;
    if (!(input instanceof HTMLInputElement)) {
      return;
    }
    void loadCsvFile(input.files?.[0]);
  });

  requiredElement<HTMLSelectElement>("#csv-mode").addEventListener("change", () => {
    piiConfirm.checked = false;
    renderCsvMapping();
    updateCsvSubmitAvailability();
  });

  piiConfirm.addEventListener("change", updateCsvSubmitAvailability);
  csvSubmit.addEventListener("click", () => {
    void processCsv();
  });
  cancelGeocodeButton.addEventListener("click", () => geocodeController?.abort());

  requiredElement<HTMLSelectElement>("#basemap-select").addEventListener("change", (event) => {
    const select = event.currentTarget;
    if (!(select instanceof HTMLSelectElement)) {
      return;
    }
    refreshBasemap();
  });
}

function refreshBasemap(): void {
  if (!arcgisConfig.hasApiKey && authState.status !== "signed-in") {
    map.basemap = null;
    map.ground = null;
    showMapStatus(
      "Basemap memerlukan akses ArcGIS. Isi VITE_ARCGIS_API_KEY dengan key terbatas, atau konfigurasi OAuth lalu login.",
      "error",
    );
    return;
  }

  const basemapId = requiredElement<HTMLSelectElement>("#basemap-select").value;
  const basemap = Basemap.fromId(basemapId);
  if (!basemap) {
    showMapStatus(`Basemap "${basemapId}" tidak tersedia pada SDK ini.`, "error");
    return;
  }
  map.basemap = basemap;
  map.ground = "world-elevation";
  showMapStatus("Memuat basemap...", "info");
  void basemap
    .load()
    .then(() => view.when())
    .then(() => {
      requiredElement<HTMLParagraphElement>("#map-status").hidden = true;
    })
    .catch((error: unknown) => {
      showMapStatus(
        `Basemap gagal dimuat: ${getErrorMessage(error)}. Periksa access token dan izin akun.`,
        "error",
      );
    });
}

function showMapStatus(message: string, kind: "error" | "info"): void {
  const status = requiredElement<HTMLParagraphElement>("#map-status");
  status.textContent = message;
  status.dataset.kind = kind;
  status.hidden = false;
}

async function addServiceLayer(): Promise<void> {
  const form = requiredElement<HTMLFormElement>("#service-form");
  const urlInput = requiredElement<HTMLInputElement>("#service-url");
  const layerIdInput = requiredElement<HTMLInputElement>("#service-layer-id");
  const submitButton = requiredElement<HTMLButtonElement>("#service-submit");
  const status = requiredElement<HTMLParagraphElement>("#service-status");

  if (!form.reportValidity()) {
    return;
  }

  submitButton.disabled = true;
  status.textContent = "Memeriksa metadata dan memuat layer...";
  try {
    const layer = await createArcGISServiceLayer(urlInput.value, layerIdInput.value);
    layerManager.add(layer);
    status.textContent = `${layer.title || "Layer"} berhasil ditambahkan.`;
    showNotification("Service berhasil ditambahkan ke peta.", "success");
  } catch (error) {
    status.textContent = getErrorMessage(error);
    showNotification(`Service tidak dapat ditambahkan: ${getErrorMessage(error)}`, "error");
  } finally {
    submitButton.disabled = false;
  }
}

async function loadCsvFile(file: File | undefined): Promise<void> {
  csvDataset = undefined;
  csvWorkflow.hidden = true;
  csvPreview.replaceChildren();
  piiConfirm.checked = false;
  requiredElement<HTMLInputElement>("#csv-file").setCustomValidity("");
  if (!file) {
    csvFileStatus.textContent = "File diproses di browser dan tidak diunggah sebagai file.";
    return;
  }
  if (!file.name.toLowerCase().endsWith(".csv")) {
    csvFileStatus.textContent = "Pilih file dengan ekstensi .csv.";
    return;
  }

  csvFileStatus.textContent = `Membaca ${file.name}...`;
  try {
    csvDataset = parseCsvText(await file.text());
    if (!csvDataset.rows.length) {
      throw new Error("CSV tidak berisi baris data.");
    }
    csvFileName = file.name.replace(/\.csv$/i, "");
    csvFileStatus.textContent = `${file.name} — ${csvDataset.rows.length} baris data, ${csvDataset.fields.length} kolom.`;
    csvWorkflow.hidden = false;
    renderCsvMapping();
    renderCsvPreview();
    updateCsvSubmitAvailability();
  } catch (error) {
    csvFileStatus.textContent = getErrorMessage(error);
    showNotification(`CSV tidak dapat dibaca: ${getErrorMessage(error)}`, "error");
  }
}

function renderCsvMapping(): void {
  mappingContainer.replaceChildren();
  if (!csvDataset) {
    return;
  }

  const mode = requiredElement<HTMLSelectElement>("#csv-mode").value;
  if (mode === "coordinates") {
    addMappingSelect("csv-longitude", "Kolom longitude (X)", suggestField(/lon|lng|long|(^|_)x($|_)/i));
    addMappingSelect("csv-latitude", "Kolom latitude (Y)", suggestField(/lat|(^|_)y($|_)/i));
    addMappingSelect("csv-height", "Kolom tinggi / Z (opsional)", undefined, true);
    piiConfirmation.hidden = true;
  } else {
    addMappingSelect("csv-address", "Kolom alamat", suggestField(/address|alamat|street|jalan/i));
    addMappingSelect("csv-city", "Kolom kota/region (opsional)", suggestField(/city|kota|region|state|kabupaten/i), true);
    piiConfirmation.hidden = false;
  }
  updateCsvSubmitAvailability();
}

function addMappingSelect(
  id: string,
  labelText: string,
  selectedField: string | undefined,
  optional = false,
): void {
  if (!csvDataset) {
    return;
  }
  const label = document.createElement("label");
  label.htmlFor = id;
  label.textContent = labelText;
  const select = document.createElement("select");
  select.id = id;
  select.required = !optional;

  if (optional) {
    const emptyOption = document.createElement("option");
    emptyOption.value = "";
    emptyOption.textContent = "Tidak digunakan";
    select.append(emptyOption);
  }

  for (const field of csvDataset.fields) {
    const option = document.createElement("option");
    option.value = field;
    option.textContent = field;
    option.selected = field === selectedField;
    select.append(option);
  }
  mappingContainer.append(label, select);
}

function suggestField(pattern: RegExp): string | undefined {
  return csvDataset?.fields.find((field) => pattern.test(field));
}

function renderCsvPreview(): void {
  if (!csvDataset) {
    return;
  }
  const heading = document.createElement("strong");
  heading.textContent = "Pratinjau baris pertama";
  const preview = document.createElement("pre");
  preview.textContent = JSON.stringify(csvDataset.rows.slice(0, 3), null, 2);
  csvPreview.replaceChildren(heading, preview);
}

async function processCsv(): Promise<void> {
  if (!csvDataset) {
    return;
  }

  const mode = requiredElement<HTMLSelectElement>("#csv-mode").value;
  const originalButtonText = csvSubmit.textContent;
  csvSubmit.disabled = true;
  csvStatus.textContent = "Memvalidasi data...";

  try {
    let rows = csvDataset.rows;
    let longitudeField: string;
    let latitudeField: string;
    let heightField: string | undefined;

    if (mode === "coordinates") {
      longitudeField = requiredElement<HTMLSelectElement>("#csv-longitude").value;
      latitudeField = requiredElement<HTMLSelectElement>("#csv-latitude").value;
      heightField = requiredElement<HTMLSelectElement>("#csv-height").value || undefined;
      const validation = validateCoordinateRows(rows, longitudeField, latitudeField, heightField);
      rows = validation.validRows;
      if (!rows.length) {
        throw new Error("Tidak ada baris dengan koordinat valid.");
      }
      const invalidDetails = validation.invalidRows
        .slice(0, 5)
        .map(({ rowNumber, reason }) => `baris ${rowNumber}: ${reason}`)
        .join(" ");
      csvStatus.textContent = `${rows.length} baris valid; ${validation.invalidRows.length} baris dilewati.${invalidDetails ? ` ${invalidDetails}` : ""}`;
    } else {
      if (!piiConfirm.checked) {
        throw new Error("Konfirmasi bahwa kolom alamat tidak memuat PII sebelum geocoding.");
      }
      const addressField = requiredElement<HTMLSelectElement>("#csv-address").value;
      const cityField = requiredElement<HTMLSelectElement>("#csv-city").value || undefined;
      geocodeController = new AbortController();
      cancelGeocodeButton.hidden = false;
      csvSubmit.textContent = "Menggeocode...";
      const result = await geocodeAddressRows(
        rows,
        csvDataset.fields,
        addressField,
        cityField,
        geocodeController.signal,
        (completed, total) => {
          csvStatus.textContent = `Geocoding ${completed} dari ${total} alamat...`;
        },
      );
      rows = result.rows;
      longitudeField = result.longitudeField;
      latitudeField = result.latitudeField;
      if (!rows.length) {
        throw new Error(`Tidak ada alamat yang berhasil ditemukan (${result.failed.length} gagal).`);
      }
      const failedDetails = result.failed
        .slice(0, 5)
        .map(({ rowNumber, reason }) => `baris ${rowNumber}: ${reason}`)
        .join(" ");
      csvStatus.textContent = `${rows.length} alamat berhasil; ${result.failed.length} gagal.${failedDetails ? ` ${failedDetails}` : ""}`;
    }

    const blob = new Blob([serializeCsv(rows)], { type: "text/csv;charset=utf-8" });
    const blobUrl = URL.createObjectURL(blob);
    const layer = new CSVLayer({
      url: blobUrl,
      title: csvFileName || "Impor CSV",
      longitudeField,
      latitudeField,
      elevationInfo: heightField
        ? {
            mode: "relative-to-ground",
            unit: "meters",
            featureExpressionInfo: {
              expression: `$feature[${JSON.stringify(heightField)}]`,
            },
          }
        : { mode: "on-the-ground" },
      renderer: new SimpleRenderer({
        symbol: new SimpleMarkerSymbol({
          color: [31, 119, 180, 0.9],
          size: 8,
          outline: { color: [255, 255, 255, 0.95], width: 1 },
        }),
      }),
      popupTemplate: {
        title: csvFileName || "Impor CSV",
        content: "{*}",
      },
    });

    try {
      await layer.load();
      layerManager.add(layer, blobUrl);
    } catch (error) {
      URL.revokeObjectURL(blobUrl);
      layer.destroy();
      throw error;
    }
    showNotification("CSV berhasil ditambahkan sebagai layer.", "success");
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      csvStatus.textContent = "Geocoding dibatalkan.";
    } else {
      csvStatus.textContent = getErrorMessage(error);
      showNotification(`Impor CSV gagal: ${getErrorMessage(error)}`, "error");
    }
  } finally {
    geocodeController = undefined;
    cancelGeocodeButton.hidden = true;
    csvSubmit.textContent = originalButtonText;
    updateCsvSubmitAvailability();
  }
}

function updateCsvSubmitAvailability(): void {
  const addressMode = requiredElement<HTMLSelectElement>("#csv-mode").value === "address";
  csvSubmit.disabled = !csvDataset || (addressMode && !piiConfirm.checked);
}

function renderLayers(layers: ManagedLayer[]): void {
  layerCount.textContent = String(layers.length);
  if (!layers.length) {
    const empty = document.createElement("li");
    empty.className = "empty-state";
    empty.textContent = "Belum ada layer tambahan.";
    layerList.replaceChildren(empty);
    return;
  }

  const items = layers.map((managedLayer) => {
    const item = document.createElement("li");
    item.className = "layer-item";

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = managedLayer.layer.visible;
    checkbox.setAttribute("aria-label", `Tampilkan ${managedLayer.layer.title}`);
    checkbox.addEventListener("change", () => {
      layerManager.setVisibility(managedLayer.id, checkbox.checked);
    });

    const info = document.createElement("span");
    info.className = "layer-info";
    const title = document.createElement("strong");
    title.textContent = managedLayer.layer.title || "Layer tanpa nama";
    const type = document.createElement("small");
    type.textContent = managedLayer.layer.type;
    info.append(title, type);

    const removeButton = document.createElement("button");
    removeButton.className = "icon-button";
    removeButton.type = "button";
    removeButton.textContent = "×";
    removeButton.setAttribute("aria-label", `Hapus ${managedLayer.layer.title || "layer"}`);
    removeButton.addEventListener("click", () => layerManager.remove(managedLayer.id));

    item.append(checkbox, info, removeButton);
    return item;
  });
  layerList.replaceChildren(...items);
}

function renderAuthState(): void {
  const status = requiredElement<HTMLParagraphElement>("#auth-status");
  const loginButton = requiredElement<HTMLButtonElement>("#login-button");
  const logoutButton = requiredElement<HTMLButtonElement>("#logout-button");
  status.textContent =
    authState.status === "signed-in"
      ? `Login sebagai ${authState.userId}`
      : authState.message;
  status.dataset.kind = authState.status === "signed-in" ? "success" : "info";
  loginButton.hidden = authState.status === "signed-in";
  loginButton.disabled = authState.status === "unconfigured";
  logoutButton.hidden = authState.status !== "signed-in";
}

function requiredElement<T extends HTMLElement>(selector: string): T {
  const element = document.querySelector<T>(selector);
  if (!element) {
    throw new Error(`Elemen UI ${selector} tidak ditemukan.`);
  }
  return element;
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Terjadi kesalahan yang tidak diketahui.";
}
