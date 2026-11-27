const Account = require('../models/Account');
const Category = require('../models/Category');

const DEFAULT_ACCOUNTS = [
  { name: 'Cash', type: 'Cash', icon: 'banknote', color: '#10b981', isDefault: true },
  { name: 'Bank Account', type: 'Bank Account', icon: 'landmark', color: '#3b82f6', isDefault: true },
  { name: 'Credit Card', type: 'Credit Card', icon: 'credit-card', color: '#f59e0b', isDefault: true },
  { name: 'Wallet', type: 'Wallet', icon: 'wallet', color: '#8b5cf6', isDefault: true },
  { name: 'Savings', type: 'Savings', icon: 'piggy-bank', color: '#06b6d4', isDefault: true },
];

const DEFAULT_EXPENSE_CATEGORIES = [
  { name: 'Food', type: 'expense', icon: 'utensils', color: '#f97316', isDefault: true },
  { name: 'Travel', type: 'expense', icon: 'plane', color: '#0ea5e9', isDefault: true },
  { name: 'Shopping', type: 'expense', icon: 'shopping-bag', color: '#ec4899', isDefault: true },
  { name: 'Bills', type: 'expense', icon: 'receipt', color: '#eab308', isDefault: true },
  { name: 'Rent', type: 'expense', icon: 'home', color: '#8b5cf6', isDefault: true },
  { name: 'Entertainment', type: 'expense', icon: 'film', color: '#a855f7', isDefault: true },
  { name: 'Health', type: 'expense', icon: 'heart-pulse', color: '#ef4444', isDefault: true },
  { name: 'Education', type: 'expense', icon: 'graduation-cap', color: '#3b82f6', isDefault: true },
  { name: 'Subscription', type: 'expense', icon: 'repeat', color: '#14b8a6', isDefault: true },
  { name: 'Other', type: 'expense', icon: 'tag', color: '#64748b', isDefault: true },
];

const DEFAULT_INCOME_CATEGORIES = [
  { name: 'Salary', type: 'income', icon: 'briefcase', color: '#10b981', isDefault: true },
  { name: 'Freelance', type: 'income', icon: 'laptop', color: '#06b6d4', isDefault: true },
  { name: 'Business', type: 'income', icon: 'building-2', color: '#3b82f6', isDefault: true },
  { name: 'Investment', type: 'income', icon: 'trending-up', color: '#8b5cf6', isDefault: true },
  { name: 'Gift', type: 'income', icon: 'gift', color: '#ec4899', isDefault: true },
  { name: 'Other', type: 'income', icon: 'tag', color: '#64748b', isDefault: true },
];

/**
 * Seed default accounts and categories in MongoDB for a newly registered user.
 */
const seedUserDefaults = async (userId) => {
  const accounts = DEFAULT_ACCOUNTS.map((acc) => ({ ...acc, user: userId }));
  const categories = [...DEFAULT_EXPENSE_CATEGORIES, ...DEFAULT_INCOME_CATEGORIES].map((cat) => ({
    ...cat,
    user: userId,
  }));

  await Promise.all([
    Account.insertMany(accounts, { ordered: false }).catch(() => {}),
    Category.insertMany(categories, { ordered: false }).catch(() => {}),
  ]);
};

module.exports = {
  seedUserDefaults,
  DEFAULT_ACCOUNTS,
  DEFAULT_EXPENSE_CATEGORIES,
  DEFAULT_INCOME_CATEGORIES,
};

