import { useEffect, useState } from 'react';
import { Paperclip, Repeat, Trash2 } from 'lucide-react';
import Modal from '../common/Modal';
import { toInputDate } from '../../utils/formatters';

const MAX_ATTACHMENT_BYTES = 2 * 1024 * 1024;
const ALLOWED_MIME_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'application/pdf'];

const TransactionFormModal = ({
  isOpen,
  onClose,
  onSubmit,
  categories = [],
  accounts = [],
  initialData = null,
}) => {
  const isEditing = Boolean(initialData?._id);

  const [type, setType] = useState('expense');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('');
  const [account, setAccount] = useState('');
  const [date, setDate] = useState(() => toInputDate());
  const [note, setNote] = useState('');
  const [attachment, setAttachment] = useState(null);
  const [isRecurring, setIsRecurring] = useState(false);
  const [frequency, setFrequency] = useState('monthly');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const filteredCategories = categories.filter((c) => c.type === type);

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    if (initialData) {
      setType(initialData.type || 'expense');
      setAmount(String(initialData.amount ?? ''));
      setCategory(initialData.category?._id || initialData.category || '');
      setAccount(initialData.account?._id || initialData.account || '');
      setDate(toInputDate(initialData.date || new Date()));
      setNote(initialData.note || '');
      setAttachment(initialData.attachment || null);
      setIsRecurring(Boolean(initialData.isRecurring));
      setFrequency('monthly');
    } else {
      setType('expense');
      setAmount('');
      const firstExpenseCat = categories.find((c) => c.type === 'expense');
      setCategory(firstExpenseCat?._id || '');
      setAccount(accounts[0]?._id || '');
      setDate(toInputDate());
      setNote('');
      setAttachment(null);
      setIsRecurring(false);
      setFrequency('monthly');
    }
  }, [isOpen, initialData, categories, accounts]);

  const handleTypeChange = (nextType) => {
    setType(nextType);
    const matching = categories.filter((c) => c.type === nextType);
    if (!matching.some((c) => c._id === category)) {
      setCategory(matching[0]?._id || '');
    }
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');

    if (!ALLOWED_MIME_TYPES.includes(file.type)) {
      setError('Attachment must be PNG, JPEG, WEBP, or PDF.');
      return;
    }
    if (file.size > MAX_ATTACHMENT_BYTES) {
      setError('Attachment size must be 2MB or less.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      setAttachment({
        filename: file.name,
        mimeType: file.type,
        size: file.size,
        data: reader.result,
      });
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const numericAmount = Number(amount);
    if (!numericAmount || numericAmount <= 0) {
      setError('Amount must be greater than 0.');
      return;
    }
    if (!category) {
      setError('Please select a category.');
      return;
    }
    if (!account) {
      setError('Please select an account.');
      return;
    }
    if (!date) {
      setError('Please select a valid date.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        type,
        amount: numericAmount,
        category,
        account,
        date,
        note: note.trim(),
        attachment,
        isRecurring,
        ...(isRecurring && !isEditing ? { frequency } : {}),
      };
      await onSubmit(payload, initialData?._id);
      onClose();
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || 'Failed to save transaction.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? 'Edit Transaction' : 'Add Transaction'}
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {error && (
          <div
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
          >
            {error}
          </div>
        )}

        {/* Type Switcher */}
        <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => handleTypeChange('expense')}
            className={`rounded-lg py-2 text-sm font-semibold transition ${
              type === 'expense'
                ? 'bg-white text-rose-600 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Expense
          </button>
          <button
            type="button"
            onClick={() => handleTypeChange('income')}
            className={`rounded-lg py-2 text-sm font-semibold transition ${
              type === 'income'
                ? 'bg-white text-emerald-600 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Income
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="tx-amount" className="block text-sm font-medium text-slate-700 mb-1.5">
              Amount
            </label>
            <input
              id="tx-amount"
              name="amount"
              type="number"
              step="0.01"
              min="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0.00"
              className="input-field"
              required
            />
          </div>

          <div>
            <label htmlFor="tx-date" className="block text-sm font-medium text-slate-700 mb-1.5">
              Date
            </label>
            <input
              id="tx-date"
              name="date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="input-field"
              required
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="tx-category" className="block text-sm font-medium text-slate-700 mb-1.5">
              Category
            </label>
            <select
              id="tx-category"
              name="category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="input-field"
              required
            >
              <option value="">Select category</option>
              {filteredCategories.map((cat) => (
                <option key={cat._id} value={cat._id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="tx-account" className="block text-sm font-medium text-slate-700 mb-1.5">
              Account / Wallet
            </label>
            <select
              id="tx-account"
              name="account"
              value={account}
              onChange={(e) => setAccount(e.target.value)}
              className="input-field"
              required
            >
              <option value="">Select account</option>
              {accounts.map((acc) => (
                <option key={acc._id} value={acc._id}>
                  {acc.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="tx-note" className="block text-sm font-medium text-slate-700 mb-1.5">
            Note (optional)
          </label>
          <input
            id="tx-note"
            name="note"
            type="text"
            maxLength={500}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="e.g., Team lunch, Monthly rent, Salary"
            className="input-field"
          />
        </div>

        {/* Optional Attachment */}
        <div>
          <label htmlFor="tx-attachment" className="block text-sm font-medium text-slate-700 mb-1.5">
            Receipt / Attachment (optional)
          </label>
          {attachment ? (
            <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm">
              <div className="flex items-center gap-2 min-w-0">
                <Paperclip size={16} className="text-indigo-600 shrink-0" />
                <span className="truncate font-medium text-slate-700">{attachment.filename}</span>
              </div>
              <button
                type="button"
                onClick={() => setAttachment(null)}
                className="text-rose-600 hover:text-rose-700 p-1"
                aria-label="Remove attachment"
              >
                <Trash2 size={16} />
              </button>
            </div>
          ) : (
            <input
              id="tx-attachment"
              type="file"
              accept="image/png,image/jpeg,image/webp,application/pdf"
              onChange={handleFileChange}
              className="block w-full text-sm text-slate-500 file:mr-3 file:rounded-lg file:border-0 file:bg-indigo-50 file:px-3.5 file:py-2 file:text-xs file:font-semibold file:text-indigo-700 hover:file:bg-indigo-100"
            />
          )}
        </div>

        {/* Recurring Toggle */}
        <div className="rounded-xl border border-slate-200 p-3.5 space-y-3">
          <div className="flex items-center justify-between">
            <label htmlFor="tx-recurring" className="flex items-center gap-2 text-sm font-medium text-slate-700">
              <Repeat size={16} className="text-indigo-600" />
              Recurring transaction
            </label>
            <input
              id="tx-recurring"
              type="checkbox"
              checked={isRecurring}
              onChange={(e) => setIsRecurring(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
          </div>

          {isRecurring && !isEditing && (
            <div>
              <label htmlFor="tx-frequency" className="block text-xs font-medium text-slate-500 mb-1">
                Recurrence Frequency
              </label>
              <select
                id="tx-frequency"
                value={frequency}
                onChange={(e) => setFrequency(e.target.value)}
                className="input-field"
              >
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
                <option value="yearly">Yearly</option>
              </select>
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-3 pt-2">
          <button type="button" onClick={onClose} className="btn-secondary">
            Cancel
          </button>
          <button type="submit" disabled={submitting} className="btn-primary">
            {submitting ? 'Saving...' : isEditing ? 'Update Transaction' : 'Save Transaction'}
          </button>
        </div>
      </form>
    </Modal>
  );
};

export default TransactionFormModal;