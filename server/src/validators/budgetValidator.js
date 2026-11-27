const { z } = require('zod');
const { objectIdSchema } = require('./authValidator');

const monthRegex = /^\d{4}-(0[1-9]|1[0-2])$/;

const upsertBudgetSchema = z.object({
  month: z.string().regex(monthRegex, 'Month must be in YYYY-MM format'),
  category: objectIdSchema.nullable().optional().default(null),
  limit: z.coerce.number().min(1, 'Budget limit must be at least 1').max(1000000000),
});

const budgetQuerySchema = z.object({
  month: z.string().regex(monthRegex, 'Month must be in YYYY-MM format').optional(),
});

module.exports = {
  upsertBudgetSchema,
  budgetQuerySchema,
};

