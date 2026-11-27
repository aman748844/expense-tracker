const { z } = require('zod');
const { objectIdSchema } = require('./authValidator');
const { FREQUENCIES } = require('../models/RecurringTransaction');

const attachmentSchema = z
  .object({
    filename: z.string().trim().min(1).max(200),
    mimeType: z.enum(['image/png', 'image/jpeg', 'image/webp', 'application/pdf']),
    size: z.number().int().positive().max(2 * 1024 * 1024, 'Attachment must be 2MB or smaller'),
    data: z
      .string()
      .regex(
        /^data:(image\/(png|jpeg|webp)|application\/pdf);base64,[A-Za-z0-9+/=]+$/,
        'Invalid attachment data format'
      ),
  })
  .nullable()
  .optional();

const createTransactionSchema = z.object({
  type: z.enum(['income', 'expense']),
  amount: z.coerce.number().positive('Amount must be greater than 0').max(1000000000),
  category: objectIdSchema,
  account: objectIdSchema,
  note: z.string().trim().max(500).optional().default(''),
  date: z.coerce.date().optional(),
  attachment: attachmentSchema,
  isRecurring: z.boolean().optional().default(false),
  frequency: z.enum(FREQUENCIES).optional().default('monthly'),
  endDate: z.coerce.date().nullable().optional(),
});

const updateTransactionSchema = z
  .object({
    type: z.enum(['income', 'expense']).optional(),
    amount: z.coerce.number().positive('Amount must be greater than 0').max(1000000000).optional(),
    category: objectIdSchema.optional(),
    account: objectIdSchema.optional(),
    note: z.string().trim().max(500).optional(),
    date: z.coerce.date().optional(),
    attachment: attachmentSchema,
    isRecurring: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided to update',
  });

const listTransactionsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  type: z.enum(['income', 'expense']).optional(),
  category: objectIdSchema.optional(),
  account: objectIdSchema.optional(),
  startDate: z.coerce.date().optional(),
  endDate: z.coerce.date().optional(),
  minAmount: z.coerce.number().min(0).optional(),
  maxAmount: z.coerce.number().min(0).optional(),
  search: z.string().trim().max(100).optional(),
  sortBy: z.enum(['date', 'amount', 'createdAt']).default('date'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

const exportTransactionsQuerySchema = listTransactionsQuerySchema.omit({
  page: true,
  limit: true,
});

const idParamSchema = z.object({
  id: objectIdSchema,
});

module.exports = {
  createTransactionSchema,
  updateTransactionSchema,
  listTransactionsQuerySchema,
  exportTransactionsQuerySchema,
  idParamSchema,
};

