const RecurringTransaction = require('../models/RecurringTransaction');
const Category = require('../models/Category');
const Account = require('../models/Account');
const { AppError, asyncHandler } = require('../utils/errors');
const { processDueRecurringForUser } = require('../services/recurringService');
const { emitUserUpdate } = require('../services/realtimeService');

const getRecurringRules = asyncHandler(async (req, res) => {
  await processDueRecurringForUser(req.user._id);

  const rules = await RecurringTransaction.find({ user: req.user._id })
    .sort({ isActive: -1, nextRunDate: 1 })
    .lean();

  res.status(200).json({
    success: true,
    data: rules,
  });
});

const createRecurringRule = asyncHandler(async (req, res) => {
  const payload = req.validated.body;
  const userId = req.user._id;

  const [category, account] = await Promise.all([
    Category.findOne({ _id: payload.category, user: userId }),
    Account.findOne({ _id: payload.account, user: userId }),
  ]);

  if (!category) {
    throw new AppError('Selected category does not exist.', 404);
  }
  if (category.type !== payload.type) {
    throw new AppError(`Category "${category.name}" is only valid for ${category.type} transactions.`, 400);
  }
  if (!account) {
    throw new AppError('Selected account does not exist.', 404);
  }

  const rule = await RecurringTransaction.create({
    user: userId,
    title: payload.title,
    type: payload.type,
    amount: payload.amount,
    category: category._id,
    categoryName: category.name,
    categoryIcon: category.icon,
    categoryColor: category.color,
    account: account._id,
    accountName: account.name,
    note: payload.note || '',
    frequency: payload.frequency,
    startDate: payload.startDate,
    nextRunDate: payload.startDate,
    endDate: payload.endDate || null,
    isActive: payload.isActive,
  });

  // If startDate is today or earlier, materialize due occurrences immediately
  await processDueRecurringForUser(userId);
  const refreshed = await RecurringTransaction.findById(rule._id).lean();

  emitUserUpdate(userId, 'recurring', 'created', { id: rule._id });

  res.status(201).json({
    success: true,
    message: 'Recurring transaction rule created.',
    data: refreshed || rule,
  });
});

const updateRecurringRule = asyncHandler(async (req, res) => {
  const { id } = req.validated.params;
  const updates = req.validated.body;
  const userId = req.user._id;

  const rule = await RecurringTransaction.findOne({ _id: id, user: userId });
  if (!rule) {
    throw new AppError('Recurring transaction rule not found.', 404);
  }

  const effectiveType = updates.type || rule.type;

  if (updates.category || updates.type) {
    const categoryId = updates.category || rule.category;
    const category = await Category.findOne({ _id: categoryId, user: userId });
    if (!category) {
      throw new AppError('Selected category does not exist.', 404);
    }
    if (category.type !== effectiveType) {
      throw new AppError(
        `Category "${category.name}" is only valid for ${category.type} transactions.`,
        400
      );
    }
    rule.category = category._id;
    rule.categoryName = category.name;
    rule.categoryIcon = category.icon;
    rule.categoryColor = category.color;
  }

  if (updates.account) {
    const account = await Account.findOne({ _id: updates.account, user: userId });
    if (!account) {
      throw new AppError('Selected account does not exist.', 404);
    }
    rule.account = account._id;
    rule.accountName = account.name;
  }

  for (const field of [
    'title',
    'type',
    'amount',
    'note',
    'frequency',
    'startDate',
    'nextRunDate',
    'endDate',
    'isActive',
  ]) {
    if (updates[field] !== undefined) {
      rule[field] = updates[field];
    }
  }

  await rule.save();
  emitUserUpdate(userId, 'recurring', 'updated', { id: rule._id });

  res.status(200).json({
    success: true,
    message: 'Recurring transaction rule updated.',
    data: rule,
  });
});

const deleteRecurringRule = asyncHandler(async (req, res) => {
  const { id } = req.validated.params;
  const deleted = await RecurringTransaction.findOneAndDelete({ _id: id, user: req.user._id });
  if (!deleted) {
    throw new AppError('Recurring transaction rule not found.', 404);
  }

  emitUserUpdate(req.user._id, 'recurring', 'deleted', { id: deleted._id });

  res.status(200).json({
    success: true,
    message: 'Recurring transaction rule deleted.',
  });
});

const processRecurringNow = asyncHandler(async (req, res) => {
  const createdCount = await processDueRecurringForUser(req.user._id);
  res.status(200).json({
    success: true,
    message:
      createdCount > 0
        ? `Generated ${createdCount} due recurring transaction(s).`
        : 'No recurring transactions are currently due.',
    createdCount,
  });
});

module.exports = {
  getRecurringRules,
  createRecurringRule,
  updateRecurringRule,
  deleteRecurringRule,
  processRecurringNow,
};

