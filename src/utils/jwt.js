const jwt = require('jsonwebtoken');

const getAccessSecret = () => {
  if (!process.env.JWT_ACCESS_SECRET) {
    throw new Error('JWT_ACCESS_SECRET belum dikonfigurasi di environment variables');
  }
  return process.env.JWT_ACCESS_SECRET;
};

const getRefreshSecret = () => {
  if (!process.env.JWT_REFRESH_SECRET) {
    throw new Error('JWT_REFRESH_SECRET belum dikonfigurasi di environment variables');
  }
  return process.env.JWT_REFRESH_SECRET;
};

const signAccessToken = (user) => {
  return jwt.sign(
    {
      id_user: user.id_user,
      email: user.email,
      nama: user.nama,
    },
    getAccessSecret(),
    { expiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '15m' }
  );
};

const signRefreshToken = (user) => {
  return jwt.sign(
    {
      id_user: user.id_user,
      email: user.email,
    },
    getRefreshSecret(),
    { expiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d' }
  );
};

const verifyAccessToken = (token) => jwt.verify(token, getAccessSecret());

const verifyRefreshToken = (token) => jwt.verify(token, getRefreshSecret());

module.exports = {
  signAccessToken,
  signRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
};
