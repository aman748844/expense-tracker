const express = require('express');
const {
  getCategories,
  createCategory,
  updateCategory,
  deleteCategory,
} = require('../controllers/categoryController');
const { protect } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { createCategorySchema, updateCategorySchema } = require('../validators/categoryValidator');
const { idParamSchema } = require('../validators/transactionValidator');

const router = express.Router();

router.use(protect);

router.get('/', getCategories);
router.post('/', validate({ body: createCategorySchema }), createCategory);
router.put('/:id', validate({ params: idParamSchema, body: updateCategorySchema }), updateCategory);
router.delete('/:id', validate({ params: idParamSchema }), deleteCategory);

module.exports = router;

