const express = require('express');
const cors = require('cors');
const { sequelize } = require('./models');
const authRoutes = require('./routes/authRoutes');
const categoryRoutes = require('./routes/categoryRoutes');
const bookRoutes = require('./routes/bookRoutes');
const readingSessionRoutes = require('./routes/readingSessionRoutes');
const journalRoutes = require('./routes/journalRoutes');
const reviewRoutes = require('./routes/reviewRoutes');
const statisticsRoutes = require('./routes/statisticsRoutes');
const { notFoundHandler, errorHandler } = require('./middlewares/errorMiddleware');

const app = express();

app.use(cors());
app.use(express.json({ limit: '1mb' }));

app.get('/', (req, res) => {
  res.json({
    success: true,
    message: 'Readoir REST API is running',
  });
});

app.get('/api/health', async (req, res) => {
  try {
    await sequelize.authenticate();
    return res.json({
      success: true,
      status: 'ok',
      database: 'connected',
    });
  } catch (err) {
    return res.status(500).json({
      success: false,
      status: 'error',
      database: 'disconnected',
      message: err.message,
    });
  }
});

app.use('/api/auth', authRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/books', bookRoutes);
app.use('/api/reading-sessions', readingSessionRoutes);
app.use('/api/journals', journalRoutes);
app.use('/api/reviews', reviewRoutes);
app.use('/api/statistics', statisticsRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
