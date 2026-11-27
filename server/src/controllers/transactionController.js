const mongoose = require('mongoose');
const Transaction = require('../models/Transaction');
const Category = require('../models/Category');
const Account = require('../models/Account');
const RecurringTransaction = require('../models/RecurringTransaction');
const { AppError, asyncHandler, escapeRegex } = require('../utils/errors');
const { computeNextRunDate, processDueRecurringForUser } = require('../services/recurringService');
const { transactionsToCsv } = require('../services/csvService');
const { emitUserUpdate } = require('../services/realtimeService');

const buildTransactionFilter = (userId, query) => {
  const filter = { user: new mongoose.Types.ObjectId(userId) };

  if (query.type) {
    filter.type = query.type;
  }
  if (query.category) {
    filter.category = new mongoose.Types.ObjectId(query.category);
  }
  if (query.account) {
    filter.account = new mongoose.Types.ObjectId(query.account);
  }
  if (query.startDate || query.endDate) {
    filter.date = {};
    if (query.startDate) {
      const start = new Date(query.startDate);
      start.setUTCHours(0, 0, 0, 0);
      filter.date.$gte = start;
    }
    if (query.endDate) {
      const end = new Date(query.endDate);
      end.setUTCHours(23, 59, 59, 999);
      filter.date.$lte = end;
    }
  }
  if (query.minAmount !== undefined || query.maxAmount !== undefined) {
    filter.amount = {};
    if (query.minAmount !== undefined) filter.amount.$gte = query.minAmount;
    if (query.maxAmount !== undefined) filter.amount.$lte = query.maxAmount;
  }
  if (query.search) {
    const safePattern = escapeRegex(query.search);
    const regex = new RegExp(safePattern, 'i');
    const orClauses = [{ note: regex }, { categoryName: regex }];

    const numericSearch = Number(query.search);
    if (!Number.isNaN(numericSearch) && query.search.trim() !== '') {
      orClauses.push({ amount: numericSearch });
    }
    filter.$or = orClauses;
  }

  return filter;
};

const getTransactions = asyncHandler(async (req, res) => {
  await processDueRecurringForUser(req.user._id);

  const query = req.validated.query;
  const filter = buildTransactionFilter(req.user._id, query);

  const sortDirection = query.sortOrder === 'asc' ? 1 : -1;
  const sort = { [query.sortBy]: sortDirection, createdAt: -1 };
  const skip = (query.page - 1) * query.limit;

  const [transactions, total] = await Promise.all([
    Transaction.find(filter)
      .sort(sort)
      .skip(skip)
      .limit(query.limit)
      .lean(),
    Transaction.countDocuments(filter),
  ]);

  const totalPages = Math.max(1, Math.ceil(total / query.limit));

  res.status(200).json({
    success: true,
    data: transactions,
    pagination: {
      total,
      page: query.page,
      limit: query.limit,
      totalPages,
      hasNextPage: query.page < totalPages,
      hasPrevPage: query.page > 1,
    },
  });
});

const getTransactionById = asyncHandler(async (req, res) => {
  const { id } = req.validated.params;
  const transaction = await Transaction.findOne({ _id: id, user: req.user._id }).lean();

  if (!transaction) {
    throw new AppError('Transaction not found.', 404);
  }

  res.status(200).json({
    success: true,
    data: transaction,
  });
});

const createTransaction = asyncHandler(async (req, res) => {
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

  const txDate = payload.date ? new Date(payload.date) : new Date();
  let recurringRuleId = null;

  if (payload.isRecurring) {
    const nextRunDate = computeNextRunDate(txDate, payload.frequency);
    const rule = await RecurringTransaction.create({
      user: userId,
      title: payload.note || category.name,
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
      startDate: txDate,
      lastRunDate: txDate,
      nextRunDate,
      endDate: payload.endDate || null,
      isActive: payload.endDate ? nextRunDate <= new Date(payload.endDate) : true,
    });
    recurringRuleId = rule._id;
  }

  const transaction = await Transaction.create({
    user: userId,
    type: payload.type,
    amount: payload.amount,
    category: category._id,
    categoryName: category.name,
    categoryIcon: category.icon,
    categoryColor: category.color,
    account: account._id,
    accountName: account.name,
    note: payload.note || '',
    date: txDate,
    attachment: payload.attachment || null,
    isRecurring: Boolean(payload.isRecurring),
    recurringRule: recurringRuleId,
  });

  emitUserUpdate(userId, 'transactions', 'created', { id: transaction._id });

  res.status(201).json({
    success: true,
    message: 'Transaction created successfully.',
    data: transaction,
  });
});

const updateTransaction = asyncHandler(async (req, res) => {
  const { id } = req.validated.params;
  const updates = req.validated.body;
  const userId = req.user._id;

  const existing = await Transaction.findOne({ _id: id, user: userId });
  if (!existing) {
    throw new AppError('Transaction not found.', 404);
  }

  const effectiveType = updates.type || existing.type;

  if (updates.category || updates.type) {
    const categoryId = updates.category || existing.category;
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
    existing.category = category._id;
    existing.categoryName = category.name;
    existing.categoryIcon = category.icon;
    existing.categoryColor = category.color;
  }

  if (updates.account) {
    const account = await Account.findOne({ _id: updates.account, user: userId });
    if (!account) {
      throw new AppError('Selected account does not exist.', 404);
    }
    existing.account = account._id;
    existing.accountName = account.name;
  }

  if (updates.type !== undefined) existing.type = updates.type;
  if (updates.amount !== undefined) existing.amount = updates.amount;
  if (updates.note !== undefined) existing.note = updates.note;
  if (updates.date !== undefined) existing.date = updates.date;
  if (updates.attachment !== undefined) existing.attachment = updates.attachment;
  if (updates.isRecurring !== undefined) existing.isRecurring = updates.isRecurring;

  await existing.save();

  emitUserUpdate(userId, 'transactions', 'updated', { id: existing._id });

  res.status(200).json({
    success: true,
    message: 'Transaction updated successfully.',
    data: existing,
  });
});

const deleteTransaction = asyncHandler(async (req, res) => {
  const { id } = req.validated.params;
  const userId = req.user._id;

  const deleted = await Transaction.findOneAndDelete({ _id: id, user: userId });
  if (!deleted) {
    throw new AppError('Transaction not found.', 404);
  }

  emitUserUpdate(userId, 'transactions', 'deleted', { id: deleted._id });

  res.status(200).json({
    success: true,
    message: 'Transaction deleted successfully.',
  });
});

const exportTransactionsCsv = asyncHandler(async (req, res) => {
  const query = req.validated.query;
  const filter = buildTransactionFilter(req.user._id, query);
  const sortDirection = query.sortOrder === 'asc' ? 1 : -1;

  const transactions = await Transaction.find(filter)
    .sort({ [query.sortBy]: sortDirection, createdAt: -1 })
    .select('date type categoryName accountName amount note')
    .lean();

  const csvContent = transactionsToCsv(transactions);

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="transactions.csv"');
  res.status(200).send(csvContent);
});

module.exports = {
  getTransactions,
  getTransactionById,
  createTransaction,
  updateTransaction,
  deleteTransaction,
  exportTransactionsCsv,
};

