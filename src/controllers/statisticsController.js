const { Op } = require('sequelize');
const { Book, Category, ReadingSession, Review } = require('../models');

const MONTH_NAMES_ID = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

const formatDateLocal = (date) => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const normalizePeriod = (rawPeriod) => {
  const val = typeof rawPeriod === 'string' ? rawPeriod.trim().toLowerCase() : 'all';
  switch (val) {
    case 'week':
    case 'minggu_ini':
      return 'week';
    case 'month':
    case 'bulan_ini':
      return 'month';
    case 'year':
    case 'tahun_ini':
      return 'year';
    case 'all':
    case 'semua':
    case '':
      return 'all';
    default:
      return null;
  }
};

const resolveDateWindow = (period) => {
  const now = new Date();
  const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const endDate = formatDateLocal(todayMidnight);

  if (period === 'week') {
    const start = new Date(todayMidnight);
    start.setDate(start.getDate() - 6);
    return {
      startDate: formatDateLocal(start),
      endDate,
      daysInPeriod: 7,
    };
  }

  if (period === 'month') {
    const start = new Date(todayMidnight.getFullYear(), todayMidnight.getMonth(), 1);
    const daysInPeriod = Math.max(1, todayMidnight.getDate());
    return {
      startDate: formatDateLocal(start),
      endDate,
      daysInPeriod,
    };
  }

  if (period === 'year') {
    const start = new Date(todayMidnight.getFullYear(), 0, 1);
    const diffMs = todayMidnight.getTime() - start.getTime();
    const daysInPeriod = Math.max(1, Math.floor(diffMs / 86_400_000) + 1);
    return {
      startDate: formatDateLocal(start),
      endDate,
      daysInPeriod,
    };
  }

  return {
    startDate: null,
    endDate,
    daysInPeriod: null,
  };
};

const formatMonthLabel = (yyyyMm) => {
  const [yearStr, monthStr] = yyyyMm.split('-');
  const idx = Number(monthStr) - 1;
  const monthName = MONTH_NAMES_ID[idx] || monthStr;
  return `${monthName} ${yearStr}`;
};

const getStatistics = async (req, res, next) => {
  try {
    const period = normalizePeriod(req.query.period);
    if (!period) {
      return res.status(400).json({
        success: false,
        message: 'Parameter period harus salah satu dari: week, month, year, all',
      });
    }

    const idUser = req.user.id_user;
    const { startDate, endDate, daysInPeriod } = resolveDateWindow(period);

    const completedWhere = {
      id_user: idUser,
      status_baca: 'Completed',
    };
    if (startDate) {
      completedWhere.tanggal_selesai = {
        [Op.between]: [startDate, endDate],
      };
    }

    const sessionWhere = {};
    if (startDate) {
      sessionWhere.tanggal_membaca = {
        [Op.between]: [startDate, endDate],
      };
    }

    const [
      totalBooks,
      completedBooks,
      currentlyReadingBooks,
      sessions,
      categories,
      reviews,
    ] = await Promise.all([
      Book.count({ where: { id_user: idUser } }),
      Book.count({ where: completedWhere }),
      Book.count({ where: { id_user: idUser, status_baca: 'Currently Reading' } }),
      ReadingSession.findAll({
        where: sessionWhere,
        attributes: [
          'id_session',
          'tanggal_membaca',
          'jumlah_halaman_dibaca',
          'durasi_menit',
        ],
        include: [
          {
            model: Book,
            as: 'book',
            where: { id_user: idUser },
            required: true,
            attributes: ['id_book'],
          },
        ],
        order: [['tanggal_membaca', 'ASC']],
      }),
      Category.findAll({
        where: { id_user: idUser },
        attributes: ['id_category', 'nama_kategori'],
        include: [
          {
            model: Book,
            as: 'books',
            where: { id_user: idUser },
            required: false,
            attributes: ['id_book'],
            through: { attributes: [] },
          },
        ],
      }),
      Review.findAll({
        attributes: ['id_review', 'rating', 'ulasan', 'tanggal_ulasan', 'id_book'],
        include: [
          {
            model: Book,
            as: 'book',
            where: { id_user: idUser },
            required: true,
            attributes: ['id_book', 'judul', 'penulis', 'cover_url', 'status_baca'],
          },
        ],
        order: [
          ['rating', 'DESC'],
          ['tanggal_ulasan', 'DESC'],
          ['id_review', 'DESC'],
        ],
      }),
    ]);

    let totalPagesRead = 0;
    let totalDurationMinutes = 0;
    const monthlyMap = new Map();

    for (const s of sessions) {
      const pages = Number(s.jumlah_halaman_dibaca) || 0;
      const duration = Number(s.durasi_menit) || 0;
      totalPagesRead += pages;
      totalDurationMinutes += duration;

      const dateStr = String(s.tanggal_membaca);
      const monthKey = dateStr.slice(0, 7);
      const prev = monthlyMap.get(monthKey) || { total_pages: 0, session_count: 0 };
      monthlyMap.set(monthKey, {
        total_pages: prev.total_pages + pages,
        session_count: prev.session_count + 1,
      });
    }

    let effectiveDays = daysInPeriod || 1;
    if (period === 'all' && sessions.length > 0) {
      const earliestStr = String(sessions[0].tanggal_membaca);
      const earliestDate = new Date(`${earliestStr}T00:00:00`);
      const endDateObj = new Date(`${endDate}T00:00:00`);
      const diffMs = Math.max(0, endDateObj.getTime() - earliestDate.getTime());
      effectiveDays = Math.max(1, Math.floor(diffMs / 86_400_000) + 1);
    }

    const avgPagesPerDay =
      totalPagesRead === 0 || effectiveDays <= 0
        ? 0
        : Number((totalPagesRead / effectiveDays).toFixed(1));

    const monthlyTrend = Array.from(monthlyMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([month, val]) => ({
        month,
        label: formatMonthLabel(month),
        total_pages: val.total_pages,
        session_count: val.session_count,
      }));

    const nonEmptyCategories = categories
      .map((cat) => {
        const json = cat.toJSON();
        return {
          id_category: json.id_category,
          nama_kategori: json.nama_kategori,
          jumlah_buku: Array.isArray(json.books) ? json.books.length : 0,
        };
      })
      .filter((c) => c.jumlah_buku > 0)
      .sort((a, b) => b.jumlah_buku - a.jumlah_buku);

    const totalCategoryLinks = nonEmptyCategories.reduce(
      (acc, c) => acc + c.jumlah_buku,
      0
    );

    const categoryDistribution = nonEmptyCategories.map((c) => ({
      ...c,
      persentase:
        totalCategoryLinks > 0
          ? Math.round((c.jumlah_buku / totalCategoryLinks) * 100)
          : 0,
    }));

    const topRatedBooks = reviews.map((rev) => {
      const json = rev.toJSON();
      return {
        id_review: json.id_review,
        id_book: json.id_book,
        judul: json.book.judul,
        penulis: json.book.penulis,
        cover_url: json.book.cover_url,
        status_baca: json.book.status_baca,
        rating: json.rating,
        ulasan: json.ulasan,
        tanggal_ulasan: json.tanggal_ulasan,
      };
    });

    const hasActivity =
      totalBooks > 0 ||
      sessions.length > 0 ||
      topRatedBooks.length > 0;

    return res.status(200).json({
      success: true,
      data: {
        period,
        has_activity: hasActivity,
        summary: {
          total_books: totalBooks,
          completed_books: completedBooks,
          currently_reading_books: currentlyReadingBooks,
          total_pages_read: totalPagesRead,
          total_duration_minutes: totalDurationMinutes,
          total_sessions: sessions.length,
          avg_pages_per_day: avgPagesPerDay,
        },
        monthly_trend: monthlyTrend,
        category_distribution: categoryDistribution,
        top_rated_books: topRatedBooks,
      },
    });
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  getStatistics,
};
