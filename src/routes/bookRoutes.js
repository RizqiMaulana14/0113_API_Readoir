const express = require('express');
const bookController = require('../controllers/bookController');
const authenticateToken = require('../middlewares/authMiddleware');

const router = express.Router();

router.use(authenticateToken);

// Harus didefinisikan sebelum '/:id' agar tidak dianggap sebagai parameter ID
router.get('/search-external', bookController.searchGoogleBooks);

router.get('/', bookController.getBooks);
router.get('/:id', bookController.getBookById);
router.post('/', bookController.createBook);
router.put('/:id', bookController.updateBook);
router.delete('/:id', bookController.deleteBook);

module.exports = router;
