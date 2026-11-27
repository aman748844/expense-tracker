const mongoose = require('mongoose');

const attachmentSchema = new mongoose.Schema(
  {
    filename: {
      type: String,
      trim: true,
      maxlength: 200,
    },
    mimeType: {
      type: String,
      enum: ['image/png', 'image/jpeg', 'image/webp', 'application/pdf'],
    },
    size: {
      type: Number,
      max: 2 * 1024 * 1024, // 2MB max
    },
    data: {
      type: String, // base64 data URI stored directly in MongoDB for persistence across stateless deploys
    },
  },
  { _id: false }
);

const transactionSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: ['income', 'expense'],
      required: [true, 'Transaction type is required'],
    },
    amount: {
      type: Number,
      required: [true, 'Amount is required'],
      min: [0.01, 'Amount must be greater than 0'],
    },
    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      required: [true, 'Category is required'],
    },
    categoryName: {
      type: String,
      required: true,
      trim: true,
    },
    categoryIcon: {
      type: String,
      default: 'tag',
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
      required: [true, 'Account is required'],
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
    date: {
      type: Date,
      required: true,
      default: Date.now,
    },
    attachment: {
      type: attachmentSchema,
      default: null,
    },
    isRecurring: {
      type: Boolean,
      default: false,
    },
    recurringRule: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'RecurringTransaction',
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

transactionSchema.index({ user: 1, date: -1 });
transactionSchema.index({ user: 1, type: 1, date: -1 });
transactionSchema.index({ user: 1, account: 1 });
transactionSchema.index({ user: 1, category: 1 });

module.exports = mongoose.model('Transaction', transactionSchema);

