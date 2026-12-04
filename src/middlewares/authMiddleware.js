const { verifyAccessToken } = require('../utils/jwt');

/**
 * Middleware untuk memproteksi endpoint agar hanya dapat diakses pengguna terautentikasi.
 * Mengambil token dari header: Authorization: Bearer <token>
 */
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      success: false,
      message: 'Token autentikasi tidak ditemukan',
    });
  }

  const token = authHeader.split(' ')[1];
  try {
    const decoded = verifyAccessToken(token);
    req.user = {
      id_user: decoded.id_user,
      email: decoded.email,
      nama: decoded.nama,
    };
    return next();
  } catch (err) {
    const isExpired = err.name === 'TokenExpiredError';
    return res.status(401).json({
      success: false,
      message: isExpired
        ? 'Access token telah kedaluwarsa'
        : 'Access token tidak valid',
      code: isExpired ? 'TOKEN_EXPIRED' : 'TOKEN_INVALID',
    });
  }
};

module.exports = authenticateToken;
