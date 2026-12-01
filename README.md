# WebGIS 3D

Aplikasi WebGIS browser menggunakan Vite, TypeScript, dan ArcGIS Maps SDK for JavaScript. Antarmuka dan panduan ini berbahasa Indonesia.

## Fitur

- SceneView 3D dengan terrain/elevation, pemilih basemap, dan kontrol navigasi.
- Login/logout ArcGIS Online menggunakan OAuth dari ArcGIS IdentityManager.
- Tambah FeatureServer, MapServer dinamis/cached, dan ImageServer dinamis/tiled dengan URL service.
- Impor CSV lokal dengan pemetaan kolom koordinat atau alamat, validasi, popup atribut, dan daftar layer.
- Geocoding alamat satu per satu dengan batas 500 baris untuk alur browser dan pembatalan proses.

## Prasyarat dan instalasi

- Node.js versi 22 atau lebih baru.
- Akun ArcGIS Online dengan akses ke basemap, service, dan geocoding yang akan digunakan.

```sh
npm install
cp .env.example .env.local
npm run dev
```

Buka URL lokal yang dicetak Vite di terminal. Build dan test:

```sh
npm run test
npm run build
npm run preview
```

## Konfigurasi ArcGIS

Edit `.env.local`:

```dotenv
VITE_ARCGIS_APP_ID=client-id-dari-oauth-credentials
VITE_ARCGIS_API_KEY=restricted-public-api-key-opsional
VITE_ARCGIS_GEOCODER_URL=https://geocode-api.arcgis.com/arcgis/rest/services/World/GeocodeServer
```

1. Buat OAuth credentials untuk aplikasi browser di ArcGIS Online.
2. Daftarkan redirect URI yang digunakan aplikasi lokal dan deployment pada pengaturan OAuth app, misalnya `http://localhost:5173/` atau `http://127.0.0.1:5173/`. Redirect URI harus sama persis dengan alamat aplikasi yang dibuka. SDK memakai alur redirect browser dan authorization code dengan PKCE (`flowType: "auto"`); tidak perlu client secret atau callback popup terpisah.
3. OAuth app ID adalah client identifier publik; jangan pernah menaruh client secret di aplikasi browser.
4. Basemap styles mungkin memerlukan access token sesuai model penggunaan akun. Bila memakai API key publik, buat key dengan scope seperlunya dan batasi referrer/domain. Jangan commit `.env.local`.
5. Login tidak otomatis memberi akses ke semua service privat. Akun juga harus memiliki izin dan privilege yang dibutuhkan oleh service atau geocoder.

## Menambah service

Tempel URL HTTPS ArcGIS REST endpoint. URL FeatureServer harus menunjuk ke satu layer, misalnya `/FeatureServer/0`; jika service berisi beberapa layer, masukkan ID layer. MapServer dinamis ditampilkan sebagai map image layer, sedangkan MapServer cached menggunakan tile layer. ImageServer dipilih sebagai imagery layer atau imagery tile layer berdasarkan metadata service.

Service privat dapat memunculkan alur login ArcGIS. URL dengan token/query string ditolak agar token tidak tersimpan dalam daftar layer atau terlihat di antarmuka.

## Mengimpor CSV

1. Pilih file `.csv` yang memiliki baris header.
2. Pilih mode koordinat atau alamat, lalu petakan kolom yang benar.
3. Mode koordinat menerima longitude dalam rentang -180..180 dan latitude -90..90; tinggi/Z opsional dalam meter.
4. Mode alamat mengirim alamat ke ArcGIS World Geocoding Service. Sebelum melanjutkan, konfirmasi bahwa data tidak berisi PII seperti nama, email, atau nomor telepon.
5. Geocoding dilakukan satu per satu dengan batas 500 baris. Jika proses melebihi kebutuhan, gunakan workflow BatchGeocode/backend yang sesuai alih-alih memperbesar batas browser tanpa evaluasi.
6. File diproses dalam memori browser. Layer CSV memakai Blob URL yang dicabut saat layer dihapus; file asli tidak diunggah sebagai file.

## Batasan dan troubleshooting

- World Geocoding Service memerlukan akses/token dan dapat menimbulkan biaya atau mengonsumsi kredit sesuai akun. Verifikasi akses dan kuota dengan administrator ArcGIS.
- Jangan mengirim PII ke World Geocoding Service. Aplikasi mensyaratkan konfirmasi, tetapi pengguna tetap bertanggung jawab memastikan data yang dikirim aman.
- Layer layanan dapat gagal karena URL salah, service tidak dibagikan ke akun, CORS/jaringan, atau tipe service tidak sesuai. Periksa pesan yang ditampilkan dan service directory (`?f=pjson`).
- Jika basemap gagal dimuat, periksa API key/access token, scope, referrer/domain, dan model penggunaan yang diaktifkan.
- Jika OAuth gagal, pastikan app ID dan redirect URI persis sesuai konfigurasi di ArcGIS Online dan localhost diakses pada host yang didaftarkan.
- Geocoding CSV lebih besar dari 500 baris ditolak di browser; gunakan proses batch terkelola untuk dataset besar.

## Dokumentasi Esri

- [Scenes (3D)](https://developers.arcgis.com/documentation/mapping-and-location-services/mapping/scenes-3d/)
- [CSVLayer](https://developers.arcgis.com/javascript/latest/references/core/layers/CSVLayer/)
- [OAuthInfo](https://developers.arcgis.com/javascript/latest/references/core/identity/OAuthInfo/)
- [IdentityManager authentication](https://developers.arcgis.com/documentation/security-and-authentication/user-authentication/arcgis-apis/)
- [Geocode addresses](https://developers.arcgis.com/rest/geocode/geocode-addresses/)
