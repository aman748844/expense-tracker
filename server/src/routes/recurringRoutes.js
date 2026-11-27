const express = require('express');
const {
  getRecurringRules,
  createRecurringRule,
  updateRecurringRule,
  deleteRecurringRule,
  processRecurringNow,
} = require('../controllers/recurringController');
const { protect } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { createRecurringSchema, updateRecurringSchema } = require('../validators/recurringValidator');
const { idParamSchema } = require('../validators/transactionValidator');

const router = express.Router();

router.use(protect);

router.get('/', getRecurringRules);
router.post('/', validate({ body: createRecurringSchema }), createRecurringRule);
router.post('/process', processRecurringNow);
router.put('/:id', validate({ params: idParamSchema, body: updateRecurringSchema }), updateRecurringRule);
router.delete('/:id', validate({ params: idParamSchema }), deleteRecurringRule);

module.exports = router;

