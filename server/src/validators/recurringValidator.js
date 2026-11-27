const { z } = require('zod');
const { objectIdSchema } = require('./authValidator');
const { FREQUENCIES } = require('../models/RecurringTransaction');

const createRecurringSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(100),
  type: z.enum(['income', 'expense']),
  amount: z.coerce.number().positive('Amount must be greater than 0').max(1000000000),
  category: objectIdSchema,
  account: objectIdSchema,
  note: z.string().trim().max(500).optional().default(''),
  frequency: z.enum(FREQUENCIES),
  startDate: z.coerce.date(),
  endDate: z.coerce.date().nullable().optional().default(null),
  isActive: z.boolean().optional().default(true),
});

const updateRecurringSchema = z
  .object({
    title: z.string().trim().min(1).max(100).optional(),
    type: z.enum(['income', 'expense']).optional(),
    amount: z.coerce.number().positive().max(1000000000).optional(),
    category: objectIdSchema.optional(),
    account: objectIdSchema.optional(),
    note: z.string().trim().max(500).optional(),
    frequency: z.enum(FREQUENCIES).optional(),
    startDate: z.coerce.date().optional(),
    nextRunDate: z.coerce.date().optional(),
    endDate: z.coerce.date().nullable().optional(),
    isActive: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided to update',
  });

module.exports = {
  createRecurringSchema,
  updateRecurringSchema,
};

