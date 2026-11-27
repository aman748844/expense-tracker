const { z } = require('zod');
const { ACCOUNT_TYPES } = require('../models/Account');

const createAccountSchema = z.object({
  name: z.string().trim().min(1, 'Account name is required').max(60),
  type: z.enum(ACCOUNT_TYPES),
  initialBalance: z.coerce.number().min(-1000000000).max(1000000000).optional().default(0),
  color: z.string().trim().max(20).optional().default('#3b82f6'),
  icon: z.string().trim().max(30).optional().default('wallet'),
});

const updateAccountSchema = z
  .object({
    name: z.string().trim().min(1).max(60).optional(),
    type: z.enum(ACCOUNT_TYPES).optional(),
    initialBalance: z.coerce.number().min(-1000000000).max(1000000000).optional(),
    color: z.string().trim().max(20).optional(),
    icon: z.string().trim().max(30).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided to update',
  });

module.exports = {
  createAccountSchema,
  updateAccountSchema,
};

