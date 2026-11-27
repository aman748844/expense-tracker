const mongoose = require('mongoose');
const Transaction = require('../models/Transaction');
const Account = require('../models/Account');
const Budget = require('../models/Budget');

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const getCurrentMonthString = (date = new Date()) => {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
};

const getMonthBounds = (monthStr) => {
  const [year, month] = monthStr.split('-').map(Number);
  const start = new Date(Date.UTC(year, month - 1, 1, 0, 0, 0, 0));
  const end = new Date(Date.UTC(year, month, 0, 23, 59, 59, 999));
  return { start, end, monthName: MONTH_NAMES[month - 1] };
};

/**
 * Compute per-account balances and overall totals from stored MongoDB transactions.
 */
const getAccountBalancesAndTotals = async (userId) => {
  const objectUserId = new mongoose.Types.ObjectId(userId);

  const [accounts, txTotals] = await Promise.all([
    Account.find({ user: objectUserId }).sort({ isDefault: -1, createdAt: 1 }).lean(),
    Transaction.aggregate([
      { $match: { user: objectUserId } },
      {
        $group: {
          _id: { account: '$account', type: '$type' },
          total: { $sum: '$amount' },
        },
      },
    ]),
  ]);

  const byAccount = new Map();
  let totalIncome = 0;
  let totalExpenses = 0;

  for (const row of txTotals) {
    const accId = row._id.account.toString();
    if (!byAccount.has(accId)) {
      byAccount.set(accId, { income: 0, expense: 0 });
    }
    const entry = byAccount.get(accId);
    if (row._id.type === 'income') {
      entry.income += row.total;
      totalIncome += row.total;
    } else {
      entry.expense += row.total;
      totalExpenses += row.total;
    }
  }

  let combinedAccountBalance = 0;
  const enrichedAccounts = accounts.map((acc) => {
    const stats = byAccount.get(acc._id.toString()) || { income: 0, expense: 0 };
    const balance = Number((acc.initialBalance + stats.income - stats.expense).toFixed(2));
    combinedAccountBalance += balance;
    return {
      ...acc,
      income: Number(stats.income.toFixed(2)),
      expenses: Number(stats.expense.toFixed(2)),
      balance,
    };
  });

  // Total Balance = Total Income - Total Expenses (as specified in PDF Section 2)
  const netBalance = Number((totalIncome - totalExpenses).toFixed(2));

  return {
    accounts: enrichedAccounts,
    totalIncome: Number(totalIncome.toFixed(2)),
    totalExpenses: Number(totalExpenses.toFixed(2)),
    totalBalance: netBalance,
    combinedAccountBalance: Number(combinedAccountBalance.toFixed(2)),
  };
};

/**
 * Evaluate budget status and generate threshold warning messages (50%, 75%, 90%, 100%+).
 */
const evaluateBudgetAlerts = (spent, limit, label, monthName, isOverall = true) => {
  if (!limit || limit <= 0) {
    return { percentage: 0, remaining: 0, status: 'unset', warningLevel: null, message: null };
  }

  const percentage = Number(((spent / limit) * 100).toFixed(1));
  const remaining = Number((limit - spent).toFixed(2));

  let warningLevel = null;
  let status = 'healthy';
  let message = null;

  if (percentage >= 100) {
    warningLevel = 100;
    status = 'exceeded';
    const over = Math.abs(remaining).toLocaleString('en-US', {
      minimumFractionDigits: remaining % 1 === 0 ? 0 : 2,
      maximumFractionDigits: 2,
    });
    message = isOverall
      ? `Budget exceeded by $${over}.`
      : `${label} budget exceeded by $${over}.`;
  } else if (percentage >= 90) {
    warningLevel = 90;
    status = 'critical';
    message = isOverall
      ? `You have used ${Math.round(percentage)}% of your ${monthName} budget.`
      : `You have used ${Math.round(percentage)}% of your ${label} budget.`;
  } else if (percentage >= 75) {
    warningLevel = 75;
    status = 'warning';
    message = isOverall
      ? `You have used ${Math.round(percentage)}% of your ${monthName} budget.`
      : `You have used ${Math.round(percentage)}% of your ${label} budget.`;
  } else if (percentage >= 50) {
    warningLevel = 50;
    status = 'notice';
    message = isOverall
      ? `You have used ${Math.round(percentage)}% of your ${monthName} budget.`
      : `You have used ${Math.round(percentage)}% of your ${label} budget.`;
  }

  return { percentage, remaining, status, warningLevel, message };
};

/**
 * Get monthly overall and per-category budgets with real spending calculations.
 */
const getBudgetsSummary = async (userId, monthStr = getCurrentMonthString()) => {
  const objectUserId = new mongoose.Types.ObjectId(userId);
  const { start, end, monthName } = getMonthBounds(monthStr);

  const [budgets, categorySpending, overallTotals] = await Promise.all([
    Budget.find({ user: objectUserId, month: monthStr }).populate('category', 'name icon color').lean(),
    Transaction.aggregate([
      {
        $match: {
          user: objectUserId,
          type: 'expense',
          date: { $gte: start, $lte: end },
        },
      },
      {
        $group: {
          _id: '$category',
          spent: { $sum: '$amount' },
        },
      },
    ]),
    Transaction.aggregate([
      {
        $match: {
          user: objectUserId,
          date: { $gte: start, $lte: end },
        },
      },
      {
        $group: {
          _id: '$type',
          total: { $sum: '$amount' },
        },
      },
    ]),
  ]);

  const spentByCategory = new Map(
    categorySpending.map((item) => [item._id.toString(), Number(item.spent.toFixed(2))])
  );

  let monthIncome = 0;
  let monthExpenses = 0;
  for (const row of overallTotals) {
    if (row._id === 'income') monthIncome = Number(row.total.toFixed(2));
    if (row._id === 'expense') monthExpenses = Number(row.total.toFixed(2));
  }

  const overallDoc = budgets.find((b) => !b.category);
  const overallLimit = overallDoc ? overallDoc.limit : 0;
  const overallEval = evaluateBudgetAlerts(monthExpenses, overallLimit, 'Monthly', monthName, true);

  const overall = {
    _id: overallDoc?._id || null,
    month: monthStr,
    monthName,
    limit: overallLimit,
    spent: monthExpenses,
    income: monthIncome,
    ...overallEval,
  };

  const categoryBudgets = budgets
    .filter((b) => b.category)
    .map((b) => {
      const catId = b.category._id ? b.category._id.toString() : b.category.toString();
      const catName = b.category.name || b.categoryName || 'Category';
      const spent = spentByCategory.get(catId) || 0;
      const evaluation = evaluateBudgetAlerts(spent, b.limit, catName, monthName, false);
      return {
        _id: b._id,
        month: monthStr,
        category: b.category,
        categoryName: catName,
        limit: b.limit,
        spent,
        ...evaluation,
      };
    });

  const alerts = [];
  if (overall.message) {
    alerts.push({
      scope: 'overall',
      label: `${monthName} Overall`,
      level: overall.warningLevel,
      status: overall.status,
      message: overall.message,
      percentage: overall.percentage,
    });
  }
  for (const cb of categoryBudgets) {
    if (cb.message) {
      alerts.push({
        scope: 'category',
        categoryId: cb.category?._id || cb.category,
        label: cb.categoryName,
        level: cb.warningLevel,
        status: cb.status,
        message: cb.message,
        percentage: cb.percentage,
      });
    }
  }

  return {
    month: monthStr,
    monthName,
    overall,
    categoryBudgets,
    alerts,
  };
};

/**
 * Compute real analytics across week, month, 3months, or year.
 */
const getAnalytics = async (userId, range = 'month') => {
  const objectUserId = new mongoose.Types.ObjectId(userId);
  const now = new Date();
  const endDate = new Date(now);
  endDate.setUTCHours(23, 59, 59, 999);

  const startDate = new Date(now);
  startDate.setUTCHours(0, 0, 0, 0);

  let dateFormat = '%Y-%m-%d';

  switch (range) {
    case 'week':
      startDate.setUTCDate(startDate.getUTCDate() - 6);
      dateFormat = '%Y-%m-%d';
      break;
    case 'month':
      startDate.setUTCDate(startDate.getUTCDate() - 29);
      dateFormat = '%Y-%m-%d';
      break;
    case '3months':
      startDate.setUTCMonth(startDate.getUTCMonth() - 3);
      dateFormat = '%Y-W%V';
      break;
    case 'year':
      startDate.setUTCFullYear(startDate.getUTCFullYear() - 1);
      startDate.setUTCDate(1);
      dateFormat = '%Y-%m';
      break;
    default:
      startDate.setUTCDate(startDate.getUTCDate() - 29);
  }

  const currentMonthStr = getCurrentMonthString(now);
  const { start: monthStart, end: monthEnd } = getMonthBounds(currentMonthStr);

  const [periodTotals, currentMonthTotals, categoryBreakdown, trendRows] = await Promise.all([
    Transaction.aggregate([
      {
        $match: {
          user: objectUserId,
          date: { $gte: startDate, $lte: endDate },
        },
      },
      {
        $group: {
          _id: '$type',
          total: { $sum: '$amount' },
        },
      },
    ]),
    Transaction.aggregate([
      {
        $match: {
          user: objectUserId,
          date: { $gte: monthStart, $lte: monthEnd },
        },
      },
      {
        $group: {
          _id: '$type',
          total: { $sum: '$amount' },
        },
      },
    ]),
    Transaction.aggregate([
      {
        $match: {
          user: objectUserId,
          date: { $gte: startDate, $lte: endDate },
        },
      },
      {
        $group: {
          _id: {
            type: '$type',
            category: '$category',
            name: '$categoryName',
            color: '$categoryColor',
            icon: '$categoryIcon',
          },
          total: { $sum: '$amount' },
          count: { $sum: 1 },
        },
      },
      { $sort: { total: -1 } },
    ]),
    Transaction.aggregate([
      {
        $match: {
          user: objectUserId,
          date: { $gte: startDate, $lte: endDate },
        },
      },
      {
        $group: {
          _id: {
            period: { $dateToString: { format: dateFormat, date: '$date' } },
            type: '$type',
          },
          total: { $sum: '$amount' },
        },
      },
      { $sort: { '_id.period': 1 } },
    ]),
  ]);

  let periodIncome = 0;
  let periodExpenses = 0;
  for (const row of periodTotals) {
    if (row._id === 'income') periodIncome = Number(row.total.toFixed(2));
    if (row._id === 'expense') periodExpenses = Number(row.total.toFixed(2));
  }

  let monthlyIncome = 0;
  let monthlyExpenses = 0;
  for (const row of currentMonthTotals) {
    if (row._id === 'income') monthlyIncome = Number(row.total.toFixed(2));
    if (row._id === 'expense') monthlyExpenses = Number(row.total.toFixed(2));
  }

  const expenseCategories = categoryBreakdown
    .filter((c) => c._id.type === 'expense')
    .map((c) => ({
      categoryId: c._id.category,
      name: c._id.name,
      color: c._id.color || '#6366f1',
      icon: c._id.icon || 'tag',
      total: Number(c.total.toFixed(2)),
      count: c.count,
      percentage:
        periodExpenses > 0 ? Number(((c.total / periodExpenses) * 100).toFixed(1)) : 0,
    }));

  const incomeCategories = categoryBreakdown
    .filter((c) => c._id.type === 'income')
    .map((c) => ({
      categoryId: c._id.category,
      name: c._id.name,
      color: c._id.color || '#10b981',
      icon: c._id.icon || 'tag',
      total: Number(c.total.toFixed(2)),
      count: c.count,
      percentage:
        periodIncome > 0 ? Number(((c.total / periodIncome) * 100).toFixed(1)) : 0,
    }));

  const trendMap = new Map();
  for (const row of trendRows) {
    const period = row._id.period;
    if (!trendMap.has(period)) {
      trendMap.set(period, { period, income: 0, expense: 0, net: 0 });
    }
    const bucket = trendMap.get(period);
    if (row._id.type === 'income') bucket.income = Number(row.total.toFixed(2));
    if (row._id.type === 'expense') bucket.expense = Number(row.total.toFixed(2));
    bucket.net = Number((bucket.income - bucket.expense).toFixed(2));
  }

  return {
    range,
    startDate,
    endDate,
    monthlySummary: {
      month: currentMonthStr,
      income: monthlyIncome,
      expenses: monthlyExpenses,
      netSavings: Number((monthlyIncome - monthlyExpenses).toFixed(2)),
    },
    periodSummary: {
      income: periodIncome,
      expenses: periodExpenses,
      netSavings: Number((periodIncome - periodExpenses).toFixed(2)),
    },
    expenseBreakdown: expenseCategories,
    incomeBreakdown: incomeCategories,
    trends: Array.from(trendMap.values()),
  };
};

module.exports = {
  getCurrentMonthString,
  getMonthBounds,
  getAccountBalancesAndTotals,
  getBudgetsSummary,
  getAnalytics,
};

