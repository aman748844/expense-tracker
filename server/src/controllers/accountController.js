const Account = require('../models/Account');
const Transaction = require('../models/Transaction');
const { AppError, asyncHandler } = require('../utils/errors');
const { getAccountBalancesAndTotals } = require('../services/analyticsService');
const { emitUserUpdate } = require('../services/realtimeService');

const getAccounts = asyncHandler(async (req, res) => {
  const result = await getAccountBalancesAndTotals(req.user._id);
  res.status(200).json({
    success: true,
    data: result.accounts,
    summary: {
      combinedBalance: result.combinedAccountBalance,
      totalIncome: result.totalIncome,
      totalExpenses: result.totalExpenses,
      totalBalance: result.totalBalance,
    },
  });
});

const createAccount = asyncHandler(async (req, res) => {
  const payload = req.validated.body;
  const account = await Account.create({
    ...payload,
    user: req.user._id,
    isDefault: false,
  });

  emitUserUpdate(req.user._id, 'accounts', 'created', { id: account._id });

  res.status(201).json({
    success: true,
    message: 'Account created successfully.',
    data: account,
  });
});

const updateAccount = asyncHandler(async (req, res) => {
  const { id } = req.validated.params;
  const updates = req.validated.body;

  const account = await Account.findOne({ _id: id, user: req.user._id });
  if (!account) {
    throw new AppError('Account not found.', 404);
  }

  Object.assign(account, updates);
  await account.save();

  if (updates.name) {
    await Transaction.updateMany(
      { user: req.user._id, account: account._id },
      { $set: { accountName: account.name } }
    );
  }

  emitUserUpdate(req.user._id, 'accounts', 'updated', { id: account._id });

  res.status(200).json({
    success: true,
    message: 'Account updated successfully.',
    data: account,
  });
});

const deleteAccount = asyncHandler(async (req, res) => {
  const { id } = req.validated.params;

  const account = await Account.findOne({ _id: id, user: req.user._id });
  if (!account) {
    throw new AppError('Account not found.', 404);
  }

  const txCount = await Transaction.countDocuments({ user: req.user._id, account: account._id });
  if (txCount > 0) {
    throw new AppError(
      'Cannot delete an account that has existing transactions. Reassign or delete those transactions first.',
      400
    );
  }

  await account.deleteOne();
  emitUserUpdate(req.user._id, 'accounts', 'deleted', { id: account._id });

  res.status(200).json({
    success: true,
    message: 'Account deleted successfully.',
  });
});

module.exports = {
  getAccounts,
  createAccount,
  updateAccount,
  deleteAccount,
};

