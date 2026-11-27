const SavingsGoal = require('../models/SavingsGoal');
const { AppError, asyncHandler } = require('../utils/errors');
const { emitUserUpdate } = require('../services/realtimeService');

const enrichGoal = (goal) => {
  const progress =
    goal.targetAmount > 0
      ? Math.min(100, Math.round((goal.currentAmount / goal.targetAmount) * 100))
      : 0;
  return {
    ...goal,
    progress,
    remainingAmount: Math.max(0, Number((goal.targetAmount - goal.currentAmount).toFixed(2))),
  };
};

const getGoals = asyncHandler(async (req, res) => {
  const goals = await SavingsGoal.find({ user: req.user._id })
    .sort({ targetDate: 1 })
    .lean();

  res.status(200).json({
    success: true,
    data: goals.map(enrichGoal),
  });
});

const createGoal = asyncHandler(async (req, res) => {
  const payload = req.validated.body;
  const goal = await SavingsGoal.create({
    ...payload,
    user: req.user._id,
  });

  emitUserUpdate(req.user._id, 'goals', 'created', { id: goal._id });

  res.status(201).json({
    success: true,
    message: 'Savings goal created successfully.',
    data: enrichGoal(goal.toObject()),
  });
});

const updateGoal = asyncHandler(async (req, res) => {
  const { id } = req.validated.params;
  const updates = req.validated.body;

  const goal = await SavingsGoal.findOne({ _id: id, user: req.user._id });
  if (!goal) {
    throw new AppError('Savings goal not found.', 404);
  }

  Object.assign(goal, updates);
  await goal.save();

  emitUserUpdate(req.user._id, 'goals', 'updated', { id: goal._id });

  res.status(200).json({
    success: true,
    message: 'Savings goal updated successfully.',
    data: enrichGoal(goal.toObject()),
  });
});

const contributeGoal = asyncHandler(async (req, res) => {
  const { id } = req.validated.params;
  const { amount } = req.validated.body;

  const goal = await SavingsGoal.findOne({ _id: id, user: req.user._id });
  if (!goal) {
    throw new AppError('Savings goal not found.', 404);
  }

  goal.currentAmount = Number((goal.currentAmount + amount).toFixed(2));
  await goal.save();

  emitUserUpdate(req.user._id, 'goals', 'contributed', { id: goal._id });

  res.status(200).json({
    success: true,
    message: 'Contribution added to savings goal.',
    data: enrichGoal(goal.toObject()),
  });
});

const deleteGoal = asyncHandler(async (req, res) => {
  const { id } = req.validated.params;
  const deleted = await SavingsGoal.findOneAndDelete({ _id: id, user: req.user._id });
  if (!deleted) {
    throw new AppError('Savings goal not found.', 404);
  }

  emitUserUpdate(req.user._id, 'goals', 'deleted', { id: deleted._id });

  res.status(200).json({
    success: true,
    message: 'Savings goal deleted successfully.',
  });
});

module.exports = {
  getGoals,
  createGoal,
  updateGoal,
  contributeGoal,
  deleteGoal,
};

