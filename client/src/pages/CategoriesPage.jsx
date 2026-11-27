import { useCallback, useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import axiosClient from '../api/axiosClient';
import { useRealtimeSync } from '../context/RealtimeContext';
import { getErrorMessage } from '../utils/formatters';
import { AVAILABLE_ICONS, CategoryIcon } from '../utils/categoryIcons';
import LoadingSpinner from '../components/common/LoadingSpinner';
import ErrorBanner from '../components/common/ErrorBanner';
import Modal from '../components/common/Modal';

const COLORS = ['#f97316', '#0ea5e9', '#ec4899', '#8b5cf6', '#10b981', '#ef4444', '#6366f1'];

const CategoriesPage = () => {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    name: '',
    type: 'expense',
    icon: 'tag',
    color: '#6366f1',
  });
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const loadCategories = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError('');
    try {
      const res = await axiosClient.get('/categories');
      setCategories(res.data.data || []);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load categories.'));
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  useRealtimeSync(
    useCallback(() => {
      loadCategories(true);
    }, [loadCategories])
  );

  const handleCreate = async (e) => {
    e.preventDefault();
    setFormError('');
    if (!form.name.trim()) {
      setFormError('Category name is required.');
      return;
    }

    setSaving(true);
    try {
      await axiosClient.post('/categories', {
        ...form,
        name: form.name.trim(),
      });
      setModalOpen(false);
      setForm({ name: '', type: 'expense', icon: 'tag', color: '#6366f1' });
      await loadCategories(true);
    } catch (err) {
      setFormError(getErrorMessage(err, 'Failed to create category.'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (cat) => {
    if (!window.confirm(`Delete custom category "${cat.name}"?`)) return;
    setError('');
    try {
      await axiosClient.delete(`/categories/${cat._id}`);
      await loadCategories(true);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to delete category.'));
    }
  };

  const expenseCategories = categories.filter((c) => c.type === 'expense');
  const incomeCategories = categories.filter((c) => c.type === 'income');

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Categories</h1>
          <p className="text-sm text-slate-500">
            Default categories plus your own custom Income &amp; Expense categories
          </p>
        </div>
        <button type="button" onClick={() => setModalOpen(true)} className="btn-primary">
          <Plus size={18} />
          Add Custom Category
        </button>
      </div>

      <ErrorBanner message={error} onRetry={() => loadCategories()} />

      {loading ? (
        <LoadingSpinner label="Loading categories..." />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {[
            { title: 'Expense Categories', list: expenseCategories },
            { title: 'Income Categories', list: incomeCategories },
          ].map((section) => (
            <div key={section.title} className="card p-5 space-y-4">
              <h2 className="text-base font-semibold text-slate-900">{section.title}</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {section.list.map((cat) => (
                  <div
                    key={cat._id}
                    className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <CategoryIcon icon={cat.icon} color={cat.color} className="h-9 w-9" />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-900">{cat.name}</p>
                        <p className="text-[11px] text-slate-400">
                          {cat.isDefault ? 'Default' : 'Custom'}
                        </p>
                      </div>
                    </div>
                    {!cat.isDefault && (
                      <button
                        type="button"
                        onClick={() => handleDelete(cat)}
                        aria-label={`Delete ${cat.name}`}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 size={15} />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title="Create Custom Category">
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
                onClick={() => setForm((p) => ({ ...p, type: t }))}
                className={`rounded-lg py-2 text-sm font-semibold capitalize transition ${
                  form.type === t ? 'bg-white text-indigo-600 shadow-xs' : 'text-slate-600'
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          <div>
            <label htmlFor="cat-name" className="block text-sm font-medium text-slate-700 mb-1.5">
              Category Name
            </label>
            <input
              id="cat-name"
              type="text"
              value={form.name}
              onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
              placeholder="e.g., Pet Care, Side Hustle"
              className="input-field"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="cat-icon" className="block text-sm font-medium text-slate-700 mb-1.5">
                Icon
              </label>
              <select
                id="cat-icon"
                value={form.icon}
                onChange={(e) => setForm((p) => ({ ...p, icon: e.target.value }))}
                className="input-field"
              >
                {AVAILABLE_ICONS.map((ic) => (
                  <option key={ic} value={ic}>
                    {ic}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <span className="block text-sm font-medium text-slate-700 mb-1.5">Color</span>
              <div className="flex flex-wrap gap-2 pt-1.5">
                {COLORS.map((col) => (
                  <button
                    key={col}
                    type="button"
                    onClick={() => setForm((p) => ({ ...p, color: col }))}
                    aria-label={`Select color ${col}`}
                    className={`h-6 w-6 rounded-full border-2 ${
                      form.color === col ? 'border-slate-900 scale-110' : 'border-transparent'
                    }`}
                    style={{ backgroundColor: col }}
                  />
                ))}
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? 'Creating...' : 'Create Category'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default CategoriesPage;

