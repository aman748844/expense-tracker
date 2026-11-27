import { useCallback, useEffect, useState } from 'react';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Legend,
} from 'recharts';
import { BarChart3, PieChart as PieIcon } from 'lucide-react';
import axiosClient from '../api/axiosClient';
import { useAuth } from '../context/AuthContext';
import { useRealtimeSync } from '../context/RealtimeContext';
import { formatCurrency, getErrorMessage } from '../utils/formatters';
import LoadingSpinner from '../components/common/LoadingSpinner';
import ErrorBanner from '../components/common/ErrorBanner';
import EmptyState from '../components/common/EmptyState';

const RANGES = [
  { key: 'week', label: 'Week' },
  { key: 'month', label: 'Month' },
  { key: '3months', label: '3 Months' },
  { key: 'year', label: 'Year' },
];

const AnalyticsPage = () => {
  const { user } = useAuth();
  const currency = user?.currency || 'USD';

  const [range, setRange] = useState('month');
  const [chartType, setChartType] = useState('bar');
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadAnalytics = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      setError('');
      try {
        const res = await axiosClient.get('/analytics', { params: { range } });
        setAnalytics(res.data.data);
      } catch (err) {
        setError(getErrorMessage(err, 'Failed to load analytics.'));
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [range]
  );

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  useRealtimeSync(
    useCallback(() => {
      loadAnalytics(true);
    }, [loadAnalytics])
  );

  const monthly = analytics?.monthlySummary || { income: 0, expenses: 0, netSavings: 0 };
  const breakdown = analytics?.expenseBreakdown || [];
  const trends = analytics?.trends || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Analytics</h1>
          <p className="text-sm text-slate-500">
            Live insights computed directly from your stored MongoDB transactions
          </p>
        </div>

        {/* Range Switcher */}
        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-xs">
          {RANGES.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setRange(item.key)}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                range === item.key
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <ErrorBanner message={error} onRetry={() => loadAnalytics()} />

      {loading ? (
        <LoadingSpinner label="Computing analytics..." />
      ) : (
        <>
          {/* Monthly Summary KPIs */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="card p-5">
              <span className="text-sm font-medium text-slate-500">Monthly Income</span>
              <p className="mt-2 text-2xl font-bold text-emerald-600">
                {formatCurrency(monthly.income, currency)}
              </p>
            </div>
            <div className="card p-5">
              <span className="text-sm font-medium text-slate-500">Monthly Expenses</span>
              <p className="mt-2 text-2xl font-bold text-rose-600">
                {formatCurrency(monthly.expenses, currency)}
              </p>
            </div>
            <div className="card p-5">
              <span className="text-sm font-medium text-slate-500">Net Savings (This Month)</span>
              <p
                className={`mt-2 text-2xl font-bold ${
                  monthly.netSavings >= 0 ? 'text-indigo-600' : 'text-rose-600'
                }`}
              >
                {formatCurrency(monthly.netSavings, currency)}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            {/* Category Breakdown Donut */}
            <div className="card p-5">
              <h2 className="text-base font-semibold text-slate-900">
                Category-wise Expense Breakdown
              </h2>
              <p className="text-xs text-slate-500 mb-4">
                Distribution across expense categories for selected range
              </p>

              {breakdown.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={breakdown}
                          dataKey="total"
                          nameKey="name"
                          cx="50%"
                          cy="50%"
                          innerRadius={55}
                          outerRadius={88}
                          paddingAngle={3}
                        >
                          {breakdown.map((entry) => (
                            <Cell key={entry.name} fill={entry.color || '#6366f1'} />
                          ))}
                        </Pie>
                        <Tooltip formatter={(val) => formatCurrency(val, currency)} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
                    {breakdown.map((item) => (
                      <div key={item.name} className="flex items-center justify-between text-sm">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="h-3 w-3 rounded-full shrink-0"
                            style={{ backgroundColor: item.color }}
                          />
                          <span className="truncate font-medium text-slate-700">{item.name}</span>
                        </div>
                        <div className="text-right shrink-0 ml-2">
                          <span className="font-semibold text-slate-900">
                            {formatCurrency(item.total, currency)}
                          </span>
                          <span className="ml-1.5 text-xs text-slate-400">
                            ({item.percentage}%)
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <EmptyState
                  icon={PieIcon}
                  title="No expenses in this period"
                  description="Expense distribution will appear once expenses are recorded in this range."
                />
              )}
            </div>

            {/* Spending Trends Over Time */}
            <div className="card p-5">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    Spending Trends Over Time
                  </h2>
                  <p className="text-xs text-slate-500">Income vs expense trajectory</p>
                </div>
                <div className="inline-flex rounded-lg bg-slate-100 p-0.5 text-xs font-medium">
                  <button
                    type="button"
                    onClick={() => setChartType('bar')}
                    className={`rounded-md px-2.5 py-1 ${
                      chartType === 'bar' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
                    }`}
                  >
                    Bar
                  </button>
                  <button
                    type="button"
                    onClick={() => setChartType('line')}
                    className={`rounded-md px-2.5 py-1 ${
                      chartType === 'line' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
                    }`}
                  >
                    Line
                  </button>
                </div>
              </div>

              {trends.length > 0 ? (
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    {chartType === 'bar' ? (
                      <BarChart data={trends}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                        <XAxis dataKey="period" tick={{ fontSize: 11, fill: '#64748b' }} />
                        <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                        <Tooltip formatter={(val) => formatCurrency(val, currency)} />
                        <Legend />
                        <Bar dataKey="income" name="Income" fill="#10b981" radius={[4, 4, 0, 0]} />
                        <Bar
                          dataKey="expense"
                          name="Expenses"
                          fill="#f43f5e"
                          radius={[4, 4, 0, 0]}
                        />
                      </BarChart>
                    ) : (
                      <LineChart data={trends}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                        <XAxis dataKey="period" tick={{ fontSize: 11, fill: '#64748b' }} />
                        <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                        <Tooltip formatter={(val) => formatCurrency(val, currency)} />
                        <Legend />
                        <Line
                          type="monotone"
                          dataKey="income"
                          name="Income"
                          stroke="#10b981"
                          strokeWidth={2.5}
                          dot={{ r: 3 }}
                        />
                        <Line
                          type="monotone"
                          dataKey="expense"
                          name="Expenses"
                          stroke="#f43f5e"
                          strokeWidth={2.5}
                          dot={{ r: 3 }}
                        />
                      </LineChart>
                    )}
                  </ResponsiveContainer>
                </div>
              ) : (
                <EmptyState
                  icon={BarChart3}
                  title="No trend data yet"
                  description="Add transactions to view income and spending trends across time."
                />
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default AnalyticsPage;

