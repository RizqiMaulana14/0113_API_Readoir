const notFoundHandler = (req, res) => {
  res.status(404).json({
    success: false,
    message: `Endpoint ${req.method} ${req.originalUrl} tidak ditemukan`,
  });
};

// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
  console.error('Unhandled error:', err);

  if (err.name === 'SequelizeValidationError') {
    return res.status(400).json({
      success: false,
      message:
        err.errors && err.errors[0]
          ? err.errors[0].message
          : 'Validasi data gagal',
    });
  }

  if (err.name === 'SequelizeUniqueConstraintError') {
    return res.status(409).json({
      success: false,
      message:
        err.errors && err.errors[0]
          ? err.errors[0].message
          : 'Data duplikat terdeteksi',
    });
  }

  const statusCode = err.statusCode || 500;
  const message =
    statusCode === 500 ? 'Terjadi kesalahan pada server' : err.message;

  return res.status(statusCode).json({
    success: false,
    message,
  });
};

module.exports = {
  notFoundHandler,
  errorHandler,
};
