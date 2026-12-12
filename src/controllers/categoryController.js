const db = require('../config/db');

const parsePositiveInt = (value) => {
  const num = Number(value);
  return Number.isInteger(num) && num > 0 ? num : null;
};

const getCategories = async (req, res, next) => {
  try {
    const search =
      typeof req.query.search === 'string' ? req.query.search.trim() : '';

    const params = [req.user.id_user];
    let whereClause = 'c.id_user = $1';

    if (search) {
      params.push(`%${search}%`);
      whereClause += ` AND c.nama_kategori ILIKE $${params.length}`;
    }

    const result = await db.query(
      `SELECT
         c.id_category,
         c.nama_kategori,
         c.id_user,
         COUNT(bc.id_book)::int AS jumlah_buku
       FROM categories c
       LEFT JOIN book_categories bc ON c.id_category = bc.id_category
       WHERE ${whereClause}
       GROUP BY c.id_category, c.nama_kategori, c.id_user
       ORDER BY LOWER(c.nama_kategori) ASC`,
      params
    );

    return res.status(200).json({
      success: true,
      data: result.rows,
    });
  } catch (err) {
    return next(err);
  }
};

const getCategoryById = async (req, res, next) => {
  try {
    const idCategory = parsePositiveInt(req.params.id);
    if (!idCategory) {
      return res.status(400).json({
        success: false,
        message: 'ID kategori tidak valid',
      });
    }

    const categoryResult = await db.query(
      `SELECT id_category, nama_kategori, id_user
       FROM categories
       WHERE id_category = $1 AND id_user = $2`,
      [idCategory, req.user.id_user]
    );

    if (categoryResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Kategori tidak ditemukan',
      });
    }

    const booksResult = await db.query(
      `SELECT
         b.id_book,
         b.judul,
         b.penulis,
         b.penerbit,
         b.tahun_terbit,
         b.jumlah_halaman,
         b.bahasa,
         b.status_baca,
         b.cover_url,
         TO_CHAR(b.tanggal_selesai, 'YYYY-MM-DD') AS tanggal_selesai,
         b.halaman_terakhir,
         b.id_user
       FROM books b
       INNER JOIN book_categories bc ON b.id_book = bc.id_book
       WHERE bc.id_category = $1 AND b.id_user = $2
       ORDER BY b.id_book DESC`,
      [idCategory, req.user.id_user]
    );

    return res.status(200).json({
      success: true,
      data: {
        ...categoryResult.rows[0],
        books: booksResult.rows,
      },
    });
  } catch (err) {
    return next(err);
  }
};

const createCategory = async (req, res, next) => {
  try {
    const namaKategori =
      typeof req.body.nama_kategori === 'string'
        ? req.body.nama_kategori.trim()
        : '';

    if (!namaKategori) {
      return res.status(400).json({
        success: false,
        message: 'Nama kategori wajib diisi',
      });
    }

    if (namaKategori.length > 100) {
      return res.status(400).json({
        success: false,
        message: 'Nama kategori maksimal 100 karakter',
      });
    }

    const duplicate = await db.query(
      `SELECT id_category
       FROM categories
       WHERE id_user = $1 AND LOWER(nama_kategori) = LOWER($2)`,
      [req.user.id_user, namaKategori]
    );

    if (duplicate.rows.length > 0) {
      return res.status(409).json({
        success: false,
        message: 'Nama kategori sudah ada',
      });
    }

    const result = await db.query(
      `INSERT INTO categories (nama_kategori, id_user)
       VALUES ($1, $2)
       RETURNING id_category, nama_kategori, id_user`,
      [namaKategori, req.user.id_user]
    );

    return res.status(201).json({
      success: true,
      message: 'Kategori berhasil ditambahkan',
      data: {
        ...result.rows[0],
        jumlah_buku: 0,
      },
    });
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({
        success: false,
        message: 'Nama kategori sudah ada',
      });
    }
    return next(err);
  }
};

const updateCategory = async (req, res, next) => {
  try {
    const idCategory = parsePositiveInt(req.params.id);
    if (!idCategory) {
      return res.status(400).json({
        success: false,
        message: 'ID kategori tidak valid',
      });
    }

    const namaKategori =
      typeof req.body.nama_kategori === 'string'
        ? req.body.nama_kategori.trim()
        : '';

    if (!namaKategori) {
      return res.status(400).json({
        success: false,
        message: 'Nama kategori wajib diisi',
      });
    }

    if (namaKategori.length > 100) {
      return res.status(400).json({
        success: false,
        message: 'Nama kategori maksimal 100 karakter',
      });
    }

    const existing = await db.query(
      `SELECT id_category
       FROM categories
       WHERE id_category = $1 AND id_user = $2`,
      [idCategory, req.user.id_user]
    );

    if (existing.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Kategori tidak ditemukan',
      });
    }

    const duplicate = await db.query(
      `SELECT id_category
       FROM categories
       WHERE id_user = $1 AND LOWER(nama_kategori) = LOWER($2) AND id_category <> $3`,
      [req.user.id_user, namaKategori, idCategory]
    );

    if (duplicate.rows.length > 0) {
      return res.status(409).json({
        success: false,
        message: 'Nama kategori sudah ada',
      });
    }

    const result = await db.query(
      `UPDATE categories
       SET nama_kategori = $1
       WHERE id_category = $2 AND id_user = $3
       RETURNING id_category, nama_kategori, id_user`,
      [namaKategori, idCategory, req.user.id_user]
    );

    return res.status(200).json({
      success: true,
      message: 'Kategori berhasil diperbarui',
      data: result.rows[0],
    });
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({
        success: false,
        message: 'Nama kategori sudah ada',
      });
    }
    return next(err);
  }
};

const deleteCategory = async (req, res, next) => {
  try {
    const idCategory = parsePositiveInt(req.params.id);
    if (!idCategory) {
      return res.status(400).json({
        success: false,
        message: 'ID kategori tidak valid',
      });
    }

    const result = await db.query(
      `DELETE FROM categories
       WHERE id_category = $1 AND id_user = $2
       RETURNING id_category, nama_kategori`,
      [idCategory, req.user.id_user]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Kategori tidak ditemukan',
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Kategori berhasil dihapus',
      data: result.rows[0],
    });
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  getCategories,
  getCategoryById,
  createCategory,
  updateCategory,
  deleteCategory,
};
