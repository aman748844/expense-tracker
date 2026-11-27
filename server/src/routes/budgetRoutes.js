const express = require('express');
const { getBudgets, upsertBudget, deleteBudget } = require('../controllers/budgetController');
const { protect } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { upsertBudgetSchema, budgetQuerySchema } = require('../validators/budgetValidator');
const { idParamSchema } = require('../validators/transactionValidator');

const router = express.Router();

router.use(protect);

router.get('/', validate({ query: budgetQuerySchema }), getBudgets);
router.put('/', validate({ body: upsertBudgetSchema }), upsertBudget);
router.delete('/:id', validate({ params: idParamSchema }), deleteBudget);

module.exports = router;

