const express = require('express');
const {
  getTransactions,
  getTransactionById,
  createTransaction,
  updateTransaction,
  deleteTransaction,
  exportTransactionsCsv,
} = require('../controllers/transactionController');
const { protect } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const {
  createTransactionSchema,
  updateTransactionSchema,
  listTransactionsQuerySchema,
  exportTransactionsQuerySchema,
  idParamSchema,
} = require('../validators/transactionValidator');

const router = express.Router();

router.use(protect);

router.get('/', validate({ query: listTransactionsQuerySchema }), getTransactions);
router.get('/export/csv', validate({ query: exportTransactionsQuerySchema }), exportTransactionsCsv);
router.get('/:id', validate({ params: idParamSchema }), getTransactionById);
router.post('/', validate({ body: createTransactionSchema }), createTransaction);
router.put('/:id', validate({ params: idParamSchema, body: updateTransactionSchema }), updateTransaction);
router.delete('/:id', validate({ params: idParamSchema }), deleteTransaction);

module.exports = router;

