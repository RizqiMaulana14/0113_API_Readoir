# Readoir REST API (`0113_API_Readoir`)

Backend layanan REST API untuk aplikasi Android **Readoir** (*Personal Digital Library, Reading Tracker, Reading Journal & Statistics*) yang dibangun menggunakan **Node.js**, **Express.js**, dan **PostgreSQL Cloud**.

---

## 1. Teknologi
- **Runtime & Framework**: Node.js & Express.js
- **Database**: PostgreSQL Cloud (`pg` Pool)
- **Autentikasi & Keamanan**: `jsonwebtoken` (JWT Access Token & Refresh Token), `bcryptjs`, `cors`, `dotenv`
- **Repositori Mobile**: [`0113_Readoir`](https://github.com/RizqiMaulana14/0113_Readoir)

---

## 2. Cara Menjalankan Lokal
1. Salin file `.env.example` menjadi `.env` lalu sesuaikan nilainya:
   - `DATABASE_URL` (connection string PostgreSQL Cloud)
   - `JWT_ACCESS_SECRET` & `JWT_REFRESH_SECRET`
2. Jalankan isi `schema.sql` pada database PostgreSQL untuk membuat 7 tabel utama (`users`, `books`, `categories`, `book_categories`, `reading_sessions`, `journal_entries`, `reviews`).
3. Install dependencies dan jalankan server:
   ```bash
   npm install
   npm run dev
   ```
4. Cek kesehatan server di `GET http://localhost:3000/api/health`.

---

## 3. Daftar Endpoint (Tersedia Saat Ini)
- `GET /` & `GET /api/health` — cek status server dan koneksi database
- `POST /api/auth/register` — registrasi akun baru (`nama`, `email`, `password`)
- `POST /api/auth/login` — login dan mendapatkan `accessToken` + `refreshToken`
- `POST /api/auth/refresh` — memperbarui `accessToken` menggunakan `refreshToken`
- `POST /api/auth/logout` — endpoint logout terautentikasi
- `GET /api/auth/me` — mengambil profil user yang sedang login

---
