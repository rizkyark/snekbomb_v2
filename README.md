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
- `/admin` menampilkan ringkasan pembayaran dan omzet bersih setelah modal produk. Order yang admin tandai selesai juga dianggap lunas dan masuk hitungan omzet. CRM, buat pesanan, daftar produksi mingguan, dan pengaturan berada pada halaman terpisah. Order dan ringkasan dipisahkan ke mode Development atau Production.
- `/admin/produksi` menyimpan daftar menu dan jumlah untuk setiap batch Sabtu, menyediakan checklist selesai, dan menyusun pesan WhatsApp berisi item yang belum selesai.
- Admin dapat membuat order untuk customer dari dashboard. Harga diambil ulang oleh database, dan tautan privat di pesan WhatsApp memungkinkan customer mengunggah bukti tanpa akun. Tautan itu bertindak sebagai akses order, jadi bagikan hanya kepada customer terkait.
- Dashboard admin memiliki pengelolaan order bergaya CRM: pencarian nama/nomor/order, filter pembayaran dan progres, riwayat perubahan ringkas, tindak lanjut WhatsApp, pemeriksaan bukti, dan edit pesanan khusus sebelum bukti dikirim. `/admin/pelanggan` merangkum frekuensi order dan pembayaran tercatat per nomor WhatsApp.
- `/admin/voucher` membuat kode diskon 15%, 20%, atau gratis satu item termurah. Admin dapat membuat kode dengan atau tanpa tanggal kedaluwarsa; tiap kode hanya bisa dipakai sekali, termasuk pada pesanan khusus admin. Kode langsung digunakan ketika transaksi berhasil dibuat.
- `/admin/produk` mengelola produk, kategori, varian, SKU, harga jual, HPP, gambar, status aktif, dan metadata produk. HPP yang disimpan akan dipakai untuk pesanan baru; HPP pesanan lama tetap memakai snapshot. Gambar diisi dengan path di folder `public` (misalnya `/images/products/foto.jpg`) atau URL HTTPS.
- `/admin/seo` mengelola nama situs, judul/deskripsi SEO beranda, serta gambar pratinjau saat tautan dibagikan. SEO dasar juga mencakup Open Graph, Twitter card, metadata per produk, `/sitemap.xml`, `/robots.txt`, dan schema markup Product/ProductGroup untuk produk serta varian.
- Email order baru dikirim ke semua alamat `ADMIN_NOTIFICATION_EMAIL` jika Resend dikonfigurasi.
- Website dapat dipasang sebagai PWA. Admin dapat mengaktifkan push notification per perangkat dari dashboard setelah migration push dijalankan.

## Setup lokal

1. Isi `.env.local` dengan URL/publishable key Supabase dan `SUPABASE_SERVICE_ROLE_KEY` (atau `SUPABASE_SECRET_KEY`). Isi `NEXT_PUBLIC_SITE_URL` dengan URL publik aplikasi (contoh `https://nama-project.vercel.app`) untuk metadata dan sitemap SEO. Tambahkan `ADMIN_PIN` untuk gerbang dashboard. `ADMIN_GATE_SECRET` opsional; jika tidak diisi, kunci server Supabase dipakai untuk menandatangani cookie akses admin. Semua secret hanya untuk server, tanpa prefix `NEXT_PUBLIC_`.
2. Untuk email Resend, isi `RESEND_API_KEY`, `EMAIL_FROM`, dan `ADMIN_NOTIFICATION_EMAIL`. Masukkan empat alamat admin dipisahkan koma atau titik koma. `onboarding@resend.dev` cocok untuk uji kirim; pengirim produksi harus memakai domain yang sudah diverifikasi di Resend.
3. Untuk push notification, jalankan `npx web-push generate-vapid-keys`, isi `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, dan `VAPID_SUBJECT` (pakai `mailto:alamat-email-asli`, bukan alamat contoh). Public/private key harus berasal dari pasangan hasil generate yang sama. Jalankan migration `202611140001_admin_push_subscriptions.sql` di Supabase. Setiap admin perlu membuka dashboard melalui HTTPS, klik **Aktifkan notifikasi**, dan mengizinkan notifikasi di perangkat tersebut.
4. Di Supabase SQL Editor jalankan migration sesuai urutan: `202610180001_initial_schema.sql` jika belum pernah, lalu `202610180002_auth_and_payment_proofs.sql`, `202610180003_open_guest_checkout.sql`, `202610190001_operating_modes_and_sales.sql`, `202610190002_admin_sales_last_30_days.sql`, `202610290001_admin_created_orders.sql`, `202611100001_admin_crm_orders.sql`, `202611110001_salt_bread_catalog.sql`, `202611110002_weekly_bake_tasks.sql`, `202611140001_admin_push_subscriptions.sql`, `202611150001_admin_order_fees_and_dates.sql`, `202611150002_product_cost_and_net_sales.sql`, `202611150003_admin_custom_order_any_date.sql`, `202611160001_admin_crm_history_and_payment_accuracy.sql`, `202611160002_completed_orders_count_as_paid.sql`, `202611160003_single_use_vouchers.sql`, `202611300001_product_seo_fields.sql`, dan `202611300002_site_seo_settings.sql`.
5. Buat/konfirmasi akun `rizkyark99@gmail.com` di Supabase Auth. Migration auth memberi akun ini role admin.
6. Jalankan `npm install`, lalu `npm run dev` dan buka `http://localhost:3000`.

### Mode development dan production

- Dashboard admin memiliki pilihan mode website. Order baru menyimpan mode yang aktif saat transaksi dibuat.
- Order yang sudah ada sebelum migration mendapat mode `dev`. Mengganti mode hanya memengaruhi order baru; order lama tetap di kategorinya.
- Pastikan mode `dev` saat menguji. Pilih `production` saat siap menerima transaksi produksi. Data ringkasan dan daftar order pada dashboard mengikuti mode yang sedang dipilih.
- PIN admin berada di `ADMIN_PIN` pada environment server. Setelah lima percobaan salah, percobaan berikutnya dibatasi selama 10 menit. Sesi login dan akses PIN disimpan hingga satu tahun; masa sesi maksimum/inaktivitas yang diatur di Supabase Auth tetap berlaku.

## Data usaha

- Banana Cake Original: Personal size Rp35.000, Full size Rp85.000.
- Banana Cake Filling Keju: Personal size Rp45.000, Full size Rp105.000.
- Signature Cookies: Box of 2 Rp27.000.
- Salt Bread: Original Rp18.000, Choco Pistachio Kunafa Rp30.000, dan Beef Cheese Mentai Rp28.000.
- Omzet bersih dashboard mengurangi modal produk dari penjualan produk lunas. Angka ini belum mengurangi ongkir, biaya operasional lain, atau pajak. Modal per varian disimpan privat di Supabase dan disalin ke tiap item pesanan sebagai snapshot agar riwayat tidak berubah saat modal diperbarui.
- Admin dapat memilih tanggal pesanan khusus mulai hari ini saat membuat order; pada form edit tanggal dapat diubah bebas. Jadwal dan lead time checkout pelanggan tidak berubah.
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
| `/admin/pelanggan` | Ringkasan histori customer per nomor WhatsApp |
| `/admin/produk` | CMS katalog, varian, harga, gambar, HPP, dan SEO produk |
| `/admin/seo` | CMS metadata SEO situs dan beranda |
| `/admin/voucher` | Generate dan pantau voucher sekali pakai |
| `/admin/pesanan/buat` | Membuat pesanan khusus customer |
| `/admin/produksi` | Daftar menu batch mingguan dan share WhatsApp ke baker |
| `/admin/pengaturan` | Mode toko, pembayaran, role, dan jadwal produksi |

## Keamanan dan deployment

- Jangan pernah expose service role/secret key ke browser. Endpoint order memvalidasi data dan mengambil harga dari database.
- Rate limit order, lookup, dan PIN saat ini berbasis memori proses; gunakan layanan terdistribusi sebelum trafik produksi multi-instance di Vercel.
- RLS membatasi data order/bukti untuk admin. Bukti ada di bucket privat; pelanggan memakai token acak pada halaman detail.
- Untuk Vercel, masukkan variabel public dan secret di Project Settings → Environment Variables, jalankan migration pada Supabase target, dan atur URL redirect Auth. `NEXT_PUBLIC_VAPID_PUBLIC_KEY` perlu tersedia saat build; simpan `VAPID_PRIVATE_KEY` sebagai secret server saja. Push notification memerlukan HTTPS dan izin perangkat.
- Foto logo ada di `public/images/logo/`; foto produk ada di `public/images/products/`.
