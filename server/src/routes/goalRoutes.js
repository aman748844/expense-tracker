const express = require('express');
const {
  getGoals,
  createGoal,
  updateGoal,
  contributeGoal,
  deleteGoal,
} = require('../controllers/goalController');
const { protect } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const {
  createGoalSchema,
  updateGoalSchema,
  contributeGoalSchema,
} = require('../validators/goalValidator');
const { idParamSchema } = require('../validators/transactionValidator');

const router = express.Router();

router.use(protect);

router.get('/', getGoals);
router.post('/', validate({ body: createGoalSchema }), createGoal);
router.put('/:id', validate({ params: idParamSchema, body: updateGoalSchema }), updateGoal);
router.post('/:id/contribute', validate({ params: idParamSchema, body: contributeGoalSchema }), contributeGoal);
router.delete('/:id', validate({ params: idParamSchema }), deleteGoal);

module.exports = router;

