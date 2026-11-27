import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Plus,
  Wallet,
  TrendingUp,
  TrendingDown,
  PiggyBank,
  AlertTriangle,
  ArrowRight,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import axiosClient from '../api/axiosClient';
import { useAuth } from '../context/AuthContext';
import { useRealtimeSync } from '../context/RealtimeContext';
import { formatCurrency, formatDate, getErrorMessage } from '../utils/formatters';
import { CategoryIcon } from '../utils/categoryIcons';
import LoadingSpinner from '../components/common/LoadingSpinner';
import ErrorBanner from '../components/common/ErrorBanner';
import EmptyState from '../components/common/EmptyState';
import TransactionFormModal from '../components/transactions/TransactionFormModal';

const DashboardPage = () => {
  const { user } = useAuth();
  const currency = user?.currency || 'USD';

  const [dashboard, setDashboard] = useState(null);
  const [categories, setCategories] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);

  const loadDashboard = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError('');
    try {
      const [dashRes, catRes, accRes] = await Promise.all([
        axiosClient.get('/dashboard'),
        axiosClient.get('/categories'),
        axiosClient.get('/accounts'),
      ]);
      setDashboard(dashRes.data.data);
      setCategories(catRes.data.data || []);
      setAccounts(accRes.data.data || []);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load dashboard data.'));
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  useRealtimeSync(
    useCallback(() => {
      loadDashboard(true);
    }, [loadDashboard])
  );

  const handleAddTransaction = async (payload) => {
    await axiosClient.post('/transactions', payload);
    await loadDashboard(true);
  };

  if (loading) {
    return <LoadingSpinner label="Loading your financial dashboard..." />;
  }

  const summary = dashboard?.summary || {};
  const alerts = dashboard?.budgetAlerts || [];
  const recent = dashboard?.recentTransactions || [];
  const chartData = dashboard?.incomeVsExpenseChart || [];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Dashboard</h1>
          <p className="text-sm text-slate-500">
            Real-time overview of your balances, budget, and recent activity
          </p>
        </div>
        <button type="button" onClick={() => setModalOpen(true)} className="btn-primary">
          <Plus size={18} />
          Add Transaction
        </button>
      </div>

      <ErrorBanner message={error} onRetry={() => loadDashboard()} />

      {/* Budget Warning Alerts */}
      {alerts.length > 0 && (
        <div className="space-y-2">
          {alerts.map((alert, idx) => {
            const isCritical = alert.level >= 90;
            return (
              <div
                key={`${alert.scope}-${idx}`}
                className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-sm ${
                  isCritical
                    ? 'border-rose-200 bg-rose-50 text-rose-800'
                    : 'border-amber-200 bg-amber-50 text-amber-800'
                }`}
              >
                <div className="flex items-center gap-2.5 font-medium">
                  <AlertTriangle size={18} className="shrink-0" />
                  <span>{alert.message}</span>
                </div>
                <Link
                  to="/budgets"
                  className="text-xs font-semibold underline underline-offset-2 shrink-0"
                >
                  Manage Budgets
                </Link>
              </div>
            );
          })}
        </div>
      )}

      {/* Primary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="card p-5">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500">Current Balance</span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <Wallet size={18} />
            </span>
          </div>
          <p className="mt-3 text-2xl font-bold text-slate-900">
            {formatCurrency(summary.totalBalance, currency)}
          </p>
          <p className="mt-1 text-xs text-slate-400">Total Income − Total Expenses</p>
        </div>

        <div className="card p-5">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500">Total Income</span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <TrendingUp size={18} />
            </span>
          </div>
          <p className="mt-3 text-2xl font-bold text-emerald-600">
            {formatCurrency(summary.totalIncome, currency)}
          </p>
          <p className="mt-1 text-xs text-slate-400">Across all accounts</p>
        </div>

        <div className="card p-5">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500">Total Expenses</span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
              <TrendingDown size={18} />
            </span>
          </div>
          <p className="mt-3 text-2xl font-bold text-rose-600">
            {formatCurrency(summary.totalExpenses, currency)}
          </p>
          <p className="mt-1 text-xs text-slate-400">Across all categories</p>
        </div>

        <div className="card p-5">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500">Monthly Budget</span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <PiggyBank size={18} />
            </span>
          </div>
          {summary.monthlyBudget > 0 ? (
            <>
              <p className="mt-3 text-2xl font-bold text-slate-900">
                {formatCurrency(summary.monthlyBudget, currency)}
              </p>
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className={`h-full rounded-full transition-all ${
                    summary.budgetUsedPercentage >= 100
                      ? 'bg-rose-600'
                      : summary.budgetUsedPercentage >= 75
                        ? 'bg-amber-500'
                        : 'bg-emerald-500'
                  }`}
                  style={{ width: `${Math.min(100, summary.budgetUsedPercentage || 0)}%` }}
                />
              </div>
              <div className="mt-1.5 flex items-center justify-between text-xs text-slate-500">
                <span>{summary.budgetUsedPercentage}% used</span>
                <span>
                  {summary.remainingBudget >= 0
                    ? `${formatCurrency(summary.remainingBudget, currency)} left`
                    : `Over by ${formatCurrency(Math.abs(summary.remainingBudget), currency)}`}
                </span>
              </div>
            </>
          ) : (
            <div className="mt-3">
              <p className="text-sm font-medium text-slate-500">No monthly limit set</p>
              <Link
                to="/budgets"
                className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-700"
              >
                Set monthly budget <ArrowRight size={13} />
              </Link>
            </div>
          )}
        </div>
      </div>

      {/* Chart + Recent Transactions */}
      <div className="grid grid-cols-1 xl:grid-cols-5 gap-6">
        <div className="card p-5 xl:col-span-3">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Income vs Expenses</h2>
              <p className="text-xs text-slate-500">Computed from stored transactions</p>
            </div>
            <Link
              to="/analytics"
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 inline-flex items-center gap-1"
            >
              Full Analytics <ArrowRight size={14} />
            </Link>
          </div>

          {chartData.length > 0 ? (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="period" tick={{ fontSize: 12, fill: '#64748b' }} />
                  <YAxis tick={{ fontSize: 12, fill: '#64748b' }} />
                  <Tooltip
                    formatter={(value) => formatCurrency(value, currency)}
                    contentStyle={{
                      borderRadius: '12px',
                      border: '1px solid #e2e8f0',
                      boxShadow: '0 4px 12px rgba(15, 23, 42, 0.08)',
                    }}
                  />
                  <Legend />
                  <Bar dataKey="income" name="Income" fill="#10b981" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="expense" name="Expenses" fill="#f43f5e" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyState
              icon={TrendingUp}
              title="No chart data yet"
              description="Add your first income or expense transaction to visualize cash flow trends."
            />
          )}
        </div>

        <div className="card p-5 xl:col-span-2 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Recent Transactions</h2>
              <p className="text-xs text-slate-500">Latest {recent.length} entries</p>
            </div>
            <Link
              to="/transactions"
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 inline-flex items-center gap-1"
            >
              View All <ArrowRight size={14} />
            </Link>
          </div>

          {recent.length > 0 ? (
            <div className="divide-y divide-slate-100 flex-1">
              {recent.map((tx) => {
                const isIncome = tx.type === 'income';
                return (
                  <div key={tx._id} className="py-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <CategoryIcon
                        icon={tx.categoryIcon}
                        color={tx.categoryColor}
                        className="h-9 w-9"
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 truncate">
                          {tx.categoryName}
                        </p>
                        <p className="text-xs text-slate-500 truncate">
                          {tx.note || tx.accountName} • {formatDate(tx.date)}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`text-sm font-semibold shrink-0 ${
                        isIncome ? 'text-emerald-600' : 'text-rose-600'
                      }`}
                    >
                      {isIncome ? '+' : '-'}
                      {formatCurrency(tx.amount, currency)}
                    </span>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="flex-1 flex items-center justify-center py-8 text-center">
              <div>
                <p className="text-sm font-medium text-slate-600">No transactions recorded yet</p>
                <button
                  type="button"
                  onClick={() => setModalOpen(true)}
                  className="btn-secondary mt-3 text-xs"
                >
                  Record first transaction
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      <TransactionFormModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onSubmit={handleAddTransaction}
        categories={categories}
        accounts={accounts}
      />
    </div>
  );
};

export default DashboardPage;

