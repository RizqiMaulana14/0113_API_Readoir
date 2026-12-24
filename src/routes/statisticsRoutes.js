const express = require('express');
const statisticsController = require('../controllers/statisticsController');
const authenticateToken = require('../middlewares/authMiddleware');

const router = express.Router();

router.use(authenticateToken);

router.get('/', statisticsController.getStatistics);

module.exports = router;
