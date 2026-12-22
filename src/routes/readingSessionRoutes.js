const express = require('express');
const readingSessionController = require('../controllers/readingSessionController');
const authenticateToken = require('../middlewares/authMiddleware');

const router = express.Router();

router.use(authenticateToken);

router.get('/', readingSessionController.getReadingSessions);
router.get('/:id', readingSessionController.getReadingSessionById);
router.post('/', readingSessionController.createReadingSession);
router.put('/:id', readingSessionController.updateReadingSession);
router.delete('/:id', readingSessionController.deleteReadingSession);

module.exports = router;
