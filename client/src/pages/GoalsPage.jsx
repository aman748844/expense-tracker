import { useCallback, useEffect, useState } from 'react';
import { Edit2, Plus, Target, Trash2 } from 'lucide-react';
import axiosClient from '../api/axiosClient';
import { useAuth } from '../context/AuthContext';
import { useRealtimeSync } from '../context/RealtimeContext';
import { formatCurrency, formatDate, getErrorMessage, toInputDate } from '../utils/formatters';
import LoadingSpinner from '../components/common/LoadingSpinner';
import ErrorBanner from '../components/common/ErrorBanner';
import EmptyState from '../components/common/EmptyState';
import Modal from '../components/common/Modal';

const GoalsPage = () => {
  const { user } = useAuth();
  const currency = user?.currency || 'USD';

  const [goals, setGoals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({
    name: '',
    targetAmount: '',
    currentAmount: '0',
    targetDate: toInputDate(),
    note: '',
  });
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const [contributeGoal, setContributeGoal] = useState(null);
  const [contributionAmount, setContributionAmount] = useState('');

  const loadGoals = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError('');
    try {
      const res = await axiosClient.get('/goals');
      setGoals(res.data.data || []);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load savings goals.'));
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadGoals();
  }, [loadGoals]);

  useRealtimeSync(
    useCallback(() => {
      loadGoals(true);
    }, [loadGoals])
  );

  const openCreate = () => {
    setEditing(null);
    setForm({
      name: '',
      targetAmount: '',
      currentAmount: '0',
      targetDate: toInputDate(),
      note: '',
    });
    setFormError('');
    setModalOpen(true);
  };

  const openEdit = (goal) => {
    setEditing(goal);
    setForm({
      name: goal.name,
      targetAmount: String(goal.targetAmount),
      currentAmount: String(goal.currentAmount),
      targetDate: toInputDate(goal.targetDate),
      note: goal.note || '',
    });
    setFormError('');
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setFormError('');
    if (!form.name.trim()) {
      setFormError('Goal name is required.');
      return;
    }
    if (!Number(form.targetAmount) || Number(form.targetAmount) < 1) {
      setFormError('Target amount must be at least 1.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        targetAmount: Number(form.targetAmount),
        currentAmount: Number(form.currentAmount) || 0,
        targetDate: form.targetDate,
        note: form.note.trim(),
      };
      if (editing) {
        await axiosClient.put(`/goals/${editing._id}`, payload);
      } else {
        await axiosClient.post('/goals', payload);
      }
      setModalOpen(false);
      await loadGoals(true);
    } catch (err) {
      setFormError(getErrorMessage(err, 'Failed to save savings goal.'));
    } finally {
      setSaving(false);
    }
  };

  const handleContribute = async (e) => {
    e.preventDefault();
    if (!contributeGoal) return;
    const amt = Number(contributionAmount);
    if (!amt || amt <= 0) return;
    try {
      await axiosClient.post(`/goals/${contributeGoal._id}/contribute`, { amount: amt });
      setContributeGoal(null);
      setContributionAmount('');
      await loadGoals(true);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to add contribution.'));
    }
  };

  const handleDelete = async (goal) => {
    if (!window.confirm(`Delete goal "${goal.name}"?`)) return;
    try {
      await axiosClient.delete(`/goals/${goal._id}`);
      await loadGoals(true);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to delete savings goal.'));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Savings Goals</h1>
          <p className="text-sm text-slate-500">
            Track milestones toward your financial targets with live progress tracking
          </p>
        </div>
        <button type="button" onClick={openCreate} className="btn-primary">
          <Plus size={18} />
          Add Savings Goal
        </button>
      </div>

      <ErrorBanner message={error} onRetry={() => loadGoals()} />

      {loading ? (
        <LoadingSpinner label="Loading savings goals..." />
      ) : goals.length === 0 ? (
        <EmptyState
          icon={Target}
          title="No savings goals yet"
          description="Create a goal like Emergency Fund or New Laptop and track your progress."
          action={
            <button type="button" onClick={openCreate} className="btn-primary">
              Create Savings Goal
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {goals.map((goal) => (
            <div key={goal._id} className="card p-5 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-base font-semibold text-slate-900">{goal.name}</h3>
                  <p className="text-xs text-slate-500">
                    Target Date: {formatDate(goal.targetDate)}
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => openEdit(goal)}
                    aria-label={`Edit ${goal.name}`}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-indigo-600"
                  >
                    <Edit2 size={15} />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(goal)}
                    aria-label={`Delete ${goal.name}`}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-sm font-medium text-slate-700">
                  Target {formatCurrency(goal.targetAmount, currency)} / Saved{' '}
                  <span className="font-bold text-emerald-600">
                    {formatCurrency(goal.currentAmount, currency)}
                  </span>{' '}
                  / Progress <span className="font-bold text-indigo-600">{goal.progress}%</span>
                </p>
                <div className="h-3 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-emerald-500 transition-all"
                    style={{ width: `${goal.progress}%` }}
                  />
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-slate-100 pt-3">
                <span className="text-xs text-slate-500">
                  {goal.remainingAmount > 0
                    ? `${formatCurrency(goal.remainingAmount, currency)} remaining`
                    : 'Goal achieved!'}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setContributeGoal(goal);
                    setContributionAmount('');
                  }}
                  className="btn-secondary px-3 py-1.5 text-xs"
                >
                  + Add Contribution
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Savings Goal' : 'New Savings Goal'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          {formError && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
              {formError}
            </div>
          )}
          <div>
            <label htmlFor="goal-name" className="block text-sm font-medium text-slate-700 mb-1.5">
              Goal Name
            </label>
            <input
              id="goal-name"
              type="text"
              value={form.name}
              onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
              placeholder="e.g., New Laptop"
              className="input-field"
              required
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="goal-target" className="block text-sm font-medium text-slate-700 mb-1.5">
                Target Amount
              </label>
              <input
                id="goal-target"
                type="number"
                min="1"
                step="0.01"
                value={form.targetAmount}
                onChange={(e) => setForm((p) => ({ ...p, targetAmount: e.target.value }))}
                className="input-field"
                required
              />
            </div>
            <div>
              <label htmlFor="goal-saved" className="block text-sm font-medium text-slate-700 mb-1.5">
                Current Saved
              </label>
              <input
                id="goal-saved"
                type="number"
                min="0"
                step="0.01"
                value={form.currentAmount}
                onChange={(e) => setForm((p) => ({ ...p, currentAmount: e.target.value }))}
                className="input-field"
              />
            </div>
          </div>
          <div>
            <label htmlFor="goal-date" className="block text-sm font-medium text-slate-700 mb-1.5">
              Target Date
            </label>
            <input
              id="goal-date"
              type="date"
              value={form.targetDate}
              onChange={(e) => setForm((p) => ({ ...p, targetDate: e.target.value }))}
              className="input-field"
              required
            />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? 'Saving...' : 'Save Goal'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={Boolean(contributeGoal)}
        onClose={() => setContributeGoal(null)}
        title={`Contribute to ${contributeGoal?.name || ''}`}
      >
        <form onSubmit={handleContribute} className="space-y-4">
          <div>
            <label htmlFor="contrib-amt" className="block text-sm font-medium text-slate-700 mb-1.5">
              Amount to Add
            </label>
            <input
              id="contrib-amt"
              type="number"
              min="0.01"
              step="0.01"
              value={contributionAmount}
              onChange={(e) => setContributionAmount(e.target.value)}
              placeholder="100"
              className="input-field"
              required
            />
          </div>
          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setContributeGoal(null)}
              className="btn-secondary"
            >
              Cancel
            </button>
            <button type="submit" className="btn-primary">
              Add Contribution
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default GoalsPage;

