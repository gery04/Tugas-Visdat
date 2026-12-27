# PedalCast — Proyeksi Permintaan Sepeda

**Geranada Saputra Priambudi · 2311102008**

Dashboard satu halaman untuk memahami pola penyewaan **Capital Bikeshare**, membandingkan bulan, melihat komposisi penyewaan, dan mengeksplorasi simulasi permintaan Januari–Maret 2013. Dibuat dengan **HTML, CSS, JavaScript murni, dan Chart.js 4.4.8** lokal. Tidak membutuhkan framework, API key, CDN, atau proses build. Folder kerja: `Joki/geranada`.

## Link pengumpulan

- Repository GitHub: [gery04/Tugas-Visdat](https://github.com/gery04/Tugas-Visdat).
- Aplikasi Vercel: [PedalCast — Proyeksi Permintaan Sepeda](https://tugas-visdat-ecru.vercel.app/).
- [Screenshot desktop](screenshots/dashboard-desktop.png).
- [Screenshot smartphone, emulasi browser 390px](screenshots/dashboard-mobile.png).
- [Screenshot viewport 360px](screenshots/dashboard-360px.png).

Screenshot dihasilkan dari aplikasi yang berjalan pada server lokal; tampilan smartphone menggunakan emulasi browser.

## Dataset dan atribusi

Sumber: [UCI Machine Learning Repository — Bike Sharing](https://archive.ics.uci.edu/dataset/275/bike+sharing+dataset), Hadi Fanaee-T, DOI [10.24432/C5W894](https://doi.org/10.24432/C5W894), lisensi **CC BY 4.0**. [Arsip sumber](https://archive.ics.uci.edu/static/public/275/bike+sharing+dataset.zip). File `day.csv` disalin utuh dan dokumentasi asal disertakan di `data/UCI-Readme.txt`.

Snapshot berisi **731 baris harian, 16 kolom, 1 Januari 2011–31 Desember 2012**, kemudian diagregasi menjadi 24 bulan. Angka 17 ribu lebih pada halaman UCI merujuk seri per jam; dashboard ini menggunakan file **harian**. Jumlah penyewaan keseluruhan adalah **3.292.679**. Satu orang dapat menyewa berkali-kali; angka ini bukan jumlah orang unik atau jumlah sepeda fisik.

Dataset berbeda dari proyek yang ada: Rasyid menggunakan Gapminder (`Web`), Jeje AirPassengers, Galih produksi listrik OWID, dan Reza Seattle Weather (`Joki`).

| Kolom yang dipakai | Deskripsi |
| --- | --- |
| `dteday` | Tanggal pengamatan; kunci agregasi bulan dan tahun |
| `registered` | Jumlah penyewaan anggota terdaftar |
| `casual` | Jumlah penyewaan nonanggota |
| `cnt` | Total penyewaan, sama dengan `registered + casual` |

Kolom cuaca dan musim dari file asli dipertahankan, tetapi tidak digunakan model. Tidak ada baris aktual buatan. Nilai tahun 2013 adalah hasil perhitungan, terpisah dari data aktual.

## Visualisasi dan interaksi

| Visualisasi Chart.js | Isi dan cara membaca |
| --- | --- |
| **Line chart** | Total penyewaan aktual Januari–Desember 2012 ditampilkan dengan garis penuh. Garis putus-putus ungu menunjukkan proyeksi Januari–Maret 2013. Penanda vertikal berlabel membatasi data aktual dan proyeksi. Pita ungu menampilkan rentang empiris ilustratif. |
| **Bar chart** | Total penyewaan 12 bulan pada tahun aktual terpilih. Batang paling terang menunjukkan bulan dengan penyewaan tertinggi. Sumbu nilai dimulai dari nol. |
| **Pie chart** | Proporsi penyewaan anggota terdaftar dan kasual pada tahun aktual terpilih. Legenda memuat persentase dan jumlah, dengan label yang tetap terbaca tanpa mengandalkan warna. |

Tiga kartu atas merangkum nilai proyeksi per bulan serta batas bawah–atasnya. Radio skenario **konservatif / dasar / optimistis** mengubah kartu, garis proyeksi, dan tabel proyeksi. Filter tahun **2011 / 2012** hanya mengubah bar, pie, dan tabel aktual; garis proyeksi tetap memakai keseluruhan snapshot hingga Desember 2012. Pilihan disimpan dalam URL, misalnya `?year=2011&scenario=optimistic`.

Tabel aktual menyediakan angka alternatif chart. Buka detail “Lihat angka proyeksi” untuk nilai proyeksi dan rentang. **Unduh CSV** mengekspor 12 bulan aktual tahun pilihan dan tiga bulan proyeksi skenario pilihan, dengan kolom jenis yang memisahkan keduanya. **Unduh dataset asli** menghasilkan CSV harian UCI tanpa modifikasi.

## Metode proyeksi: Seasonal Growth v1.0

Dashboard menggunakan baseline statistik sederhana agar perhitungannya dapat dijelaskan, bukan layanan ML eksternal.

```text
rasio = total penyewaan 3 bulan terakhir /
        total penyewaan 3 bulan yang sama setahun sebelumnya
proyeksi bulan target = aktual bulan yang sama setahun sebelumnya × rasio
```

Pada origin Desember 2012, rasio memakai total Oktober–Desember 2012 dibagi total Oktober–Desember 2011. Baseline Januari–Maret 2013 adalah sekitar **146.883; 156.589; 250.324 penyewaan**. Skenario konservatif mengalikan baseline dengan **0,9**, optimistis dengan **1,1**; kedua faktor merupakan asumsi eksplorasi, bukan fakta dataset.

Validasi dilakukan **rolling origin satu bulan**, April–Desember 2012: pada setiap origin, model hanya menerima bulan-bulan sebelumnya. Tersedia sembilan hasil validasi dengan **MAPE 18,13%**. MAPE adalah rata-rata galat relatif absolut, bukan skor akurasi 81,87% yang dijamin. Ini bukan evaluasi horizon tiga bulan, dan sembilan sampel terlalu sedikit untuk kesimpulan kuat.

Pita rentang dihitung sebagai `proyeksi × (1 ± q90)`, dengan `q90` persentil ke-90 (nearest rank) dari sembilan galat relatif absolut. Nilainya sekitar **48,05%**. **Pita ini bukan interval kepercayaan terkalibrasi; cakupan prediksi 90% tidak dijamin.** Rentang memakai pendekatan sederhana yang simetris terhadap prediksi, sementara galat validasi berpenyebut aktual. Model belum memasukkan cuaca masa depan, peristiwa khusus, atau perubahan operasional. Dashboard adalah simulasi historis untuk pembelajaran, bukan prakiraan kondisi terkini.

## Struktur

```text
index.html              Struktur semantik satu halaman
styles.css              Desain dan layout responsif
app.js                  Chart.js, kontrol, ekspor, dan state URL
data.js                 Parser, agregasi, proyeksi, dan validasi
data/day.csv            Data harian UCI asli
data/UCI-Readme.txt      Dokumentasi dataset asal
data/source.json        Provenans dan checksum dataset
vendor/                 Chart.js lokal dan lisensi MIT
assets/                 Font Instrument Sans dan lisensi SIL OFL
scripts/serve.mjs       Server HTTP lokal
tests/                  Pengujian data dan browser
screenshots/            Screenshot hasil menjalankan aplikasi
vercel.json             Konfigurasi hosting statis
```

Chart.js: [MIT](vendor/Chart.js.LICENSE.md). Instrument Sans: [SIL OFL](assets/InstrumentSans-OFL.txt). Referensi publikasi dataset: Fanaee-T, H. & Gama, J., *Event labeling combining ensemble detectors and background knowledge*, DOI [10.1007/s13748-013-0040-3](https://doi.org/10.1007/s13748-013-0040-3).


