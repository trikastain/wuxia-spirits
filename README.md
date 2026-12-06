# Wuxia Spirits — Dunia Lima Elemen

Game 2D berbasis **Canvas** di browser: koleksi roh monster bergaya wuxia, sistem
turn-based seperti Pokémon, tapi dengan tema fantasi pemandiangan Tiongkok —
lima elemen (Api, Baja, Bambu, Tanah, Air) dalam siklus rock-paper-scissors,
empat penjaga wilayah, dan sebuah epilog.

> Catatan istilah: lima elemen combat adalah **Api → Baja → Bambu → Tanah → Air → Api**.
> "Angin" dipakai sebagai elemen roh Jin (spesial, tidak ikut siklus pokok).

## Cara menjalankan

Game ini tidak butuh build atau instalasi. Karena beberapa browser memblokir
`file://` untuk audio/module, jalankan server statis kecil:

```bash
cd wuxia
python3 -m http.server 8000
```

Buka <http://localhost:8000>. (Buka `index.html` langsung juga biasanya jalan,
namun server lokal lebih andal.)

## Apa yang bisa dilakukan

- **Pilih starter** (Jin, Biawak, atau Medusa) di prolog.
- **Jelajahi 4 wilayah** berurutan: Hutan Bambu → Pasar Keris → Kuil Naga →
  Ngeri Perbatasan. Setiap wilayah punya 2 titik eksplorasi dan satu **penjaga**.
- **Perang turn-based**: pilih gerakan, tukar roh, pakai barang, tangkap, atau lari.
  Ada kritis, efek tipe (2×/0,5×), level-up dengan kartu statistik, dan faint.
- **Efek status baru**: racun, bakar (damage over time), dan beku
  (melewati giliran). Move `Nova Es` (dragon) membekukan lawan; `Sapu Lahar`
  menyiram lahar yang membara.
- **Penjaga punya intro musikal** (musik boss) dan **fase kedua** saat
  kesehatan mereka di bawah 50% — mereka berteriak, menguatkan diri, dan
  menyerang lebih galak.
- **Tangkap roh** dengan mutiara; tim maksimal 6; roh bisa naik level dan naik
  stat saat menang.
- **Pokédex** (6 roh), **tim** (maks 6), **bagian** (potion/mutiara/antidot).
- **Simpan/load** otomatis ke `localStorage` (`wuxia_save_v1`).
- **Lagu dan efek suara** dimuat dari file lokal (tidak ada koneksi saat main).

## Versi tunggal (untuk deploy)

Untuk hosting statis tanpa server, bangun satu file berisi CSS, JS, dan semua
aset sebagai data URI:

```bash
cd wuxia
python3 tools/build_single.py
```

Hasil: `wuxia-spirits.html` (±2,6 MB) — bisa dibuka langsung atau diupload
ke tiiny.host/Netlify/GitHub Pages. Skrip build juga mem-patch path aset
runtime ke `assetUrl()` agar tetap berjalan saat semua file masuk satu HTML.

### Deploy ke GitHub Pages

File deploy ada di `dist/index.html` (salinan dari `wuxia-spirits.html`).
Skrip `deploy.sh` membangun ulang, mengcommit, push ke `main`, lalu mengaktifkan
Pages dari folder `/dist`:

```bash
cd wuxia
GITHUB_TOKEN=... GH_REPO=username/wuxia-spirits ./deploy.sh
```

`GITHUB_TOKEN` bisa classic token dengan scope `repo` (dan `pages` kalau
diperlukan). Hasilnya: `https://username.github.io/wuxia-spirits/`.

Untuk mengembangkan lokal, gunakan `index.html` + folder `assets/` (server
statis lebih andal untuk audio):

### Kunci kontrol

| Kunci | Aksi |
|---|---|
| 1–4 | Pilih gerakan |
| Q | Tukar roh |
| W | Pakai barang |
| E | Tangkap |
| R | Lari |
| Esc | Menutup modal / kembali |

## Struktur

```
index.html          layar dan modal
css/style.css       tema gelap/emas (wuxia)
js/data.js          data monster, gerakan, wilayah, formula statistik
js/sprites.js       metadata sprite sheet (dibuat tools/prep_assets.py)
js/art.js           loader gambar + latar + teks
js/audio.js         musik dan SFX (Web Audio / <audio>)
js/battle.js        mesin perang turn-based
js/screens.js       layar Tim/Barang/Pokédex/Info
js/game.js          boot, peta, hub, toko, save, ending
assets/sprites/     sprite sheet siap pakai + potret
assets/bg/          latar perang (lukisan Li Tang)
assets/audio/       musik dan SFX
tools/prep_assets.py  mengubah frame mentah jadi sheet sprite
tools/build_single.py  menggabung jadi satu HTML berisi semua aset
assets_src/         sumber frame sprite untuk tools/prep_assets.py
wuxia-spirits.html  versi tunggal siap deploy (hasil build)
```

## Catatan teknis

- Canvas 960×640, diperkecil/diperbesar (letterbox) sesuai jendela.
- Sprite asli pakai ukuran frame berbeda; sudah dipad ke sel seragam dan
  rata dasar agar animasi tidak melonjak.
- Tidak ada dependensi build. Semua asset lokal, jadi game bisa offline
  setelah halaman dimuat.
