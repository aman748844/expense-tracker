import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, PiggyBank, Plus, Trash2 } from 'lucide-react';
import axiosClient from '../api/axiosClient';
import { useAuth } from '../context/AuthContext';
import { useRealtimeSync } from '../context/RealtimeContext';
import { formatCurrency, getCurrentMonthStr, getErrorMessage } from '../utils/formatters';
import { CategoryIcon } from '../utils/categoryIcons';
import LoadingSpinner from '../components/common/LoadingSpinner';
import ErrorBanner from '../components/common/ErrorBanner';
import Modal from '../components/common/Modal';

const getBarColor = (pct) => {
  if (pct >= 100) return 'bg-rose-600';
  if (pct >= 90) return 'bg-rose-500';
  if (pct >= 75) return 'bg-amber-500';
  if (pct >= 50) return 'bg-yellow-500';
  return 'bg-emerald-500';
};

const BudgetsPage = () => {
  const { user } = useAuth();
  const currency = user?.currency || 'USD';

  const [month, setMonth] = useState(getCurrentMonthStr);
  const [summary, setSummary] = useState(null);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [budgetForm, setBudgetForm] = useState({ category: '', limit: '' });
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const loadBudgets = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      setError('');
      try {
        const [budgetRes, catRes] = await Promise.all([
          axiosClient.get('/budgets', { params: { month } }),
          axiosClient.get('/categories', { params: { type: 'expense' } }),
        ]);
        setSummary(budgetRes.data.data);
        setCategories(catRes.data.data || []);
      } catch (err) {
        setError(getErrorMessage(err, 'Failed to load budgets.'));
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [month]
  );

  useEffect(() => {
    loadBudgets();
  }, [loadBudgets]);

  useRealtimeSync(
    useCallback(() => {
      loadBudgets(true);
    }, [loadBudgets])
  );

  const openModal = (categoryId = '', currentLimit = '') => {
    setBudgetForm({
      category: categoryId || '',
      limit: currentLimit ? String(currentLimit) : '',
    });
    setFormError('');
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setFormError('');
    const limitNum = Number(budgetForm.limit);
    if (!limitNum || limitNum < 1) {
      setFormError('Budget limit must be at least 1.');
      return;
    }

    setSaving(true);
    try {
      const res = await axiosClient.put('/budgets', {
        month,
        category: budgetForm.category || null,
        limit: limitNum,
      });
      setSummary(res.data.data);
      setModalOpen(false);
    } catch (err) {
      setFormError(getErrorMessage(err, 'Failed to save budget.'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (budgetId) => {
    if (!budgetId || !window.confirm('Remove this budget limit?')) return;
    try {
      await axiosClient.delete(`/budgets/${budgetId}`);
      await loadBudgets(true);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to delete budget.'));
    }
  };

  const overall = summary?.overall;
  const categoryBudgets = summary?.categoryBudgets || [];
  const alerts = summary?.alerts || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Budgets</h1>
          <p className="text-sm text-slate-500">
            Monthly overall &amp; per-category spending limits with 50%, 75%, 90%, and 100%+ alerts
          </p>
        </div>
        <div className="flex items-center gap-3">
          <input
            type="month"
            aria-label="Select budget month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="input-field w-auto"
          />
          <button type="button" onClick={() => openModal('', '')} className="btn-primary">
            <Plus size={18} />
            Set Budget
          </button>
        </div>
      </div>

      <ErrorBanner message={error} onRetry={() => loadBudgets()} />

      {alerts.length > 0 && (
        <div className="space-y-2">
          {alerts.map((alert, idx) => (
            <div
              key={`${alert.scope}-${idx}`}
              className={`flex items-center gap-2.5 rounded-2xl border px-4 py-3 text-sm font-medium ${
                alert.level >= 90
                  ? 'border-rose-200 bg-rose-50 text-rose-800'
                  : 'border-amber-200 bg-amber-50 text-amber-800'
              }`}
            >
              <AlertTriangle size={18} className="shrink-0" />
              <span>{alert.message}</span>
            </div>
          ))}
        </div>
      )}

      {loading ? (
        <LoadingSpinner label="Loading budgets..." />
      ) : (
        <>
          {/* Overall Monthly Budget */}
          <div className="card p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
                  <PiggyBank size={22} />
                </span>
                <div>
                  <h2 className="text-lg font-semibold text-slate-900">
                    {summary?.monthName} Overall Monthly Budget
                  </h2>
                  <p className="text-xs text-slate-500">
                    Tracks all expenses across every category for {month}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => openModal('', overall?.limit || '')}
                  className="btn-secondary text-xs"
                >
                  {overall?.limit ? 'Edit Overall Limit' : 'Set Overall Limit'}
                </button>
                {overall?._id && (
                  <button
                    type="button"
                    onClick={() => handleDelete(overall._id)}
                    aria-label="Delete overall budget"
                    className="rounded-xl p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                  >
                    <Trash2 size={16} />
                  </button>
                )}
              </div>
            </div>

            {overall?.limit > 0 ? (
              <div className="space-y-2">
                <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
                  <span className="font-semibold text-slate-900">
                    {formatCurrency(overall.spent, currency)} spent of{' '}
                    {formatCurrency(overall.limit, currency)}
                  </span>
                  <span className="font-semibold text-slate-700">{overall.percentage}%</span>
                </div>
                <div className="h-3 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={`h-full rounded-full transition-all ${getBarColor(overall.percentage)}`}
                    style={{ width: `${Math.min(100, overall.percentage)}%` }}
                  />
                </div>
                <p className="text-xs text-slate-500">
                  {overall.remaining >= 0
                    ? `${formatCurrency(overall.remaining, currency)} remaining for ${summary?.monthName}`
                    : `Budget exceeded by ${formatCurrency(Math.abs(overall.remaining), currency)}`}
                </p>
              </div>
            ) : (
              <p className="text-sm text-slate-500">
                No overall budget set for {summary?.monthName}. Set a limit to enable threshold alerts.
              </p>
            )}
          </div>

          {/* Per-Category Budgets */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-slate-900">Per-Category Budgets</h2>
              <button
                type="button"
                onClick={() => openModal(categories[0]?._id || '', '')}
                className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
              >
                + Add Category Budget
              </button>
            </div>

            {categoryBudgets.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {categoryBudgets.map((cb) => (
                  <div key={cb._id} className="card p-5 space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <CategoryIcon
                          icon={cb.category?.icon}
                          color={cb.category?.color}
                          className="h-9 w-9"
                        />
                        <div>
                          <h3 className="font-semibold text-slate-900">{cb.categoryName}</h3>
                          <p className="text-xs text-slate-500">
                            {formatCurrency(cb.spent, currency)} / {formatCurrency(cb.limit, currency)}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openModal(cb.category?._id || cb.category, cb.limit)}
                          className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(cb._id)}
                          aria-label={`Delete ${cb.categoryName} budget`}
                          className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </div>

                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className={`h-full rounded-full transition-all ${getBarColor(cb.percentage)}`}
                        style={{ width: `${Math.min(100, cb.percentage)}%` }}
                      />
                    </div>

                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span>{cb.percentage}% used</span>
                      <span>
                        {cb.remaining >= 0
                          ? `${formatCurrency(cb.remaining, currency)} left`
                          : `Exceeded by ${formatCurrency(Math.abs(cb.remaining), currency)}`}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="card p-6 text-center text-sm text-slate-500">
                No per-category budgets configured for {summary?.monthName}. Add one to track specific categories like Food or Shopping independently.
              </div>
            )}
          </div>
        </>
      )}

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title="Configure Budget">
        <form onSubmit={handleSave} className="space-y-4">
          {formError && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
              {formError}
            </div>
          )}
          <div>
            <label htmlFor="budget-scope" className="block text-sm font-medium text-slate-700 mb-1.5">
              Budget Scope
            </label>
            <select
              id="budget-scope"
              value={budgetForm.category}
              onChange={(e) => setBudgetForm((p) => ({ ...p, category: e.target.value }))}
              className="input-field"
            >
              <option value="">Overall Monthly Budget ({month})</option>
              {categories.map((cat) => (
                <option key={cat._id} value={cat._id}>
                  Category: {cat.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="budget-limit" className="block text-sm font-medium text-slate-700 mb-1.5">
              Monthly Limit
            </label>
            <input
              id="budget-limit"
              type="number"
              min="1"
              step="0.01"
              value={budgetForm.limit}
              onChange={(e) => setBudgetForm((p) => ({ ...p, limit: e.target.value }))}
              placeholder="e.g., 1500"
              className="input-field"
              required
            />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? 'Saving...' : 'Save Budget'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default BudgetsPage;

