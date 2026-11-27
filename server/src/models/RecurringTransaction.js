const mongoose = require('mongoose');

const FREQUENCIES = ['daily', 'weekly', 'monthly', 'yearly'];

const recurringTransactionSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Title is required'],
      trim: true,
      maxlength: [100, 'Title cannot exceed 100 characters'],
    },
    type: {
      type: String,
      enum: ['income', 'expense'],
      required: true,
    },
    amount: {
      type: Number,
      required: true,
      min: [0.01, 'Amount must be greater than 0'],
    },
    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      required: true,
    },
    categoryName: {
      type: String,
      required: true,
      trim: true,
    },
    categoryIcon: {
      type: String,
      default: 'repeat',
      trim: true,
    },
    categoryColor: {
      type: String,
      default: '#6366f1',
      trim: true,
    },
    account: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Account',
      required: true,
    },
    accountName: {
      type: String,
      required: true,
      trim: true,
    },
    note: {
      type: String,
      trim: true,
      default: '',
      maxlength: [500, 'Note cannot exceed 500 characters'],
    },
    frequency: {
      type: String,
      enum: FREQUENCIES,
      required: true,
    },
    startDate: {
      type: Date,
      required: true,
    },
    nextRunDate: {
      type: Date,
      required: true,
      index: true,
    },
    lastRunDate: {
      type: Date,
      default: null,
    },
    endDate: {
      type: Date,
      default: null,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

recurringTransactionSchema.index({ user: 1, isActive: 1, nextRunDate: 1 });

module.exports = mongoose.model('RecurringTransaction', recurringTransactionSchema);
module.exports.FREQUENCIES = FREQUENCIES;

