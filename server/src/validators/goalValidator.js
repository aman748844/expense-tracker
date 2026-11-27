const { z } = require('zod');

const createGoalSchema = z.object({
  name: z.string().trim().min(1, 'Goal name is required').max(100),
  targetAmount: z.coerce.number().min(1, 'Target amount must be at least 1').max(1000000000),
  currentAmount: z.coerce.number().min(0, 'Saved amount cannot be negative').max(1000000000).optional().default(0),
  targetDate: z.coerce.date(),
  note: z.string().trim().max(300).optional().default(''),
  color: z.string().trim().max(20).optional().default('#10b981'),
});

const updateGoalSchema = z
  .object({
    name: z.string().trim().min(1).max(100).optional(),
    targetAmount: z.coerce.number().min(1).max(1000000000).optional(),
    currentAmount: z.coerce.number().min(0).max(1000000000).optional(),
    targetDate: z.coerce.date().optional(),
    note: z.string().trim().max(300).optional(),
    color: z.string().trim().max(20).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided to update',
  });

const contributeGoalSchema = z.object({
  amount: z.coerce.number().positive('Contribution amount must be greater than 0').max(1000000000),
});

module.exports = {
  createGoalSchema,
  updateGoalSchema,
  contributeGoalSchema,
};

