const { Op } = require('sequelize');
const { JournalEntry, Book } = require('../models');

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const HAS_ALNUM_REGEX = /[\p{L}\p{N}]/u;

const isValidDateString = (value) => {
  if (typeof value !== 'string' || !DATE_REGEX.test(value.trim())) return false;
  const date = new Date(`${value.trim()}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value.trim();
};

const parsePositiveInt = (value) => {
  const num = Number(value);
  return Number.isInteger(num) && num > 0 ? num : null;
};

const trimOrNull = (value) => {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
};

const getTodayLocalString = () => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const BOOK_SUMMARY_ATTRIBUTES = [
  'id_book',
  'judul',
  'penulis',
  'jumlah_halaman',
  'cover_url',
  'status_baca',
];

const validateJournalInput = (body, requireBookId = true) => {
  let idBook = null;
  if (body.id_book !== undefined || requireBookId) {
    idBook = parsePositiveInt(body.id_book);
    if (!idBook) {
      return { error: 'Buku terkait wajib dipilih' };
    }
  }

  const judulJurnal = trimOrNull(body.judul_jurnal);
  if (!judulJurnal) {
    return { error: 'Judul jurnal wajib diisi' };
  }
  if (judulJurnal.length < 2 || !HAS_ALNUM_REGEX.test(judulJurnal)) {
    return { error: 'Judul jurnal minimal 2 karakter dan mengandung huruf atau angka' };
  }
  if (judulJurnal.length > 200) {
    return { error: 'Judul jurnal maksimal 200 karakter' };
  }

  const isiCatatan = trimOrNull(body.isi_catatan);
  if (!isiCatatan) {
    return { error: 'Isi catatan jurnal wajib diisi' };
  }
  if (isiCatatan.length < 2) {
    return { error: 'Isi catatan jurnal minimal 2 karakter' };
  }
  if (isiCatatan.length > 10000) {
    return { error: 'Isi catatan jurnal maksimal 10.000 karakter' };
  }

  const kutipan = trimOrNull(body.kutipan);
  const filePath = trimOrNull(body.file_path);

  let halamanKutipan = null;
  if (
    body.halaman_kutipan !== undefined &&
    body.halaman_kutipan !== null &&
    body.halaman_kutipan !== ''
  ) {
    if (!kutipan) {
      return { error: 'Isi teks kutipan terlebih dahulu jika ingin menyertakan nomor halaman kutipan' };
    }
    const parsedPage = Number(body.halaman_kutipan);
    if (!Number.isInteger(parsedPage) || parsedPage <= 0) {
      return { error: 'Nomor halaman kutipan harus berupa angka bulat positif (> 0)' };
    }
    halamanKutipan = parsedPage;
  }

  let tanggalDibuat = undefined;
  if (typeof body.tanggal_dibuat === 'string' && body.tanggal_dibuat.trim()) {
    const rawDate = body.tanggal_dibuat.trim();
    if (!isValidDateString(rawDate)) {
      return { error: 'Format tanggal dibuat harus YYYY-MM-DD yang valid' };
    }
    if (rawDate > getTodayLocalString()) {
      return { error: 'Tanggal dibuat tidak boleh melebihi hari ini' };
    }
    tanggalDibuat = rawDate;
  }

  return {
    data: {
      id_book: idBook,
      judul_jurnal: judulJurnal,
      isi_catatan: isiCatatan,
      kutipan,
      halaman_kutipan: halamanKutipan,
      file_path: filePath,
      tanggal_dibuat: tanggalDibuat,
    },
  };
};

const fetchJournalByIdForUser = async (idJournal, idUser) => {
  return JournalEntry.findOne({
    where: { id_journal: idJournal },
    include: [
      {
        model: Book,
        as: 'book',
        where: { id_user: idUser },
        required: true,
        attributes: BOOK_SUMMARY_ATTRIBUTES,
      },
    ],
  });
};

const getJournals = async (req, res, next) => {
  try {
    const search =
      typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const filterBookId =
      req.query.id_book !== undefined
        ? parsePositiveInt(req.query.id_book)
        : null;

    if (req.query.id_book !== undefined && !filterBookId) {
      return res.status(400).json({
        success: false,
        message: 'Parameter id_book tidak valid',
      });
    }

    const where = {};
    if (filterBookId) {
      where.id_book = filterBookId;
    }

    if (search) {
      where[Op.or] = [
        { judul_jurnal: { [Op.iLike]: `%${search}%` } },
        { isi_catatan: { [Op.iLike]: `%${search}%` } },
      ];
    }

    const journals = await JournalEntry.findAll({
      where,
      include: [
        {
          model: Book,
          as: 'book',
          where: { id_user: req.user.id_user },
          required: true,
          attributes: BOOK_SUMMARY_ATTRIBUTES,
        },
      ],
      order: [
        ['tanggal_dibuat', 'DESC'],
        ['id_journal', 'DESC'],
      ],
    });

    return res.status(200).json({
      success: true,
      data: journals.map((j) => j.toJSON()),
    });
  } catch (err) {
    return next(err);
  }
};

const getJournalById = async (req, res, next) => {
  try {
    const idJournal = parsePositiveInt(req.params.id);
    if (!idJournal) {
      return res.status(400).json({
        success: false,
        message: 'ID jurnal tidak valid',
      });
    }

    const journal = await fetchJournalByIdForUser(idJournal, req.user.id_user);
    if (!journal) {
      return res.status(404).json({
        success: false,
        message: 'Jurnal tidak ditemukan',
      });
    }

    return res.status(200).json({
      success: true,
      data: journal.toJSON(),
    });
  } catch (err) {
    return next(err);
  }
};

const createJournal = async (req, res, next) => {
  try {
    const validation = validateJournalInput(req.body, true);
    if (validation.error) {
      return res.status(400).json({
        success: false,
        message: validation.error,
      });
    }

    const input = validation.data;
    const book = await Book.findOne({
      where: { id_book: input.id_book, id_user: req.user.id_user },
    });

    if (!book) {
      return res.status(404).json({
        success: false,
        message: 'Buku terkait tidak ditemukan pada koleksi akun ini',
      });
    }

    if (
      input.halaman_kutipan !== null &&
      input.halaman_kutipan > book.jumlah_halaman
    ) {
      return res.status(400).json({
        success: false,
        message: `Nomor halaman kutipan tidak boleh melebihi total halaman buku (${book.jumlah_halaman})`,
      });
    }

    const created = await JournalEntry.create({
      judul_jurnal: input.judul_jurnal,
      isi_catatan: input.isi_catatan,
      kutipan: input.kutipan,
      halaman_kutipan: input.halaman_kutipan,
      file_path: input.file_path,
      tanggal_dibuat: input.tanggal_dibuat || getTodayLocalString(),
      id_book: input.id_book,
    });

    const fullJournal = await fetchJournalByIdForUser(
      created.id_journal,
      req.user.id_user
    );

    return res.status(201).json({
      success: true,
      message: 'Jurnal berhasil disimpan',
      data: fullJournal.toJSON(),
    });
  } catch (err) {
    return next(err);
  }
};

const updateJournal = async (req, res, next) => {
  try {
    const idJournal = parsePositiveInt(req.params.id);
    if (!idJournal) {
      return res.status(400).json({
        success: false,
        message: 'ID jurnal tidak valid',
      });
    }

    const validation = validateJournalInput(req.body, false);
    if (validation.error) {
      return res.status(400).json({
        success: false,
        message: validation.error,
      });
    }

    const input = validation.data;
    const existing = await JournalEntry.findOne({
      where: { id_journal: idJournal },
      include: [
        {
          model: Book,
          as: 'book',
          where: { id_user: req.user.id_user },
          required: true,
        },
      ],
    });

    if (!existing) {
      return res.status(404).json({
        success: false,
        message: 'Jurnal tidak ditemukan',
      });
    }

    const targetBookId = input.id_book || existing.id_book;
    const targetBook =
      targetBookId === existing.book.id_book
        ? existing.book
        : await Book.findOne({
            where: { id_book: targetBookId, id_user: req.user.id_user },
          });

    if (!targetBook) {
      return res.status(404).json({
        success: false,
        message: 'Buku tujuan tidak ditemukan pada koleksi akun ini',
      });
    }

    if (
      input.halaman_kutipan !== null &&
      input.halaman_kutipan > targetBook.jumlah_halaman
    ) {
      return res.status(400).json({
        success: false,
        message: `Nomor halaman kutipan tidak boleh melebihi total halaman buku (${targetBook.jumlah_halaman})`,
      });
    }

    const oldFilePath = existing.file_path;
    const nextFilePath =
      req.body.file_path !== undefined ? input.file_path : existing.file_path;

    await existing.update({
      judul_jurnal: input.judul_jurnal,
      isi_catatan: input.isi_catatan,
      kutipan: input.kutipan,
      halaman_kutipan: input.halaman_kutipan,
      file_path: nextFilePath,
      id_book: targetBookId,
    });

    const updated = await fetchJournalByIdForUser(idJournal, req.user.id_user);

    return res.status(200).json({
      success: true,
      message: 'Jurnal berhasil diperbarui',
      data: updated.toJSON(),
      replaced_file_path:
        oldFilePath && oldFilePath !== nextFilePath ? oldFilePath : null,
    });
  } catch (err) {
    return next(err);
  }
};

const deleteJournal = async (req, res, next) => {
  try {
    const idJournal = parsePositiveInt(req.params.id);
    if (!idJournal) {
      return res.status(400).json({
        success: false,
        message: 'ID jurnal tidak valid',
      });
    }

    const existing = await JournalEntry.findOne({
      where: { id_journal: idJournal },
      include: [
        {
          model: Book,
          as: 'book',
          where: { id_user: req.user.id_user },
          required: true,
          attributes: ['id_book'],
        },
      ],
    });

    if (!existing) {
      return res.status(404).json({
        success: false,
        message: 'Jurnal tidak ditemukan',
      });
    }

    const deletedFilePath = existing.file_path || null;
    await existing.destroy();

    return res.status(200).json({
      success: true,
      message: 'Jurnal berhasil dihapus',
      data: {
        id_journal: idJournal,
        deleted_file_path: deletedFilePath,
      },
    });
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  getJournals,
  getJournalById,
  createJournal,
  updateJournal,
  deleteJournal,
};
