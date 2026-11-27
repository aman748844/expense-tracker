const Category = require('../models/Category');
const Transaction = require('../models/Transaction');
const { AppError, asyncHandler } = require('../utils/errors');
const { emitUserUpdate } = require('../services/realtimeService');

const getCategories = asyncHandler(async (req, res) => {
  const filter = { user: req.user._id };
  if (req.query.type === 'income' || req.query.type === 'expense') {
    filter.type = req.query.type;
  }

  const categories = await Category.find(filter)
    .sort({ isDefault: -1, name: 1 })
    .lean();

  res.status(200).json({
    success: true,
    data: categories,
  });
});

const createCategory = asyncHandler(async (req, res) => {
  const payload = req.validated.body;
  const category = await Category.create({
    ...payload,
    user: req.user._id,
    isDefault: false,
  });

  emitUserUpdate(req.user._id, 'categories', 'created', { id: category._id });

  res.status(201).json({
    success: true,
    message: 'Category created successfully.',
    data: category,
  });
});

const updateCategory = asyncHandler(async (req, res) => {
  const { id } = req.validated.params;
  const updates = req.validated.body;

  const category = await Category.findOne({ _id: id, user: req.user._id });
  if (!category) {
    throw new AppError('Category not found.', 404);
  }

  Object.assign(category, updates);
  await category.save();

  await Transaction.updateMany(
    { user: req.user._id, category: category._id },
    {
      $set: {
        categoryName: category.name,
        categoryIcon: category.icon,
        categoryColor: category.color,
      },
    }
  );

  emitUserUpdate(req.user._id, 'categories', 'updated', { id: category._id });

  res.status(200).json({
    success: true,
    message: 'Category updated successfully.',
    data: category,
  });
});

const deleteCategory = asyncHandler(async (req, res) => {
  const { id } = req.validated.params;

  const category = await Category.findOne({ _id: id, user: req.user._id });
  if (!category) {
    throw new AppError('Category not found.', 404);
  }

  if (category.isDefault) {
    throw new AppError('Default categories cannot be deleted.', 400);
  }

  const txCount = await Transaction.countDocuments({ user: req.user._id, category: category._id });
  if (txCount > 0) {
    throw new AppError(
      'Cannot delete a category with existing transactions. Reassign those transactions first.',
      400
    );
  }

  await category.deleteOne();
  emitUserUpdate(req.user._id, 'categories', 'deleted', { id: category._id });

  res.status(200).json({
    success: true,
    message: 'Category deleted successfully.',
  });
});

module.exports = {
  getCategories,
  createCategory,
  updateCategory,
  deleteCategory,
};

