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
    │   └── db.js                  # Koneksi Sequelize ke PostgreSQL
    ├── models/                    # 7 model Sequelize sesuai Kamus Data SRS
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
    │   └── categoryController.js
    ├── middlewares/
    │   ├── authMiddleware.js
    │   └── errorMiddleware.js
    ├── routes/
    │   ├── authRoutes.js
    │   ├── bookRoutes.js
    │   └── categoryRoutes.js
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
- **Migrasi Lapisan Database ke Sequelize ORM** (`a39b01b`, `400b4ca`): Migrasi koneksi database dan query dari raw SQL (`pg` Pool) ke **Sequelize ORM**, penambahan 7 model Sequelize (`src/models/`) sesuai Kamus Data SRS, refaktor `authController`, `categoryController`, `bookController`, pembaruan `errorMiddleware` & `/api/health`, serta pembaruan `README.md`.
