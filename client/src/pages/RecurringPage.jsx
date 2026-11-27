import { useCallback, useEffect, useState } from 'react';
import { Pause, Play, Plus, RefreshCw, Repeat, Trash2 } from 'lucide-react';
import axiosClient from '../api/axiosClient';
import { useAuth } from '../context/AuthContext';
import { useRealtimeSync } from '../context/RealtimeContext';
import { formatCurrency, formatDate, getErrorMessage, toInputDate } from '../utils/formatters';
import { CategoryIcon } from '../utils/categoryIcons';
import LoadingSpinner from '../components/common/LoadingSpinner';
import ErrorBanner from '../components/common/ErrorBanner';
import EmptyState from '../components/common/EmptyState';
import Modal from '../components/common/Modal';

const RecurringPage = () => {
  const { user } = useAuth();
  const currency = user?.currency || 'USD';

  const [rules, setRules] = useState([]);
  const [categories, setCategories] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    title: '',
    type: 'expense',
    amount: '',
    category: '',
    account: '',
    frequency: 'monthly',
    startDate: toInputDate(),
    note: '',
  });
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const loadAll = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError('');
    try {
      const [recRes, catRes, accRes] = await Promise.all([
        axiosClient.get('/recurring'),
        axiosClient.get('/categories'),
        axiosClient.get('/accounts'),
      ]);
      setRules(recRes.data.data || []);
      setCategories(catRes.data.data || []);
      setAccounts(accRes.data.data || []);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load recurring transactions.'));
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useRealtimeSync(
    useCallback(() => {
      loadAll(true);
    }, [loadAll])
  );

  const openModal = () => {
    const firstExpense = categories.find((c) => c.type === 'expense');
    setForm({
      title: '',
      type: 'expense',
      amount: '',
      category: firstExpense?._id || '',
      account: accounts[0]?._id || '',
      frequency: 'monthly',
      startDate: toInputDate(),
      note: '',
    });
    setFormError('');
    setModalOpen(true);
  };

  const handleTypeChange = (nextType) => {
    const matching = categories.filter((c) => c.type === nextType);
    setForm((prev) => ({
      ...prev,
      type: nextType,
      category: matching.some((c) => c._id === prev.category)
        ? prev.category
        : matching[0]?._id || '',
    }));
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setFormError('');
    if (!form.title.trim()) {
      setFormError('Title is required.');
      return;
    }
    if (!Number(form.amount) || Number(form.amount) <= 0) {
      setFormError('Amount must be greater than 0.');
      return;
    }

    setSaving(true);
    try {
      await axiosClient.post('/recurring', {
        ...form,
        title: form.title.trim(),
        amount: Number(form.amount),
      });
      setModalOpen(false);
      await loadAll(true);
    } catch (err) {
      setFormError(getErrorMessage(err, 'Failed to create recurring rule.'));
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (rule) => {
    try {
      await axiosClient.put(`/recurring/${rule._id}`, { isActive: !rule.isActive });
      await loadAll(true);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to update rule status.'));
    }
  };

  const handleDelete = async (rule) => {
    if (!window.confirm(`Delete recurring rule "${rule.title}"?`)) return;
    try {
      await axiosClient.delete(`/recurring/${rule._id}`);
      await loadAll(true);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to delete recurring rule.'));
    }
  };

  const handleRunDue = async () => {
    setStatusMsg('');
    try {
      const res = await axiosClient.post('/recurring/process');
      setStatusMsg(res.data.message);
      await loadAll(true);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to process due recurring transactions.'));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Recurring Transactions</h1>
          <p className="text-sm text-slate-500">
            Automate Rent, Salary, Netflix, or EMI with Daily, Weekly, Monthly, or Yearly schedules
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button type="button" onClick={handleRunDue} className="btn-secondary">
            <RefreshCw size={16} />
            Check Due Now
          </button>
          <button type="button" onClick={openModal} className="btn-primary">
            <Plus size={18} />
            Add Recurring Rule
          </button>
        </div>
      </div>

      <ErrorBanner message={error} onRetry={() => loadAll()} />

      {statusMsg && (
        <div className="rounded-2xl border border-indigo-200 bg-indigo-50 px-4 py-3 text-sm font-medium text-indigo-800">
          {statusMsg}
        </div>
      )}

      {loading ? (
        <LoadingSpinner label="Loading recurring schedules..." />
      ) : rules.length === 0 ? (
        <EmptyState
          icon={Repeat}
          title="No recurring rules yet"
          description="Set up automated recurring bills, subscriptions, or salary deposits."
          action={
            <button type="button" onClick={openModal} className="btn-primary">
              Create Recurring Rule
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {rules.map((rule) => {
            const isIncome = rule.type === 'income';
            return (
              <div key={rule._id} className="card p-5 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <CategoryIcon
                      icon={rule.categoryIcon}
                      color={rule.categoryColor}
                      className="h-10 w-10"
                    />
                    <div>
                      <h3 className="font-semibold text-slate-900">{rule.title}</h3>
                      <p className="text-xs text-slate-500">
                        {rule.categoryName} • {rule.accountName} •{' '}
                        <span className="capitalize font-medium text-indigo-600">
                          {rule.frequency}
                        </span>
                      </p>
                    </div>
                  </div>
                  <span
                    className={`text-base font-bold ${
                      isIncome ? 'text-emerald-600' : 'text-rose-600'
                    }`}
                  >
                    {isIncome ? '+' : '-'}
                    {formatCurrency(rule.amount, currency)}
                  </span>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500">
                  <div>
                    <span>Next run: </span>
                    <span className="font-semibold text-slate-700">
                      {formatDate(rule.nextRunDate)}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded-full px-2.5 py-0.5 font-semibold ${
                        rule.isActive
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      {rule.isActive ? 'Active' : 'Paused'}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleToggleActive(rule)}
                      title={rule.isActive ? 'Pause rule' : 'Resume rule'}
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                    >
                      {rule.isActive ? <Pause size={15} /> : <Play size={15} />}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(rule)}
                      title="Delete rule"
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title="New Recurring Rule">
        <form onSubmit={handleCreate} className="space-y-4">
          {formError && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1">
            {['expense', 'income'].map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => handleTypeChange(t)}
                className={`rounded-lg py-2 text-sm font-semibold capitalize transition ${
                  form.type === t ? 'bg-white text-indigo-600 shadow-xs' : 'text-slate-600'
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          <div>
            <label htmlFor="rec-title" className="block text-sm font-medium text-slate-700 mb-1.5">
              Title
            </label>
            <input
              id="rec-title"
              type="text"
              value={form.title}
              onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
              placeholder="e.g., Monthly Rent, Netflix, Salary"
              className="input-field"
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="rec-amount" className="block text-sm font-medium text-slate-700 mb-1.5">
                Amount
              </label>
              <input
                id="rec-amount"
                type="number"
                step="0.01"
                min="0.01"
                value={form.amount}
                onChange={(e) => setForm((p) => ({ ...p, amount: e.target.value }))}
                className="input-field"
                required
              />
            </div>
            <div>
              <label htmlFor="rec-freq" className="block text-sm font-medium text-slate-700 mb-1.5">
                Frequency
              </label>
              <select
                id="rec-freq"
                value={form.frequency}
                onChange={(e) => setForm((p) => ({ ...p, frequency: e.target.value }))}
                className="input-field"
              >
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
                <option value="yearly">Yearly</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="rec-cat" className="block text-sm font-medium text-slate-700 mb-1.5">
                Category
              </label>
              <select
                id="rec-cat"
                value={form.category}
                onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
                className="input-field"
              >
                {categories
                  .filter((c) => c.type === form.type)
                  .map((c) => (
                    <option key={c._id} value={c._id}>
                      {c.name}
                    </option>
                  ))}
              </select>
            </div>
            <div>
              <label htmlFor="rec-acc" className="block text-sm font-medium text-slate-700 mb-1.5">
                Account
              </label>
              <select
                id="rec-acc"
                value={form.account}
                onChange={(e) => setForm((p) => ({ ...p, account: e.target.value }))}
                className="input-field"
              >
                {accounts.map((a) => (
                  <option key={a._id} value={a._id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="rec-start" className="block text-sm font-medium text-slate-700 mb-1.5">
              Start Date
            </label>
            <input
              id="rec-start"
              type="date"
              value={form.startDate}
              onChange={(e) => setForm((p) => ({ ...p, startDate: e.target.value }))}
              className="input-field"
            />
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? 'Saving...' : 'Create Schedule'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default RecurringPage;

