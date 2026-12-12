const db = require('../config/db');

const VALID_STATUSES = [
  'Want to Read',
  'Currently Reading',
  'Completed',
  'DNF',
];

const parsePositiveInt = (value) => {
  const num = Number(value);
  return Number.isInteger(num) && num > 0 ? num : null;
};

const parseOptionalInt = (value) => {
  if (value === undefined || value === null || value === '') return null;
  const num = Number(value);
  return Number.isInteger(num) ? num : NaN;
};

const trimOrNull = (value) => {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
};

const normalizeCoverUrl = (url) => {
  if (!url) return null;
  return url.replace(/^http:\/\//i, 'https://');
};

const parseCategoryIds = (raw) => {
  if (!Array.isArray(raw)) return null;
  const parsed = raw.map((item) => parsePositiveInt(item));
  if (parsed.some((id) => id === null)) {
    return NaN;
  }
  return [...new Set(parsed)];
};

const validateBookInput = (body, defaultStatus = 'Want to Read') => {
  const judul = trimOrNull(body.judul);
  const penulis = trimOrNull(body.penulis);
  const penerbit = trimOrNull(body.penerbit);
  const bahasa = trimOrNull(body.bahasa);
  const coverUrl = normalizeCoverUrl(trimOrNull(body.cover_url));

  if (!judul) {
    return { error: 'Judul buku wajib diisi' };
  }
  if (judul.length > 255) {
    return { error: 'Judul buku maksimal 255 karakter' };
  }
  if (!penulis) {
    return { error: 'Nama penulis wajib diisi' };
  }
  if (penulis.length > 150) {
    return { error: 'Nama penulis maksimal 150 karakter' };
  }
  if (penerbit && penerbit.length > 100) {
    return { error: 'Nama penerbit maksimal 100 karakter' };
  }
  if (bahasa && bahasa.length > 50) {
    return { error: 'Bahasa maksimal 50 karakter' };
  }

  const tahunTerbit = parseOptionalInt(body.tahun_terbit);
  if (Number.isNaN(tahunTerbit)) {
    return { error: 'Tahun terbit harus berupa angka' };
  }
  if (tahunTerbit !== null && (tahunTerbit < 1000 || tahunTerbit > 9999)) {
    return { error: 'Tahun terbit harus terdiri dari 4 digit yang valid' };
  }

  const jumlahHalaman = Number(body.jumlah_halaman);
  if (!Number.isInteger(jumlahHalaman) || jumlahHalaman <= 0) {
    return { error: 'Jumlah halaman wajib diisi dan harus lebih dari 0' };
  }

  const statusBaca =
    typeof body.status_baca === 'string' && body.status_baca.trim()
      ? body.status_baca.trim()
      : defaultStatus;
  if (!VALID_STATUSES.includes(statusBaca)) {
    return {
      error: `Status baca harus salah satu dari: ${VALID_STATUSES.join(', ')}`,
    };
  }

  const halamanTerakhirRaw =
    body.halaman_terakhir === undefined ||
    body.halaman_terakhir === null ||
    body.halaman_terakhir === ''
      ? 0
      : Number(body.halaman_terakhir);
  if (!Number.isInteger(halamanTerakhirRaw) || halamanTerakhirRaw < 0) {
    return { error: 'Halaman terakhir harus berupa bilangan bulat >= 0' };
  }
  if (halamanTerakhirRaw > jumlahHalaman) {
    return {
      error: 'Halaman terakhir tidak boleh melebihi jumlah halaman buku',
    };
  }

  let categoryIds = undefined;
  if (body.category_ids !== undefined) {
    const parsedIds = parseCategoryIds(body.category_ids);
    if (parsedIds === null || Number.isNaN(parsedIds)) {
      return { error: 'category_ids harus berupa array ID kategori yang valid' };
    }
    categoryIds = parsedIds;
  }

  return {
    data: {
      judul,
      penulis,
      penerbit,
      tahun_terbit: tahunTerbit,
      jumlah_halaman: jumlahHalaman,
      bahasa,
      status_baca: statusBaca,
      cover_url: coverUrl,
      halaman_terakhir: halamanTerakhirRaw,
      category_ids: categoryIds,
    },
  };
};

const fetchBookByIdWithRelations = async (queryable, idBook, idUser) => {
  const result = await queryable.query(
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
       b.id_user,
       CASE
         WHEN b.jumlah_halaman > 0
         THEN LEAST(100, ROUND((b.halaman_terakhir::numeric / b.jumlah_halaman) * 100)::int)
         ELSE 0
       END AS persentase_progres,
       COALESCE(
         json_agg(
           json_build_object(
             'id_category', c.id_category,
             'nama_kategori', c.nama_kategori
           )
           ORDER BY c.nama_kategori
         ) FILTER (WHERE c.id_category IS NOT NULL),
         '[]'
       ) AS categories
     FROM books b
     LEFT JOIN book_categories bc ON b.id_book = bc.id_book
     LEFT JOIN categories c ON bc.id_category = c.id_category
     WHERE b.id_book = $1 AND b.id_user = $2
     GROUP BY b.id_book`,
    [idBook, idUser]
  );

  return result.rows[0] || null;
};

const syncBookCategories = async (client, idBook, idUser, categoryIds) => {
  await client.query('DELETE FROM book_categories WHERE id_book = $1', [idBook]);

  if (!categoryIds || categoryIds.length === 0) return;

  const ownedCategories = await client.query(
    `SELECT id_category
     FROM categories
     WHERE id_user = $1 AND id_category = ANY($2::int[])`,
    [idUser, categoryIds]
  );

  if (ownedCategories.rows.length !== categoryIds.length) {
    const err = new Error('Terdapat kategori yang tidak ditemukan atau bukan milik akun ini');
    err.statusCode = 400;
    throw err;
  }

  for (const idCategory of categoryIds) {
    await client.query(
      `INSERT INTO book_categories (id_book, id_category)
       VALUES ($1, $2)
       ON CONFLICT (id_book, id_category) DO NOTHING`,
      [idBook, idCategory]
    );
  }
};

const searchGoogleBooks = async (req, res, next) => {
  try {
    const query = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    if (!query) {
      return res.status(400).json({
        success: false,
        message: 'Kata kunci pencarian (q) wajib diisi',
      });
    }

    const url = new URL('https://www.googleapis.com/books/v1/volumes');
    url.searchParams.set('q', query);
    url.searchParams.set('maxResults', '15');
    if (process.env.GOOGLE_BOOKS_API_KEY) {
      url.searchParams.set('key', process.env.GOOGLE_BOOKS_API_KEY);
    }

    let response;
    try {
      response = await fetch(url.toString());
    } catch (fetchErr) {
      return res.status(502).json({
        success: false,
        message: 'Gagal menghubungi layanan Google Books API',
      });
    }

    if (!response.ok) {
      return res.status(502).json({
        success: false,
        message: `Google Books API mengembalikan status ${response.status}`,
      });
    }

    const payload = await response.json();
    const items = Array.isArray(payload.items) ? payload.items : [];

    const books = items.map((item) => {
      const info = item.volumeInfo || {};
      const yearMatch =
        typeof info.publishedDate === 'string'
          ? info.publishedDate.match(/\b(\d{4})\b/)
          : null;
      const tahunTerbit = yearMatch ? Number(yearMatch[1]) : null;
      const pageCount =
        Number.isInteger(info.pageCount) && info.pageCount > 0
          ? info.pageCount
          : null;
      const rawCover =
        info.imageLinks?.thumbnail || info.imageLinks?.smallThumbnail || null;

      return {
        google_book_id: item.id || null,
        judul: info.title || '',
        penulis:
          Array.isArray(info.authors) && info.authors.length > 0
            ? info.authors.join(', ')
            : 'Tidak diketahui',
        penerbit: info.publisher || null,
        tahun_terbit: tahunTerbit,
        jumlah_halaman: pageCount,
        bahasa: info.language || null,
        cover_url: normalizeCoverUrl(rawCover),
      };
    });

    return res.status(200).json({
      success: true,
      data: books,
    });
  } catch (err) {
    return next(err);
  }
};

const getBooks = async (req, res, next) => {
  try {
    const search =
      typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const status =
      typeof req.query.status === 'string' ? req.query.status.trim() : '';

    const params = [req.user.id_user];
    const conditions = ['b.id_user = $1'];

    if (status && status.toLowerCase() !== 'all') {
      if (!VALID_STATUSES.includes(status)) {
        return res.status(400).json({
          success: false,
          message: `Filter status harus salah satu dari: ${VALID_STATUSES.join(', ')}`,
        });
      }
      params.push(status);
      conditions.push(`b.status_baca = $${params.length}`);
    }

    if (search) {
      params.push(`%${search}%`);
      conditions.push(
        `(b.judul ILIKE $${params.length} OR b.penulis ILIKE $${params.length})`
      );
    }

    const result = await db.query(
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
         b.id_user,
         CASE
           WHEN b.jumlah_halaman > 0
           THEN LEAST(100, ROUND((b.halaman_terakhir::numeric / b.jumlah_halaman) * 100)::int)
           ELSE 0
         END AS persentase_progres,
         COALESCE(
           json_agg(
             json_build_object(
               'id_category', c.id_category,
               'nama_kategori', c.nama_kategori
             )
             ORDER BY c.nama_kategori
           ) FILTER (WHERE c.id_category IS NOT NULL),
           '[]'
         ) AS categories
       FROM books b
       LEFT JOIN book_categories bc ON b.id_book = bc.id_book
       LEFT JOIN categories c ON bc.id_category = c.id_category
       WHERE ${conditions.join(' AND ')}
       GROUP BY b.id_book
       ORDER BY b.id_book DESC`,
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

const getBookById = async (req, res, next) => {
  try {
    const idBook = parsePositiveInt(req.params.id);
    if (!idBook) {
      return res.status(400).json({
        success: false,
        message: 'ID buku tidak valid',
      });
    }

    const book = await fetchBookByIdWithRelations(db, idBook, req.user.id_user);
    if (!book) {
      return res.status(404).json({
        success: false,
        message: 'Buku tidak ditemukan',
      });
    }

    const reviewResult = await db.query(
      `SELECT
         id_review,
         rating,
         ulasan,
         TO_CHAR(tanggal_ulasan, 'YYYY-MM-DD') AS tanggal_ulasan,
         id_book
       FROM reviews
       WHERE id_book = $1`,
      [idBook]
    );

    return res.status(200).json({
      success: true,
      data: {
        ...book,
        review: reviewResult.rows[0] || null,
      },
    });
  } catch (err) {
    return next(err);
  }
};

const createBook = async (req, res, next) => {
  const validation = validateBookInput(req.body);
  if (validation.error) {
    return res.status(400).json({
      success: false,
      message: validation.error,
    });
  }

  const input = validation.data;
  const client = await db.getClient();

  try {
    await client.query('BEGIN');

    const insertResult = await client.query(
      `INSERT INTO books (
         judul,
         penulis,
         penerbit,
         tahun_terbit,
         jumlah_halaman,
         bahasa,
         status_baca,
         cover_url,
         tanggal_selesai,
         halaman_terakhir,
         id_user
       )
       VALUES (
         $1, $2, $3, $4, $5, $6, $7::varchar, $8,
         CASE WHEN $7::varchar = 'Completed' THEN CURRENT_DATE ELSE NULL END,
         $9, $10
       )
       RETURNING id_book`,
      [
        input.judul,
        input.penulis,
        input.penerbit,
        input.tahun_terbit,
        input.jumlah_halaman,
        input.bahasa,
        input.status_baca,
        input.cover_url,
        input.halaman_terakhir,
        req.user.id_user,
      ]
    );

    const newBookId = insertResult.rows[0].id_book;

    if (input.category_ids !== undefined) {
      await syncBookCategories(client, newBookId, req.user.id_user, input.category_ids);
    }

    await client.query('COMMIT');

    const createdBook = await fetchBookByIdWithRelations(
      db,
      newBookId,
      req.user.id_user
    );

    return res.status(201).json({
      success: true,
      message: 'Buku berhasil ditambahkan',
      data: createdBook,
    });
  } catch (err) {
    await client.query('ROLLBACK');
    return next(err);
  } finally {
    client.release();
  }
};

const updateBook = async (req, res, next) => {
  const idBook = parsePositiveInt(req.params.id);
  if (!idBook) {
    return res.status(400).json({
      success: false,
      message: 'ID buku tidak valid',
    });
  }

  const validation = validateBookInput(req.body);
  if (validation.error) {
    return res.status(400).json({
      success: false,
      message: validation.error,
    });
  }

  const input = validation.data;
  const client = await db.getClient();

  try {
    await client.query('BEGIN');

    const existingResult = await client.query(
      `SELECT id_book
       FROM books
       WHERE id_book = $1 AND id_user = $2`,
      [idBook, req.user.id_user]
    );

    if (existingResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: 'Buku tidak ditemukan',
      });
    }

    await client.query(
      `UPDATE books
       SET
         judul = $1,
         penulis = $2,
         penerbit = $3,
         tahun_terbit = $4,
         jumlah_halaman = $5,
         bahasa = $6,
         status_baca = $7::varchar,
         cover_url = $8,
         tanggal_selesai = CASE
           WHEN $7::varchar <> 'Completed' THEN NULL
           WHEN status_baca = 'Completed' AND tanggal_selesai IS NOT NULL THEN tanggal_selesai
           ELSE CURRENT_DATE
         END,
         halaman_terakhir = $9
       WHERE id_book = $10 AND id_user = $11`,
      [
        input.judul,
        input.penulis,
        input.penerbit,
        input.tahun_terbit,
        input.jumlah_halaman,
        input.bahasa,
        input.status_baca,
        input.cover_url,
        input.halaman_terakhir,
        idBook,
        req.user.id_user,
      ]
    );

    if (input.category_ids !== undefined) {
      await syncBookCategories(client, idBook, req.user.id_user, input.category_ids);
    }

    await client.query('COMMIT');

    const updatedBook = await fetchBookByIdWithRelations(
      db,
      idBook,
      req.user.id_user
    );

    return res.status(200).json({
      success: true,
      message: 'Data buku berhasil diperbarui',
      data: updatedBook,
    });
  } catch (err) {
    await client.query('ROLLBACK');
    return next(err);
  } finally {
    client.release();
  }
};

const deleteBook = async (req, res, next) => {
  const idBook = parsePositiveInt(req.params.id);
  if (!idBook) {
    return res.status(400).json({
      success: false,
      message: 'ID buku tidak valid',
    });
  }

  const client = await db.getClient();
  try {
    await client.query('BEGIN');

    const filesResult = await client.query(
      `SELECT j.file_path
       FROM journal_entries j
       INNER JOIN books b ON j.id_book = b.id_book
       WHERE b.id_book = $1 AND b.id_user = $2 AND j.file_path IS NOT NULL`,
      [idBook, req.user.id_user]
    );

    const deleteResult = await client.query(
      `DELETE FROM books
       WHERE id_book = $1 AND id_user = $2
       RETURNING id_book, judul`,
      [idBook, req.user.id_user]
    );

    if (deleteResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: 'Buku tidak ditemukan',
      });
    }

    await client.query('COMMIT');

    return res.status(200).json({
      success: true,
      message: 'Buku berhasil dihapus',
      data: {
        ...deleteResult.rows[0],
        deleted_file_paths: filesResult.rows.map((r) => r.file_path),
      },
    });
  } catch (err) {
    await client.query('ROLLBACK');
    return next(err);
  } finally {
    client.release();
  }
};

module.exports = {
  searchGoogleBooks,
  getBooks,
  getBookById,
  createBook,
  updateBook,
  deleteBook,
};
