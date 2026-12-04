const bcrypt = require('bcryptjs');
const db = require('../config/db');
const {
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} = require('../utils/jwt');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const BCRYPT_SALT_ROUNDS = 10;

const register = async (req, res, next) => {
  try {
    const nama = typeof req.body.nama === 'string' ? req.body.nama.trim() : '';
    const email =
      typeof req.body.email === 'string'
        ? req.body.email.trim().toLowerCase()
        : '';
    const password =
      typeof req.body.password === 'string' ? req.body.password : '';

    if (!nama || !email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Nama, email, dan password wajib diisi',
      });
    }

    if (nama.length > 100) {
      return res.status(400).json({
        success: false,
        message: 'Nama maksimal 100 karakter',
      });
    }

    if (!EMAIL_REGEX.test(email) || email.length > 100) {
      return res.status(400).json({
        success: false,
        message: 'Format alamat email tidak valid',
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Password minimal 6 karakter',
      });
    }

    const existing = await db.query(
      'SELECT id_user FROM users WHERE email = $1',
      [email]
    );
    if (existing.rows.length > 0) {
      return res.status(409).json({
        success: false,
        message: 'Email sudah terdaftar, silakan gunakan email lain',
      });
    }

    const hashedPassword = await bcrypt.hash(password, BCRYPT_SALT_ROUNDS);
    const result = await db.query(
      `INSERT INTO users (nama, email, password)
       VALUES ($1, $2, $3)
       RETURNING id_user, nama, email`,
      [nama, email, hashedPassword]
    );

    return res.status(201).json({
      success: true,
      message: 'Registrasi akun berhasil',
      data: result.rows[0],
    });
  } catch (err) {
    return next(err);
  }
};

const login = async (req, res, next) => {
  try {
    const email =
      typeof req.body.email === 'string'
        ? req.body.email.trim().toLowerCase()
        : '';
    const password =
      typeof req.body.password === 'string' ? req.body.password : '';

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Email dan password wajib diisi',
      });
    }

    if (!EMAIL_REGEX.test(email)) {
      return res.status(400).json({
        success: false,
        message: 'Format alamat email tidak valid',
      });
    }

    const result = await db.query(
      'SELECT id_user, nama, email, password FROM users WHERE email = $1',
      [email]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({
        success: false,
        message: 'Email atau password salah',
      });
    }

    const userRow = result.rows[0];
    const isPasswordMatch = await bcrypt.compare(password, userRow.password);
    if (!isPasswordMatch) {
      return res.status(401).json({
        success: false,
        message: 'Email atau password salah',
      });
    }

    const user = {
      id_user: userRow.id_user,
      nama: userRow.nama,
      email: userRow.email,
    };

    const accessToken = signAccessToken(user);
    const refreshToken = signRefreshToken(user);

    return res.status(200).json({
      success: true,
      message: 'Login berhasil',
      data: {
        user,
        accessToken,
        refreshToken,
      },
    });
  } catch (err) {
    return next(err);
  }
};

const refresh = async (req, res, next) => {
  try {
    const refreshToken =
      typeof req.body.refreshToken === 'string'
        ? req.body.refreshToken.trim()
        : '';

    if (!refreshToken) {
      return res.status(400).json({
        success: false,
        message: 'Refresh token wajib disertakan',
      });
    }

    let decoded;
    try {
      decoded = verifyRefreshToken(refreshToken);
    } catch (err) {
      return res.status(401).json({
        success: false,
        message: 'Refresh token tidak valid atau telah kedaluwarsa',
      });
    }

    const result = await db.query(
      'SELECT id_user, nama, email FROM users WHERE id_user = $1',
      [decoded.id_user]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({
        success: false,
        message: 'Pengguna tidak ditemukan',
      });
    }

    const user = result.rows[0];
    const newAccessToken = signAccessToken(user);
    const newRefreshToken = signRefreshToken(user);

    return res.status(200).json({
      success: true,
      message: 'Token berhasil diperbarui',
      data: {
        accessToken: newAccessToken,
        refreshToken: newRefreshToken,
      },
    });
  } catch (err) {
    return next(err);
  }
};

const logout = async (req, res) => {
  return res.status(200).json({
    success: true,
    message: 'Logout berhasil. Silakan hapus token sesi dari perangkat.',
  });
};

const getProfile = async (req, res, next) => {
  try {
    const result = await db.query(
      'SELECT id_user, nama, email FROM users WHERE id_user = $1',
      [req.user.id_user]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Pengguna tidak ditemukan',
      });
    }

    return res.status(200).json({
      success: true,
      data: result.rows[0],
    });
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  register,
  login,
  refresh,
  logout,
  getProfile,
};
