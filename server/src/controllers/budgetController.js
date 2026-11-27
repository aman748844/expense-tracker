const Budget = require('../models/Budget');
const Category = require('../models/Category');
const { AppError, asyncHandler } = require('../utils/errors');
const { getBudgetsSummary, getCurrentMonthString } = require('../services/analyticsService');
const { emitUserUpdate } = require('../services/realtimeService');

const getBudgets = asyncHandler(async (req, res) => {
  const month = req.validated.query.month || getCurrentMonthString();
  const summary = await getBudgetsSummary(req.user._id, month);

  res.status(200).json({
    success: true,
    data: summary,
  });
});

const upsertBudget = asyncHandler(async (req, res) => {
  const { month, category, limit } = req.validated.body;
  const userId = req.user._id;

  let categoryName = null;
  if (category) {
    const catDoc = await Category.findOne({ _id: category, user: userId });
    if (!catDoc) {
      throw new AppError('Selected category does not exist.', 404);
    }
    if (catDoc.type !== 'expense') {
      throw new AppError('Per-category budgets can only be set for expense categories.', 400);
    }
    categoryName = catDoc.name;
  }

  const budget = await Budget.findOneAndUpdate(
    { user: userId, month, category: category || null },
    {
      $set: {
        limit,
        categoryName,
      },
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );

  emitUserUpdate(userId, 'budgets', 'upserted', { id: budget._id, month });

  const summary = await getBudgetsSummary(userId, month);
  res.status(200).json({
    success: true,
    message: 'Budget saved successfully.',
    data: summary,
  });
});

const deleteBudget = asyncHandler(async (req, res) => {
  const { id } = req.validated.params;
  const deleted = await Budget.findOneAndDelete({ _id: id, user: req.user._id });
  if (!deleted) {
    throw new AppError('Budget not found.', 404);
  }

  emitUserUpdate(req.user._id, 'budgets', 'deleted', { id: deleted._id });

  res.status(200).json({
    success: true,
    message: 'Budget deleted successfully.',
  });
});

module.exports = {
  getBudgets,
  upsertBudget,
  deleteBudget,
};

