const { Op } = require('sequelize');
const { Review, Book } = require('../models');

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
  'cover_url',
  'status_baca',
  'jumlah_halaman',
  'halaman_terakhir',
];

const validateRating = (rawRating) => {
  const rating = Number(rawRating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 10) {
    return null;
  }
  return rating;
};

const fetchReviewByIdForUser = async (idReview, idUser) => {
  return Review.findOne({
    where: { id_review: idReview },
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

const getUnreviewedBooks = async (req, res, next) => {
  try {
    const books = await Book.findAll({
      where: { id_user: req.user.id_user },
      attributes: BOOK_SUMMARY_ATTRIBUTES,
      include: [
        {
          model: Review,
          as: 'review',
          attributes: ['id_review'],
          required: false,
        },
      ],
      order: [['judul', 'ASC']],
    });

    const unreviewed = books
      .filter((b) => !b.review)
      .map((b) => {
        const json = b.toJSON();
        delete json.review;
        return json;
      });

    return res.status(200).json({
      success: true,
      data: unreviewed,
    });
  } catch (err) {
    return next(err);
  }
};

const getReviews = async (req, res, next) => {
  try {
    const search =
      typeof req.query.search === 'string' ? req.query.search.trim() : '';

    const where = {};
    if (search) {
      where[Op.or] = [
        { '$book.judul$': { [Op.iLike]: `%${search}%` } },
        { ulasan: { [Op.iLike]: `%${search}%` } },
      ];
    }

    const reviews = await Review.findAll({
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
        ['tanggal_ulasan', 'DESC'],
        ['id_review', 'DESC'],
      ],
    });

    return res.status(200).json({
      success: true,
      data: reviews.map((r) => r.toJSON()),
    });
  } catch (err) {
    return next(err);
  }
};

const getReviewById = async (req, res, next) => {
  try {
    const idReview = parsePositiveInt(req.params.id);
    if (!idReview) {
      return res.status(400).json({
        success: false,
        message: 'ID ulasan tidak valid',
      });
    }

    const review = await fetchReviewByIdForUser(idReview, req.user.id_user);
    if (!review) {
      return res.status(404).json({
        success: false,
        message: 'Ulasan tidak ditemukan',
      });
    }

    return res.status(200).json({
      success: true,
      data: review.toJSON(),
    });
  } catch (err) {
    return next(err);
  }
};

const createReview = async (req, res, next) => {
  try {
    const idBook = parsePositiveInt(req.body.id_book);
    if (!idBook) {
      return res.status(400).json({
        success: false,
        message: 'Buku wajib dipilih',
      });
    }

    const rating = validateRating(req.body.rating);
    if (rating === null) {
      return res.status(400).json({
        success: false,
        message: 'Skor rating wajib berupa angka bulat dalam rentang 1 hingga 10',
      });
    }

    const ulasan = trimOrNull(req.body.ulasan);
    if (ulasan && ulasan.length > 5000) {
      return res.status(400).json({
        success: false,
        message: 'Teks ulasan maksimal 5.000 karakter',
      });
    }

    const book = await Book.findOne({
      where: { id_book: idBook, id_user: req.user.id_user },
    });
    if (!book) {
      return res.status(404).json({
        success: false,
        message: 'Buku tidak ditemukan pada koleksi akun ini',
      });
    }

    const existing = await Review.findOne({
      where: { id_book: idBook },
      attributes: ['id_review'],
    });
    if (existing) {
      return res.status(409).json({
        success: false,
        message: 'Buku ini sudah memiliki rating dan ulasan',
      });
    }

    const created = await Review.create({
      rating,
      ulasan,
      tanggal_ulasan: getTodayLocalString(),
      id_book: idBook,
    });

    const fullReview = await fetchReviewByIdForUser(
      created.id_review,
      req.user.id_user
    );

    return res.status(201).json({
      success: true,
      message: 'Rating dan ulasan berhasil disimpan',
      data: fullReview.toJSON(),
    });
  } catch (err) {
    if (
      err.name === 'SequelizeUniqueConstraintError' ||
      (err.parent && err.parent.code === '23505')
    ) {
      return res.status(409).json({
        success: false,
        message: 'Buku ini sudah memiliki rating dan ulasan',
      });
    }
    return next(err);
  }
};

const updateReview = async (req, res, next) => {
  try {
    const idReview = parsePositiveInt(req.params.id);
    if (!idReview) {
      return res.status(400).json({
        success: false,
        message: 'ID ulasan tidak valid',
      });
    }

    const rating = validateRating(req.body.rating);
    if (rating === null) {
      return res.status(400).json({
        success: false,
        message: 'Skor rating wajib berupa angka bulat dalam rentang 1 hingga 10',
      });
    }

    const ulasan = trimOrNull(req.body.ulasan);
    if (ulasan && ulasan.length > 5000) {
      return res.status(400).json({
        success: false,
        message: 'Teks ulasan maksimal 5.000 karakter',
      });
    }

    const existing = await fetchReviewByIdForUser(idReview, req.user.id_user);
    if (!existing) {
      return res.status(404).json({
        success: false,
        message: 'Ulasan tidak ditemukan',
      });
    }

    await existing.update({
      rating,
      ulasan,
    });

    const updated = await fetchReviewByIdForUser(idReview, req.user.id_user);

    return res.status(200).json({
      success: true,
      message: 'Ulasan berhasil diperbarui',
      data: updated.toJSON(),
    });
  } catch (err) {
    return next(err);
  }
};

const deleteReview = async (req, res, next) => {
  try {
    const idReview = parsePositiveInt(req.params.id);
    if (!idReview) {
      return res.status(400).json({
        success: false,
        message: 'ID ulasan tidak valid',
      });
    }

    const existing = await fetchReviewByIdForUser(idReview, req.user.id_user);
    if (!existing) {
      return res.status(404).json({
        success: false,
        message: 'Ulasan tidak ditemukan',
      });
    }

    const idBook = existing.id_book;
    await existing.destroy();

    return res.status(200).json({
      success: true,
      message: 'Ulasan berhasil dihapus',
      data: {
        id_review: idReview,
        id_book: idBook,
      },
    });
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  getUnreviewedBooks,
  getReviews,
  getReviewById,
  createReview,
  updateReview,
  deleteReview,
};
