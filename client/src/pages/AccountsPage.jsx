import { useCallback, useEffect, useState } from 'react';
import { Edit2, Plus, Trash2, Wallet } from 'lucide-react';
import axiosClient from '../api/axiosClient';
import { useAuth } from '../context/AuthContext';
import { useRealtimeSync } from '../context/RealtimeContext';
import { formatCurrency, getErrorMessage } from '../utils/formatters';
import { CategoryIcon } from '../utils/categoryIcons';
import LoadingSpinner from '../components/common/LoadingSpinner';
import ErrorBanner from '../components/common/ErrorBanner';
import Modal from '../components/common/Modal';

const ACCOUNT_TYPES = ['Cash', 'Bank Account', 'Credit Card', 'Wallet', 'Savings'];

const TYPE_META = {
  Cash: { icon: 'banknote', color: '#10b981' },
  'Bank Account': { icon: 'landmark', color: '#3b82f6' },
  'Credit Card': { icon: 'credit-card', color: '#f59e0b' },
  Wallet: { icon: 'wallet', color: '#8b5cf6' },
  Savings: { icon: 'piggy-bank', color: '#06b6d4' },
};

const AccountsPage = () => {
  const { user } = useAuth();
  const currency = user?.currency || 'USD';

  const [accounts, setAccounts] = useState([]);
  const [summary, setSummary] = useState({ combinedBalance: 0, totalIncome: 0, totalExpenses: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ name: '', type: 'Bank Account', initialBalance: '0' });
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const loadAccounts = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError('');
    try {
      const res = await axiosClient.get('/accounts');
      setAccounts(res.data.data || []);
      setSummary(res.data.summary || { combinedBalance: 0, totalIncome: 0, totalExpenses: 0 });
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load accounts.'));
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAccounts();
  }, [loadAccounts]);

  useRealtimeSync(
    useCallback(() => {
      loadAccounts(true);
    }, [loadAccounts])
  );

  const openCreate = () => {
    setEditing(null);
    setForm({ name: '', type: 'Bank Account', initialBalance: '0' });
    setFormError('');
    setModalOpen(true);
  };

  const openEdit = (acc) => {
    setEditing(acc);
    setForm({
      name: acc.name,
      type: acc.type,
      initialBalance: String(acc.initialBalance ?? 0),
    });
    setFormError('');
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setFormError('');
    if (!form.name.trim()) {
      setFormError('Account name is required.');
      return;
    }

    setSaving(true);
    try {
      const meta = TYPE_META[form.type] || TYPE_META.Wallet;
      const payload = {
        name: form.name.trim(),
        type: form.type,
        initialBalance: Number(form.initialBalance) || 0,
        icon: meta.icon,
        color: meta.color,
      };
      if (editing) {
        await axiosClient.put(`/accounts/${editing._id}`, payload);
      } else {
        await axiosClient.post('/accounts', payload);
      }
      setModalOpen(false);
      await loadAccounts(true);
    } catch (err) {
      setFormError(getErrorMessage(err, 'Failed to save account.'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (acc) => {
    if (!window.confirm(`Delete account "${acc.name}"?`)) return;
    setError('');
    try {
      await axiosClient.delete(`/accounts/${acc._id}`);
      await loadAccounts(true);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to delete account.'));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Accounts &amp; Wallets</h1>
          <p className="text-sm text-slate-500">
            Track individual balances across Cash, Bank Accounts, Credit Cards, Wallets &amp; Savings
          </p>
        </div>
        <button type="button" onClick={openCreate} className="btn-primary">
          <Plus size={18} />
          Add Account
        </button>
      </div>

      <ErrorBanner message={error} onRetry={() => loadAccounts()} />

      {/* Combined Total Card */}
      <div className="card bg-gradient-to-r from-indigo-600 to-indigo-700 p-6 text-white">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-indigo-100">Combined Net Balance</p>
            <p className="mt-1 text-3xl font-bold">
              {formatCurrency(summary.combinedBalance, currency)}
            </p>
          </div>
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/15">
            <Wallet size={24} />
          </div>
        </div>
      </div>

      {loading ? (
        <LoadingSpinner label="Loading accounts..." />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {accounts.map((acc) => (
            <div key={acc._id} className="card p-5 flex flex-col justify-between gap-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <CategoryIcon icon={acc.icon} color={acc.color} className="h-10 w-10" />
                  <div>
                    <h3 className="font-semibold text-slate-900">{acc.name}</h3>
                    <p className="text-xs text-slate-500">{acc.type}</p>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => openEdit(acc)}
                    aria-label={`Edit ${acc.name}`}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-indigo-600"
                  >
                    <Edit2 size={15} />
                  </button>
                  {!acc.isDefault && (
                    <button
                      type="button"
                      onClick={() => handleDelete(acc)}
                      aria-label={`Delete ${acc.name}`}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 size={15} />
                    </button>
                  )}
                </div>
              </div>

              <div>
                <p className="text-xs font-medium text-slate-500">Current Balance</p>
                <p className="mt-0.5 text-2xl font-bold text-slate-900">
                  {formatCurrency(acc.balance, currency)}
                </p>
                <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3 text-xs">
                  <span className="text-emerald-600 font-medium">
                    +{formatCurrency(acc.income, currency)} in
                  </span>
                  <span className="text-rose-600 font-medium">
                    -{formatCurrency(acc.expenses, currency)} out
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Account' : 'New Account'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          {formError && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
              {formError}
            </div>
          )}
          <div>
            <label htmlFor="acc-name" className="block text-sm font-medium text-slate-700 mb-1.5">
              Account Name
            </label>
            <input
              id="acc-name"
              type="text"
              value={form.name}
              onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
              placeholder="e.g., Main Checking, Travel Wallet"
              className="input-field"
              required
            />
          </div>
          <div>
            <label htmlFor="acc-type" className="block text-sm font-medium text-slate-700 mb-1.5">
              Account Type
            </label>
            <select
              id="acc-type"
              value={form.type}
              onChange={(e) => setForm((p) => ({ ...p, type: e.target.value }))}
              className="input-field"
            >
              {ACCOUNT_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="acc-init" className="block text-sm font-medium text-slate-700 mb-1.5">
              Opening Balance
            </label>
            <input
              id="acc-init"
              type="number"
              step="0.01"
              value={form.initialBalance}
              onChange={(e) => setForm((p) => ({ ...p, initialBalance: e.target.value }))}
              className="input-field"
            />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Account'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default AccountsPage;

