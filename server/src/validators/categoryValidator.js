const { z } = require('zod');

const createCategorySchema = z.object({
  name: z.string().trim().min(1, 'Category name is required').max(50),
  type: z.enum(['income', 'expense']),
  icon: z.string().trim().max(30).optional().default('tag'),
  color: z.string().trim().max(20).optional().default('#6366f1'),
});

const updateCategorySchema = z
  .object({
    name: z.string().trim().min(1).max(50).optional(),
    icon: z.string().trim().max(30).optional(),
    color: z.string().trim().max(20).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided to update',
  });

module.exports = {
  createCategorySchema,
  updateCategorySchema,
};

