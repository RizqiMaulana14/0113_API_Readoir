const express = require('express');
const reviewController = require('../controllers/reviewController');
const authenticateToken = require('../middlewares/authMiddleware');

const router = express.Router();

router.use(authenticateToken);

// Harus sebelum '/:id'
router.get('/unreviewed-books', reviewController.getUnreviewedBooks);

router.get('/', reviewController.getReviews);
router.get('/:id', reviewController.getReviewById);
router.post('/', reviewController.createReview);
router.put('/:id', reviewController.updateReview);
router.delete('/:id', reviewController.deleteReview);

module.exports = router;
