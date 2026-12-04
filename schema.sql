-- Readoir Database Schema (PostgreSQL)
-- Mengacu pada SRS Readoir_SRS_0113 Bab 6.1 (ERD, RAT, dan Kamus Data)

-- 1. Tabel Users
CREATE TABLE IF NOT EXISTS users (
    id_user  SERIAL PRIMARY KEY,
    nama     VARCHAR(100) NOT NULL,
    email    VARCHAR(100) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL
);

-- 2. Tabel Books
CREATE TABLE IF NOT EXISTS books (
    id_book          SERIAL PRIMARY KEY,
    judul            VARCHAR(255) NOT NULL,
    penulis          VARCHAR(150) NOT NULL,
    penerbit         VARCHAR(100),
    tahun_terbit     INT,
    jumlah_halaman   INT NOT NULL CHECK (jumlah_halaman > 0),
    bahasa           VARCHAR(50),
    status_baca      VARCHAR(20) NOT NULL CHECK (
        status_baca IN ('Want to Read', 'Currently Reading', 'Completed', 'DNF')
    ),
    cover_url        TEXT,
    tanggal_selesai  DATE,
    halaman_terakhir INT NOT NULL DEFAULT 0 CHECK (halaman_terakhir >= 0),
    id_user          INT NOT NULL REFERENCES users(id_user) ON DELETE CASCADE
);

-- 3. Tabel Categories
CREATE TABLE IF NOT EXISTS categories (
    id_category   SERIAL PRIMARY KEY,
    nama_kategori VARCHAR(100) NOT NULL,
    id_user       INT NOT NULL REFERENCES users(id_user) ON DELETE CASCADE,
    CONSTRAINT uq_categories_nama_user UNIQUE (nama_kategori, id_user)
);

-- 4. Tabel Book_Categories (Many-to-Many: Books <-> Categories)
CREATE TABLE IF NOT EXISTS book_categories (
    id_book_category SERIAL PRIMARY KEY,
    id_book          INT NOT NULL REFERENCES books(id_book) ON DELETE CASCADE,
    id_category      INT NOT NULL REFERENCES categories(id_category) ON DELETE CASCADE,
    CONSTRAINT uq_book_categories_pair UNIQUE (id_book, id_category)
);

-- 5. Tabel Reading_Sessions
CREATE TABLE IF NOT EXISTS reading_sessions (
    id_session            SERIAL PRIMARY KEY,
    tanggal_membaca       DATE NOT NULL,
    halaman_awal          INT NOT NULL CHECK (halaman_awal >= 0),
    halaman_akhir         INT NOT NULL CHECK (halaman_akhir >= halaman_awal),
    jumlah_halaman_dibaca INT NOT NULL CHECK (jumlah_halaman_dibaca >= 0),
    durasi_menit          INT CHECK (durasi_menit IS NULL OR durasi_menit >= 0),
    id_book               INT NOT NULL REFERENCES books(id_book) ON DELETE CASCADE
);

-- 6. Tabel Journal_Entries
CREATE TABLE IF NOT EXISTS journal_entries (
    id_journal      SERIAL PRIMARY KEY,
    judul_jurnal    VARCHAR(200) NOT NULL,
    isi_catatan     TEXT NOT NULL,
    kutipan         TEXT,
    halaman_kutipan INT CHECK (halaman_kutipan IS NULL OR halaman_kutipan > 0),
    file_path       TEXT,
    tanggal_dibuat  DATE NOT NULL DEFAULT CURRENT_DATE,
    id_book         INT NOT NULL REFERENCES books(id_book) ON DELETE CASCADE
);

-- 7. Tabel Reviews (One-to-One: Books <-> Reviews)
CREATE TABLE IF NOT EXISTS reviews (
    id_review      SERIAL PRIMARY KEY,
    rating         INT NOT NULL CHECK (rating BETWEEN 1 AND 10),
    ulasan         TEXT,
    tanggal_ulasan DATE NOT NULL DEFAULT CURRENT_DATE,
    id_book        INT NOT NULL UNIQUE REFERENCES books(id_book) ON DELETE CASCADE
);

-- Indexes untuk optimasi query per user & relasi antar tabel
CREATE INDEX IF NOT EXISTS idx_books_id_user ON books(id_user);
CREATE INDEX IF NOT EXISTS idx_categories_id_user ON categories(id_user);
CREATE INDEX IF NOT EXISTS idx_book_categories_id_book ON book_categories(id_book);
CREATE INDEX IF NOT EXISTS idx_book_categories_id_category ON book_categories(id_category);
CREATE INDEX IF NOT EXISTS idx_reading_sessions_id_book ON reading_sessions(id_book);
CREATE INDEX IF NOT EXISTS idx_reading_sessions_tanggal ON reading_sessions(tanggal_membaca);
CREATE INDEX IF NOT EXISTS idx_journal_entries_id_book ON journal_entries(id_book);
