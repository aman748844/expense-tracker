import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi } from 'vitest';
import TransactionList from '../components/transactions/TransactionList';

const sampleTransactions = [
  {
    _id: 'tx-1',
    type: 'expense',
    amount: 25,
    categoryName: 'Food',
    categoryIcon: 'utensils',
    categoryColor: '#f97316',
    accountName: 'Cash',
    note: 'Lunch',
    date: '2026-07-01T00:00:00.000Z',
    isRecurring: false,
  },
  {
    _id: 'tx-2',
    type: 'income',
    amount: 2500,
    categoryName: 'Salary',
    categoryIcon: 'briefcase',
    categoryColor: '#10b981',
    accountName: 'Bank Account',
    note: 'Monthly Salary',
    date: '2026-07-02T00:00:00.000Z',
    isRecurring: true,
  },
];

describe('TransactionList', () => {
  it('renders loading and empty states properly', () => {
    const { rerender } = render(<TransactionList loading />);
    expect(screen.getByRole('status')).toHaveTextContent(/loading transactions/i);

    rerender(<TransactionList loading={false} transactions={[]} />);
    expect(screen.getByText(/no transactions found/i)).toBeInTheDocument();
  });

  it('renders transactions, pagination controls, and edit/delete handlers', async () => {
    const user = userEvent.setup();
    const onPageChange = vi.fn();
    const onEdit = vi.fn();
    const onDelete = vi.fn();

    render(
      <TransactionList
        transactions={sampleTransactions}
        pagination={{
          page: 1,
          totalPages: 3,
          total: 25,
          hasPrevPage: false,
          hasNextPage: true,
        }}
        onPageChange={onPageChange}
        onEdit={onEdit}
        onDelete={onDelete}
      />
    );

    expect(screen.getAllByText('Food').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Salary').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Lunch').length).toBeGreaterThan(0);

    await user.click(screen.getByRole('button', { name: /next/i }));
    expect(onPageChange).toHaveBeenCalledWith(2);

    await user.click(screen.getByRole('button', { name: /edit food transaction/i }));
    expect(onEdit).toHaveBeenCalledWith(sampleTransactions[0]);

    await user.click(screen.getByRole('button', { name: /delete salary transaction/i }));
    expect(onDelete).toHaveBeenCalledWith(sampleTransactions[1]);
  });
});

