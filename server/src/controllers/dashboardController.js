const Transaction = require('../models/Transaction');
const { asyncHandler } = require('../utils/errors');
const { processDueRecurringForUser } = require('../services/recurringService');
const {
  getAccountBalancesAndTotals,
  getBudgetsSummary,
  getAnalytics,
  getCurrentMonthString,
} = require('../services/analyticsService');

const getDashboard = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const currentMonth = getCurrentMonthString();

  // Process any scheduled recurring transactions on dashboard access
  await processDueRecurringForUser(userId);

  const [totals, budgetSummary, recentTransactions, analytics] = await Promise.all([
    getAccountBalancesAndTotals(userId),
    getBudgetsSummary(userId, currentMonth),
    Transaction.find({ user: userId })
      .sort({ date: -1, createdAt: -1 })
      .limit(8)
      .select('-attachment.data')
      .lean(),
    getAnalytics(userId, 'year'),
  ]);

  res.status(200).json({
    success: true,
    data: {
      summary: {
        totalBalance: totals.totalBalance,
        totalIncome: totals.totalIncome,
        totalExpenses: totals.totalExpenses,
        monthlyBudget: budgetSummary.overall.limit,
        monthlySpent: budgetSummary.overall.spent,
        remainingBudget: budgetSummary.overall.remaining,
        budgetUsedPercentage: budgetSummary.overall.percentage,
        budgetStatus: budgetSummary.overall.status,
        budgetMessage: budgetSummary.overall.message,
      },
      budgetAlerts: budgetSummary.alerts,
      accounts: totals.accounts,
      recentTransactions,
      incomeVsExpenseChart: analytics.trends.slice(-6),
    },
  });
});

module.exports = { getDashboard };

