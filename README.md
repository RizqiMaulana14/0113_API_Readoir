# Readoir REST API (`0113_API_Readoir`)

Backend layanan REST API untuk aplikasi Android **Readoir** (*Personal Digital Library, Reading Tracker, Reading Journal & Statistics*) yang dibangun menggunakan **Node.js**, **Express.js**, **Sequelize ORM**, dan **PostgreSQL Cloud (Neon)**.

---

## 1. Teknologi
- **Runtime & Framework**: Node.js & Express.js
- **Database & ORM**: PostgreSQL Cloud (`Neon`) dengan **Sequelize ORM** (`sequelize`, `pg`, `pg-hstore`)
- **Autentikasi & Keamanan**: `jsonwebtoken` (JWT Access Token & Refresh Token), `bcryptjs`, `cors`, `dotenv`
- **Repositori Mobile**: [`0113_Readoir`](https://github.com/RizqiMaulana14/0113_Readoir)

---

## 2. Struktur Proyek
```text
├── index.js
├── schema.sql
└── src/
    ├── app.js
    ├── config/
    │   └── db.js
    ├── models/
    │   ├── index.js
    │   ├── user.js
    │   ├── book.js
    │   ├── category.js
    │   ├── bookCategory.js
    │   ├── readingSession.js
    │   ├── journalEntry.js
    │   └── review.js
    ├── controllers/
    │   ├── authController.js
    │   ├── bookController.js
    │   ├── categoryController.js
    │   ├── readingSessionController.js
    │   ├── journalController.js
    │   ├── reviewController.js
    │   └── statisticsController.js
    ├── middlewares/
    │   ├── authMiddleware.js
    │   └── errorMiddleware.js
    ├── routes/
    │   ├── authRoutes.js
    │   ├── bookRoutes.js
    │   ├── categoryRoutes.js
    │   ├── readingSessionRoutes.js
    │   ├── journalRoutes.js
    │   ├── reviewRoutes.js
    │   └── statisticsRoutes.js
    └── utils/
        └── jwt.js
```

---

## 3. Cara Menjalankan Lokal
1. Salin file `.env.example` menjadi `.env` lalu sesuaikan nilainya:
   - `DATABASE_URL` (connection string PostgreSQL Cloud)
   - `JWT_ACCESS_SECRET` & `JWT_REFRESH_SECRET`
2. Pastikan 7 tabel utama dari `schema.sql` sudah tersedia pada database PostgreSQL (`users`, `books`, `categories`, `book_categories`, `reading_sessions`, `journal_entries`, `reviews`).
3. Install dependencies dan jalankan server:
   ```bash
   npm install
   npm run dev
   ```
4. Cek kesehatan server di `GET http://localhost:3000/api/health`.

---

## 4. Daftar Endpoint (Tersedia Saat Ini)
### Health Check
- `GET /` & `GET /api/health` — cek status server dan koneksi database (`sequelize.authenticate()`)

### Authentication (`/api/auth`)
- `POST /api/auth/register` — registrasi akun baru (`nama`, `email`, `password`)
- `POST /api/auth/login` — login dan mendapatkan `accessToken` + `refreshToken`
- `POST /api/auth/refresh` — memperbarui `accessToken` menggunakan `refreshToken`
- `POST /api/auth/logout` — endpoint logout terautentikasi
- `GET /api/auth/me` — mengambil profil user yang sedang login

### Category Management (`/api/categories`) *(Protected)*
- `GET /api/categories?search=...` — daftar kategori milik user beserta jumlah buku + pencarian
- `GET /api/categories/:id` — detail kategori beserta daftar buku di dalamnya
- `POST /api/categories` — tambah kategori baru (validasi duplikasi per user)
- `PUT /api/categories/:id` — ubah nama kategori
- `DELETE /api/categories/:id` — hapus kategori tanpa menghapus buku terkait

### Digital Library (`/api/books`) *(Protected)*
- `GET /api/books/search-external?q=...` — pencarian metadata buku via Google Books API
- `GET /api/books?search=...&status=...` — daftar buku milik user + filter status baca & pencarian
- `GET /api/books/:id` — detail buku lengkap beserta kategori dan ulasan
- `POST /api/books` — tambah buku baru beserta relasi kategori (`category_ids`)
- `PUT /api/books/:id` — ubah informasi/status buku & sinkronisasi kategori
- `DELETE /api/books/:id` — hapus buku beserta cascade ke data turunannya & `deleted_file_paths`

### Reading Tracker (`/api/reading-sessions`) *(Protected)*
- `GET /api/reading-sessions?search=...&id_book=...` — daftar riwayat membaca + pencarian judul buku/tanggal
- `GET /api/reading-sessions/:id` — detail sesi membaca beserta buku terkait
- `POST /api/reading-sessions` — tambah sesi membaca + sinkronisasi otomatis `halaman_terakhir`, `status_baca`, dan `tanggal_selesai` pada buku
- `PUT /api/reading-sessions/:id` — ubah sesi membaca + hitung ulang progres buku
- `DELETE /api/reading-sessions/:id` — hapus sesi membaca + hitung ulang progres buku

### Reading Journal (`/api/journals`) *(Protected)*
- `GET /api/journals?search=...&id_book=...` — daftar jurnal membaca + pencarian judul/isi catatan
- `GET /api/journals/:id` — detail catatan jurnal beserta buku terkait
- `POST /api/journals` — tambah jurnal baru (kutipan, halaman kutipan, `file_path` lokal)
- `PUT /api/journals/:id` — ubah jurnal + mengembalikan `replaced_file_path` bila lampiran diganti
- `DELETE /api/journals/:id` — hapus jurnal + mengembalikan `deleted_file_path`

### Rating & Review (`/api/reviews`) *(Protected)*
- `GET /api/reviews/unreviewed-books` — daftar buku milik user yang belum memiliki ulasan
- `GET /api/reviews?search=...` — daftar rating & ulasan + pencarian judul buku/isi ulasan
- `GET /api/reviews/:id` — detail rating & ulasan
- `POST /api/reviews` — tambah rating (1–10) & ulasan (*One-to-One* per buku)
- `PUT /api/reviews/:id` — ubah skor rating & ulasan
- `DELETE /api/reviews/:id` — hapus ulasan buku

### Reading Statistics (`/api/statistics`) *(Protected)*
- `GET /api/statistics?period=week|month|year|all` — ringkasan metrik, rata-rata halaman/hari (zero-state safe), tren bulanan, distribusi kategori, dan buku rating tertinggi

---

## 5. Progress Mingguan (Weekly Progress)

Berikut adalah linimasa pengembangan backend **Readoir API** berdasarkan riwayat *git commit*:

### 📅 Minggu 9 – Minggu 10 (12 November – 25 November 2026)
- **Perancangan Arsitektur & Basis Data (SRS)** : Perancangan arsitektur *client-server*, ERD, Relasi Antar Tabel (RAT), dan Kamus Data untuk 7 tabel PostgreSQL (`users`, `books`, `categories`, `book_categories`, `reading_sessions`, `journal_entries`, `reviews`).

### 📅 Minggu 11 (26 November – 2 Desember 2026)
- **Inisiasi Repositori Backend** (`7fb6969`) : Inisialisasi awal repositori `0113_API_Readoir` dan konfigurasi awal `package.json` setelah finalisasi dokumen SRS.

### 📅 Minggu 12 (3 Desember – 9 Desember 2026)
- **Skema Database PostgreSQL** (`df6ce1e`) : Pembuatan `schema.sql` lengkap dengan 7 tabel, *foreign key* `ON DELETE CASCADE`, *composite unique constraint*, dan *index* sesuai Kamus Data SRS.
- **Setup Server Express & Koneksi PostgreSQL** (`584ef26`) : Konfigurasi `db.js` (`pg` Pool), `.env.example`, `.gitignore`, global error handling (`errorMiddleware.js`), dan endpoint `/api/health`.
- **Implementasi Modul Authentication JWT** (`07bc20f`) : Pembuatan `jwt.js`, `authMiddleware.js`, `authController.js`, dan `authRoutes.js` untuk `register`, `login`, `refresh`, `logout`, dan `me`.
- **Dokumentasi Awal Proyek** (`2ed248b`) : Penambahan `README.md` dan pencatatan progres mingguan hingga Minggu 12.

### 📅 Minggu 13 (10 Desember – 16 Desember 2026)
- **Implementasi Modul Category Management & Digital Library** (`bf54d35`, `9273f89`, `b375bd2`) : Pembuatan endpoint CRUDS `categories` (`categoryController.js`, `categoryRoutes.js`), CRUDS `books` beserta relasi `book_categories` dan integrasi proxy **Google Books API** (`bookController.js`, `bookRoutes.js`), serta pemasangan route pada `src/app.js`.
- **Migrasi Lapisan Database ke Sequelize ORM** (`a39b01b`, `400b4ca`) : Migrasi koneksi database dan query dari raw SQL (`pg` Pool) ke **Sequelize ORM**, penambahan 7 model Sequelize (`src/models/`) sesuai Kamus Data SRS, refaktor `authController`, `categoryController`, dan `bookController`.
- **Dokumentasi & Progress Mingguan** (`0c72456`, `4e30cbc`) : Pembaruan `README.md` dan pencatatan progres mingguan.

### 📅 Minggu 14 (17 Desember – 23 Desember 2026)
- **Pembaruan Dokumentasi Migrasi Sequelize** (`4af69ff`) : Pembaruan `README.md` untuk menyesuaikan dokumentasi proyek setelah migrasi ke Sequelize ORM beserta pencatatan progres mingguan.
- **Implementasi Modul Reading Journal** (`c9239df`) : Pembuatan endpoint CRUDS `/api/journals` (`journalController.js`, `journalRoutes.js`) dengan pencarian judul/isi catatan serta pengembalian metadata `replaced_file_path` dan `deleted_file_path` untuk sinkronisasi pembersihan file lokal di aplikasi mobile.
- **Implementasi Modul Rating & Review** (`867c982`) : Pembuatan endpoint CRUDS `/api/reviews` (`reviewController.js`, `reviewRoutes.js`) termasuk `GET /api/reviews/unreviewed-books`, validasi rentang skor 1–10, dan aturan *One-to-One* per buku.
- **Implementasi Modul Reading Tracker** (`3e6f16d`) : Pembuatan endpoint CRUDS `/api/reading-sessions` (`readingSessionController.js`, `readingSessionRoutes.js`) dengan perhitungan ulang progres baca transaksional (`recalculateBookProgress`) untuk sinkronisasi otomatis `halaman_terakhir`, `status_baca`, dan `tanggal_selesai` pada buku.

### 📅 Minggu 15 (24 Desember – 30 Desember 2026)
- **Implementasi Modul Reading Statistics** (`f385645`) : Pembuatan endpoint `GET /api/statistics` (`statisticsController.js`, `statisticsRoutes.js`) dengan filter periode (`week`, `month`, `year`, `all`), perhitungan rata-rata halaman/hari aman *zero-state*, tren bulanan, distribusi kategori, dan daftar buku rating tertinggi.
- **Integrasi Route Modul pada Server & Dokumentasi** (`2acfc6c`, `4c6bdae`) : Pendaftaran route `readingSessionRoutes`, `journalRoutes`, `reviewRoutes`, dan `statisticsRoutes` pada `src/app.js` sehingga seluruh 7 modul REST API aktif, serta pembaruan progres mingguan di `README.md`.
- **Penguatan Validasi Input & Batas Payload API** (`6407d27`) : Penambahan batas payload JSON `1mb` pada `src/app.js`, pengetatan validasi seluruh controller (`authController`, `categoryController`, `bookController` termasuk auto-sinkron status baca & proteksi perubahan total halaman, `readingSessionController` menolak tanggal masa depan & durasi 1–1440 menit, `journalController` validasi tanggal & halaman kutipan, serta `reviewController` batas panjang ulasan).
