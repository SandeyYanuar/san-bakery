# New Golden Crust — Halaman Promosi

Halaman promosi satu halaman untuk croissant mentega New Golden Crust dari San Bakery. Saat halaman digulir, croissant di layar bergerak dari satu tahap ke tahap berikutnya: dipanggang keemasan, disiram krim vanila, digores karamel asin, lalu dikemas untuk dibawa pulang.

**Lihat halamannya: [san-bakery.pages.dev](https://san-bakery.pages.dev)**

## Tangkapan layar

![Bagian atas halaman promosi New Golden Crust](screenshots/halaman.jpg)

## Isi halaman

- Pembuka: croissant mentega yang dipanggang sampai keemasan
- Krim vanila dituang selagi croissant masih hangat
- Lelehan karamel asin di atas krim
- Dikemas satu per satu, siap dibawa pulang

## Teknologi

HTML, CSS, dan JavaScript tanpa kerangka dan tanpa langkah build. Animasinya berupa urutan 121 foto croissant yang berganti mengikuti posisi gulir; posisi krim dan karamel di setiap foto dicatat di `frames/meta.js`. Situsnya dipublikasikan lewat Cloudflare Pages.

## Menjalankan

Tidak perlu instalasi. Buka `spike/index.html` di browser, atau jalankan server statis apa pun dari folder `spike/`:

```bash
npx serve spike
```

## Struktur

```
spike/
  index.html     halaman promosi
  croissant.js   animasi croissant yang mengikuti gulir
  frames/        foto croissant per frame, dengan krim dan karamel
  box/           gambar kotak kemasan
  logo.png       logo New Golden Crust
```
