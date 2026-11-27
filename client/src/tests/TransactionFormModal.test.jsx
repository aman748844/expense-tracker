import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi } from 'vitest';
import TransactionFormModal from '../components/transactions/TransactionFormModal';

const mockCategories = [
  { _id: 'cat-food', name: 'Food', type: 'expense' },
  { _id: 'cat-travel', name: 'Travel', type: 'expense' },
  { _id: 'cat-salary', name: 'Salary', type: 'income' },
];

const mockAccounts = [
  { _id: 'acc-cash', name: 'Cash' },
  { _id: 'acc-bank', name: 'Bank Account' },
];

describe('TransactionFormModal', () => {
  it('defaults date to today, validates positive amount, and submits payload', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockResolvedValue({});
    const onClose = vi.fn();
    const today = new Date().toISOString().slice(0, 10);

    render(
      <TransactionFormModal
        isOpen
        onClose={onClose}
        onSubmit={onSubmit}
        categories={mockCategories}
        accounts={mockAccounts}
      />
    );

    expect(screen.getByLabelText(/date/i)).toHaveValue(today);

    // Try submitting without amount
    await user.click(screen.getByRole('button', { name: /save transaction/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(/greater than 0/i);
    expect(onSubmit).not.toHaveBeenCalled();

    // Fill valid expense + recurring toggle
    await user.type(screen.getByLabelText(/amount/i), '42.50');
    await user.type(screen.getByLabelText(/note/i), 'Team Lunch');
    await user.click(screen.getByLabelText(/recurring transaction/i));
    expect(screen.getByLabelText(/recurrence frequency/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /save transaction/i }));

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'expense',
        amount: 42.5,
        category: 'cat-food',
        account: 'acc-cash',
        note: 'Team Lunch',
        date: today,
        isRecurring: true,
        frequency: 'monthly',
      }),
      undefined
    );
  });

  it('switches category options when toggling between Expense and Income', async () => {
    const user = userEvent.setup();
    render(
      <TransactionFormModal
        isOpen
        onClose={vi.fn()}
        onSubmit={vi.fn()}
        categories={mockCategories}
        accounts={mockAccounts}
      />
    );

    await user.click(screen.getByRole('button', { name: 'Income' }));
    const categorySelect = screen.getByLabelText(/category/i);
    expect(categorySelect).toHaveValue('cat-salary');
  });
});

