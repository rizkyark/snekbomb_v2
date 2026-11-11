# Snek Bomb

Pre-order bakery storefront menggunakan Next.js App Router, TypeScript, Tailwind CSS, dan Supabase.

## Alur aplikasi

- Katalog bisa dilihat tanpa akun. Checkout tamu meminta nama, nomor WhatsApp, tanggal pengiriman, dan catatan. Keranjang bisa diedit atau dihapus dari halaman checkout.
- Pesanan Selasa–Jumat masuk batch produksi Sabtu terdekat; pesanan Sabtu–Senin masuk batch Sabtu berikutnya. Pengiriman tersedia Minggu atau Senin. PostgreSQL tetap menghitung ulang harga produk aktif.
- Setiap pesanan mendapat nomor order dan token acak; database menyimpan hash token. Halaman detail menggunakan token untuk instruksi transfer dan upload bukti.
- Bukti JPG/PNG/WebP/PDF maksimum 5 MB disimpan di bucket privat. Status menjadi `proof_submitted`, bukan otomatis `paid`.
- `/cek-pesanan` menerima nomor order atau nomor WhatsApp. Pencarian dengan WhatsApp menampilkan maksimal 10 order terbaru; dari status belum lunas pelanggan dapat membuka tautan upload bukti yang berlaku 15 menit.
- `/register` dan `/login` mengelola akun Supabase Auth. Pendaftaran umum hanya membuat role customer. Admin awal `rizkyark99@gmail.com` dan admin berikutnya dikelola dari dashboard.
- Setelah login, pengguna kembali ke beranda. Admin membuka `/admin` dengan menekan foto cookie di bagian “Baked with love” 10 kali, lalu memasukkan PIN server.
- `/admin` menampilkan ringkasan penjualan. CRM, buat pesanan, daftar produksi mingguan, dan pengaturan berada pada halaman terpisah. Order dan ringkasan dipisahkan ke mode Development atau Production.
- `/admin/produksi` menyimpan daftar menu dan jumlah untuk setiap batch Sabtu, menyediakan checklist selesai, dan menyusun pesan WhatsApp berisi item yang belum selesai.
- Admin dapat membuat order untuk customer dari dashboard. Harga diambil ulang oleh database, dan tautan privat di pesan WhatsApp memungkinkan customer mengunggah bukti tanpa akun. Tautan itu bertindak sebagai akses order, jadi bagikan hanya kepada customer terkait.
- Dashboard admin memiliki pengelolaan order bergaya CRM: pencarian nama/nomor/order, filter status pembayaran, tindak lanjut WhatsApp, pemeriksaan bukti, dan edit pesanan khusus sebelum bukti dikirim.
- Email order baru dikirim ke admin jika API email dikonfigurasi.

## Setup lokal

1. Isi `.env.local` dengan URL/publishable key Supabase dan `SUPABASE_SERVICE_ROLE_KEY` (atau `SUPABASE_SECRET_KEY`). Tambahkan `ADMIN_PIN` untuk gerbang dashboard. `ADMIN_GATE_SECRET` opsional; jika tidak diisi, kunci server Supabase dipakai untuk menandatangani cookie akses admin. Semua secret hanya untuk server, tanpa prefix `NEXT_PUBLIC_`.
2. Di Supabase SQL Editor jalankan migration sesuai urutan: `202610180001_initial_schema.sql` jika belum pernah, lalu `202610180002_auth_and_payment_proofs.sql`, `202610180003_open_guest_checkout.sql`, `202610190001_operating_modes_and_sales.sql`, `202610190002_admin_sales_last_30_days.sql`, `202610290001_admin_created_orders.sql`, `202611100001_admin_crm_orders.sql`, `202611110001_salt_bread_catalog.sql`, dan `202611110002_weekly_bake_tasks.sql`.
3. Buat/konfirmasi akun `rizkyark99@gmail.com` di Supabase Auth. Migration auth memberi akun ini role admin.
4. Jalankan `npm install`, lalu `npm run dev` dan buka `http://localhost:3000`.

### Mode development dan production

- Dashboard admin memiliki pilihan mode website. Order baru menyimpan mode yang aktif saat transaksi dibuat.
- Order yang sudah ada sebelum migration mendapat mode `dev`. Mengganti mode hanya memengaruhi order baru; order lama tetap di kategorinya.
- Pastikan mode `dev` saat menguji. Pilih `production` saat siap menerima transaksi produksi. Data ringkasan dan daftar order pada dashboard mengikuti mode yang sedang dipilih.
- PIN admin berada di `ADMIN_PIN` pada environment server. Setelah lima percobaan salah, percobaan berikutnya dibatasi selama 10 menit. Akses dashboard terbuka selama dua jam setelah PIN benar.

## Data usaha

- Banana Cake Original: Personal size Rp35.000, Full size Rp85.000.
- Banana Cake Filling Keju: Personal size Rp45.000, Full size Rp105.000.
- Signature Cookies: Box of 2 Rp27.000.
- Salt Bread: Original Rp18.000, Choco Pistachio Kunafa Rp30.000, dan Beef Cheese Mentai Rp28.000.
- BCA, Rizky Arkanditya, 7310565088; batas pembayaran 24 jam; produksi Sabtu dengan pengiriman Minggu atau Senin; WhatsApp `6285171605505`.

## Rute

| Rute | Fungsi |
| --- | --- |
| `/` | Katalog publik dan akses akun |
| `/produk/[slug]` | Detail produk |
| `/checkout` | Edit keranjang dan checkout tamu |
| `/pesanan/[orderNumber]?token=...` | Instruksi bayar, status, upload bukti, dan WhatsApp |
| `/cek-pesanan` | Cek ringkasan dengan nomor order atau nomor WhatsApp |
| `/register`, `/login` | Daftar dan masuk |
| `/akses-admin` | Gerbang PIN untuk akun admin |
| `/admin` | Ringkasan penjualan |
| `/admin/pesanan` | CRM dan tindak lanjut pesanan |
| `/admin/pesanan/buat` | Membuat pesanan khusus customer |
| `/admin/produksi` | Daftar menu batch mingguan dan share WhatsApp ke baker |
| `/admin/pengaturan` | Mode toko, pembayaran, role, dan jadwal produksi |

## Keamanan dan deployment

- Jangan pernah expose service role/secret key ke browser. Endpoint order memvalidasi data dan mengambil harga dari database.
- Rate limit order, lookup, dan PIN saat ini berbasis memori proses; gunakan layanan terdistribusi sebelum trafik produksi multi-instance di Vercel.
- RLS membatasi data order/bukti untuk admin. Bukti ada di bucket privat; pelanggan memakai token acak pada halaman detail.
- Untuk Vercel, masukkan variabel public dan secret di Project Settings → Environment Variables, jalankan migration pada Supabase target, dan atur URL redirect Auth.
- Foto logo ada di `public/images/logo/`; foto produk ada di `public/images/products/`.
