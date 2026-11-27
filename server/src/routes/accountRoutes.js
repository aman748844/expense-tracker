const express = require('express');
const {
  getAccounts,
  createAccount,
  updateAccount,
  deleteAccount,
} = require('../controllers/accountController');
const { protect } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { createAccountSchema, updateAccountSchema } = require('../validators/accountValidator');
const { idParamSchema } = require('../validators/transactionValidator');

const router = express.Router();

router.use(protect);

router.get('/', getAccounts);
router.post('/', validate({ body: createAccountSchema }), createAccount);
router.put('/:id', validate({ params: idParamSchema, body: updateAccountSchema }), updateAccount);
router.delete('/:id', validate({ params: idParamSchema }), deleteAccount);

module.exports = router;

