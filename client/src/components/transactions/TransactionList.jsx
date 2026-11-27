import {
  ArrowDownLeft,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Edit2,
  Paperclip,
  Repeat,
  Trash2,
} from 'lucide-react';
import { CategoryIcon } from '../../utils/categoryIcons';
import { formatCurrency, formatDate } from '../../utils/formatters';
import LoadingSpinner from '../common/LoadingSpinner';
import EmptyState from '../common/EmptyState';

const TransactionList = ({
  transactions = [],
  pagination = { page: 1, totalPages: 1, total: 0, hasPrevPage: false, hasNextPage: false },
  loading = false,
  currency = 'USD',
  onPageChange,
  onEdit,
  onDelete,
  onCreateClick,
}) => {
  if (loading) {
    return (
      <div className="card p-6">
        <LoadingSpinner label="Loading transactions..." />
      </div>
    );
  }

  if (!transactions.length) {
    return (
      <EmptyState
        icon={ArrowUpRight}
        title="No transactions found"
        description="Try adjusting your filters or record a new income or expense transaction."
        action={
          onCreateClick && (
            <button type="button" onClick={onCreateClick} className="btn-primary">
              Add Transaction
            </button>
          )
        }
      />
    );
  }

  return (
    <div className="card overflow-hidden">
      {/* Desktop Table */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-100 bg-slate-50/70 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <th className="px-5 py-3.5">Category</th>
              <th className="px-5 py-3.5">Note</th>
              <th className="px-5 py-3.5">Date</th>
              <th className="px-5 py-3.5">Account</th>
              <th className="px-5 py-3.5 text-right">Amount</th>
              <th className="px-5 py-3.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-sm">
            {transactions.map((tx) => {
              const isIncome = tx.type === 'income';
              return (
                <tr key={tx._id} className="hover:bg-slate-50/70 transition">
                  <td className="px-5 py-3.5">
                    <div className="flex items-center gap-3">
                      <CategoryIcon
                        icon={tx.categoryIcon}
                        color={tx.categoryColor}
                        className="h-9 w-9"
                      />
                      <div>
                        <p className="font-semibold text-slate-900">{tx.categoryName}</p>
                        <span
                          className={`inline-flex items-center gap-1 text-xs font-medium ${
                            isIncome ? 'text-emerald-600' : 'text-rose-600'
                          }`}
                        >
                          {isIncome ? <ArrowDownLeft size={12} /> : <ArrowUpRight size={12} />}
                          {isIncome ? 'Income' : 'Expense'}
                        </span>
                      </div>
                    </div>
                  </td>
                  <td className="px-5 py-3.5 text-slate-600 max-w-xs">
                    <div className="flex items-center gap-2">
                      <span className="truncate">{tx.note || '—'}</span>
                      {tx.isRecurring && (
                        <span
                          title="Recurring transaction"
                          className="inline-flex items-center rounded-md bg-indigo-50 px-1.5 py-0.5 text-[11px] font-medium text-indigo-700"
                        >
                          <Repeat size={11} className="mr-1" />
                          Recurring
                        </span>
                      )}
                      {tx.attachment?.data && (
                        <a
                          href={tx.attachment.data}
                          download={tx.attachment.filename || 'receipt'}
                          title={`Download ${tx.attachment.filename}`}
                          className="text-indigo-600 hover:text-indigo-700"
                        >
                          <Paperclip size={14} />
                        </a>
                      )}
                    </div>
                  </td>
                  <td className="px-5 py-3.5 text-slate-600 whitespace-nowrap">
                    {formatDate(tx.date)}
                  </td>
                  <td className="px-5 py-3.5">
                    <span className="inline-flex rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">
                      {tx.accountName}
                    </span>
                  </td>
                  <td
                    className={`px-5 py-3.5 text-right font-semibold whitespace-nowrap ${
                      isIncome ? 'text-emerald-600' : 'text-rose-600'
                    }`}
                  >
                    {isIncome ? '+' : '-'}
                    {formatCurrency(tx.amount, currency)}
                  </td>
                  <td className="px-5 py-3.5 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onEdit(tx)}
                        aria-label={`Edit ${tx.categoryName} transaction`}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-indigo-50 hover:text-indigo-600 transition"
                      >
                        <Edit2 size={16} />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDelete(tx)}
                        aria-label={`Delete ${tx.categoryName} transaction`}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Mobile Cards */}
      <div className="md:hidden divide-y divide-slate-100">
        {transactions.map((tx) => {
          const isIncome = tx.type === 'income';
          return (
            <div key={tx._id} className="p-4 flex items-start justify-between gap-3">
              <div className="flex items-start gap-3 min-w-0">
                <CategoryIcon
                  icon={tx.categoryIcon}
                  color={tx.categoryColor}
                  className="h-10 w-10 mt-0.5"
                />
                <div className="min-w-0">
                  <p className="font-semibold text-slate-900 truncate">{tx.categoryName}</p>
                  <p className="text-xs text-slate-500 truncate">{tx.note || 'No note'}</p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span>{formatDate(tx.date)}</span>
                    <span>•</span>
                    <span>{tx.accountName}</span>
                  </div>
                </div>
              </div>
              <div className="flex flex-col items-end gap-2 shrink-0">
                <span
                  className={`text-sm font-bold ${
                    isIncome ? 'text-emerald-600' : 'text-rose-600'
                  }`}
                >
                  {isIncome ? '+' : '-'}
                  {formatCurrency(tx.amount, currency)}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onEdit(tx)}
                    aria-label="Edit transaction"
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-indigo-600"
                  >
                    <Edit2 size={15} />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(tx)}
                    aria-label="Delete transaction"
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-rose-600"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Backend Pagination Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/50 px-5 py-3.5 text-sm">
        <p className="text-slate-500">
          Page <span className="font-semibold text-slate-800">{pagination.page}</span> of{' '}
          <span className="font-semibold text-slate-800">{pagination.totalPages}</span> (
          {pagination.total} total)
        </p>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={!pagination.hasPrevPage}
            onClick={() => onPageChange(pagination.page - 1)}
            className="btn-secondary px-3 py-1.5 text-xs"
          >
            <ChevronLeft size={15} />
            Previous
          </button>
          <button
            type="button"
            disabled={!pagination.hasNextPage}
            onClick={() => onPageChange(pagination.page + 1)}
            className="btn-secondary px-3 py-1.5 text-xs"
          >
            Next
            <ChevronRight size={15} />
          </button>
        </div>
      </div>
    </div>
  );
};

export default TransactionList;

