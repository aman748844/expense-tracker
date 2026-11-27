import { useCallback, useEffect, useState } from 'react';
import { Download, Filter, Plus, RotateCcw, Search } from 'lucide-react';
import axiosClient from '../api/axiosClient';
import { useAuth } from '../context/AuthContext';
import { useRealtimeSync } from '../context/RealtimeContext';
import { getErrorMessage } from '../utils/formatters';
import ErrorBanner from '../components/common/ErrorBanner';
import TransactionList from '../components/transactions/TransactionList';
import TransactionFormModal from '../components/transactions/TransactionFormModal';

const INITIAL_FILTERS = {
  search: '',
  type: '',
  category: '',
  account: '',
  startDate: '',
  endDate: '',
  minAmount: '',
  maxAmount: '',
};

const TransactionsPage = () => {
  const { user } = useAuth();
  const currency = user?.currency || 'USD';

  const [transactions, setTransactions] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 1,
    hasNextPage: false,
    hasPrevPage: false,
  });
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [page, setPage] = useState(1);

  const [categories, setCategories] = useState([]);
  const [accounts, setAccounts] = useState([]);

  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState(null);

  const buildQueryParams = useCallback(
    (includePagination = true) => {
      const params = {};
      if (includePagination) {
        params.page = page;
        params.limit = 10;
      }
      if (filters.search.trim()) params.search = filters.search.trim();
      if (filters.type) params.type = filters.type;
      if (filters.category) params.category = filters.category;
      if (filters.account) params.account = filters.account;
      if (filters.startDate) params.startDate = filters.startDate;
      if (filters.endDate) params.endDate = filters.endDate;
      if (filters.minAmount !== '') params.minAmount = filters.minAmount;
      if (filters.maxAmount !== '') params.maxAmount = filters.maxAmount;
      return params;
    },
    [filters, page]
  );

  const fetchTransactions = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      setError('');
      try {
        const res = await axiosClient.get('/transactions', {
          params: buildQueryParams(true),
        });
        setTransactions(res.data.data || []);
        setPagination(res.data.pagination);
      } catch (err) {
        setError(getErrorMessage(err, 'Failed to load transactions.'));
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [buildQueryParams]
  );

  const fetchMetadata = useCallback(async () => {
    try {
      const [catRes, accRes] = await Promise.all([
        axiosClient.get('/categories'),
        axiosClient.get('/accounts'),
      ]);
      setCategories(catRes.data.data || []);
      setAccounts(accRes.data.data || []);
    } catch {
      // Metadata errors are surfaced through primary call if needed
    }
  }, []);

  useEffect(() => {
    fetchMetadata();
  }, [fetchMetadata]);

  useEffect(() => {
    fetchTransactions();
  }, [fetchTransactions]);

  useRealtimeSync(
    useCallback(() => {
      fetchTransactions(true);
    }, [fetchTransactions])
  );

  const handleFilterChange = (field, value) => {
    setFilters((prev) => ({ ...prev, [field]: value }));
    setPage(1);
  };

  const handleResetFilters = () => {
    setFilters(INITIAL_FILTERS);
    setPage(1);
  };

  const handleSaveTransaction = async (payload, id) => {
    if (id) {
      await axiosClient.put(`/transactions/${id}`, payload);
    } else {
      await axiosClient.post('/transactions', payload);
    }
    await fetchTransactions(true);
  };

  const handleDeleteTransaction = async (tx) => {
    if (!window.confirm(`Delete ${tx.categoryName} transaction?`)) return;
    setError('');
    try {
      await axiosClient.delete(`/transactions/${tx._id}`);
      await fetchTransactions(true);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to delete transaction.'));
    }
  };

  const handleExportCsv = async () => {
    setExporting(true);
    setError('');
    try {
      const res = await axiosClient.get('/transactions/export/csv', {
        params: buildQueryParams(false),
        responseType: 'blob',
      });
      const blob = new Blob([res.data], { type: 'text/csv;charset=utf-8;' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `transactions-${new Date().toISOString().slice(0, 10)}.csv`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to export CSV.'));
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Transaction History</h1>
          <p className="text-sm text-slate-500">
            Filter, search, export CSV, and manage all your transactions
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={exporting}
            className="btn-secondary"
          >
            <Download size={17} />
            {exporting ? 'Exporting...' : 'Export CSV'}
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingTx(null);
              setModalOpen(true);
            }}
            className="btn-primary"
          >
            <Plus size={18} />
            Add Transaction
          </button>
        </div>
      </div>

      {/* Filters Card */}
      <div className="card p-4 sm:p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-700">
            <Filter size={16} className="text-indigo-600" />
            <span>Filters &amp; Search</span>
          </div>
          <button
            type="button"
            onClick={handleResetFilters}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-indigo-600"
          >
            <RotateCcw size={13} />
            Reset
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              aria-label="Search transactions"
              value={filters.search}
              onChange={(e) => handleFilterChange('search', e.target.value)}
              placeholder="Search note, category, or amount..."
              className="input-field pl-9"
            />
          </div>

          <select
            aria-label="Filter by type"
            value={filters.type}
            onChange={(e) => handleFilterChange('type', e.target.value)}
            className="input-field"
          >
            <option value="">All Types (Income &amp; Expense)</option>
            <option value="expense">Expense</option>
            <option value="income">Income</option>
          </select>

          <select
            aria-label="Filter by category"
            value={filters.category}
            onChange={(e) => handleFilterChange('category', e.target.value)}
            className="input-field"
          >
            <option value="">All Categories</option>
            {categories
              .filter((c) => !filters.type || c.type === filters.type)
              .map((cat) => (
                <option key={cat._id} value={cat._id}>
                  {cat.name} ({cat.type})
                </option>
              ))}
          </select>

          <select
            aria-label="Filter by account"
            value={filters.account}
            onChange={(e) => handleFilterChange('account', e.target.value)}
            className="input-field"
          >
            <option value="">All Accounts</option>
            {accounts.map((acc) => (
              <option key={acc._id} value={acc._id}>
                {acc.name}
              </option>
            ))}
          </select>

          <div>
            <label htmlFor="filter-start" className="block text-xs text-slate-500 mb-1">
              From Date
            </label>
            <input
              id="filter-start"
              type="date"
              value={filters.startDate}
              onChange={(e) => handleFilterChange('startDate', e.target.value)}
              className="input-field"
            />
          </div>

          <div>
            <label htmlFor="filter-end" className="block text-xs text-slate-500 mb-1">
              To Date
            </label>
            <input
              id="filter-end"
              type="date"
              value={filters.endDate}
              onChange={(e) => handleFilterChange('endDate', e.target.value)}
              className="input-field"
            />
          </div>

          <div>
            <label htmlFor="filter-min" className="block text-xs text-slate-500 mb-1">
              Min Amount
            </label>
            <input
              id="filter-min"
              type="number"
              min="0"
              step="0.01"
              value={filters.minAmount}
              onChange={(e) => handleFilterChange('minAmount', e.target.value)}
              placeholder="0"
              className="input-field"
            />
          </div>

          <div>
            <label htmlFor="filter-max" className="block text-xs text-slate-500 mb-1">
              Max Amount
            </label>
            <input
              id="filter-max"
              type="number"
              min="0"
              step="0.01"
              value={filters.maxAmount}
              onChange={(e) => handleFilterChange('maxAmount', e.target.value)}
              placeholder="Any"
              className="input-field"
            />
          </div>
        </div>
      </div>

      <ErrorBanner message={error} onRetry={() => fetchTransactions()} />

      <TransactionList
        transactions={transactions}
        pagination={pagination}
        loading={loading}
        currency={currency}
        onPageChange={(nextPage) => setPage(nextPage)}
        onEdit={(tx) => {
          setEditingTx(tx);
          setModalOpen(true);
        }}
        onDelete={handleDeleteTransaction}
        onCreateClick={() => {
          setEditingTx(null);
          setModalOpen(true);
        }}
      />

      <TransactionFormModal
        isOpen={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditingTx(null);
        }}
        onSubmit={handleSaveTransaction}
        categories={categories}
        accounts={accounts}
        initialData={editingTx}
      />
    </div>
  );
};

export default TransactionsPage;

