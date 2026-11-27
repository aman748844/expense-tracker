const RecurringTransaction = require('../models/RecurringTransaction');
const Transaction = require('../models/Transaction');
const { emitUserUpdate } = require('./realtimeService');

/**
 * Compute the next occurrence date based on frequency.
 */
const computeNextRunDate = (currentDate, frequency) => {
  const next = new Date(currentDate);
  const originalDay = next.getUTCDate();

  switch (frequency) {
    case 'daily':
      next.setUTCDate(next.getUTCDate() + 1);
      break;
    case 'weekly':
      next.setUTCDate(next.getUTCDate() + 7);
      break;
    case 'monthly': {
      next.setUTCDate(1);
      next.setUTCMonth(next.getUTCMonth() + 1);
      const daysInTargetMonth = new Date(
        Date.UTC(next.getUTCFullYear(), next.getUTCMonth() + 1, 0)
      ).getUTCDate();
      next.setUTCDate(Math.min(originalDay, daysInTargetMonth));
      break;
    }
    case 'yearly': {
      next.setUTCDate(1);
      next.setUTCFullYear(next.getUTCFullYear() + 1);
      const daysInTargetMonth = new Date(
        Date.UTC(next.getUTCFullYear(), next.getUTCMonth() + 1, 0)
      ).getUTCDate();
      next.setUTCDate(Math.min(originalDay, daysInTargetMonth));
      break;
    }
    default:
      next.setUTCMonth(next.getUTCMonth() + 1);
  }

  return next;
};

/**
 * Process all due recurring rules for a user (idempotent via atomic nextRunDate update).
 */
const processDueRecurringForUser = async (userId, now = new Date()) => {
  const endOfToday = new Date(now);
  endOfToday.setUTCHours(23, 59, 59, 999);

  const dueRules = await RecurringTransaction.find({
    user: userId,
    isActive: true,
    nextRunDate: { $lte: endOfToday },
  });

  let createdCount = 0;

  for (const rule of dueRules) {
    let iterations = 0;
    const maxCatchUp = 24;

    while (iterations < maxCatchUp) {
      const currentDue = new Date(rule.nextRunDate);
      if (currentDue > endOfToday) break;
      if (rule.endDate && currentDue > new Date(rule.endDate)) {
        await RecurringTransaction.updateOne(
          { _id: rule._id, user: userId },
          { $set: { isActive: false } }
        );
        break;
      }

      const nextDate = computeNextRunDate(currentDue, rule.frequency);
      const stillActive = rule.endDate ? nextDate <= new Date(rule.endDate) : true;

      // Atomic compare-and-set on nextRunDate prevents duplicate generation under concurrent requests
      const updated = await RecurringTransaction.findOneAndUpdate(
        {
          _id: rule._id,
          user: userId,
          isActive: true,
          nextRunDate: currentDue,
        },
        {
          $set: {
            lastRunDate: currentDue,
            nextRunDate: nextDate,
            isActive: stillActive,
          },
        },
        { new: true }
      );

      if (!updated) break;

      await Transaction.create({
        user: userId,
        type: updated.type,
        amount: updated.amount,
        category: updated.category,
        categoryName: updated.categoryName,
        categoryIcon: updated.categoryIcon,
        categoryColor: updated.categoryColor,
        account: updated.account,
        accountName: updated.accountName,
        note: updated.note ? `${updated.title} — ${updated.note}` : updated.title,
        date: currentDue,
        isRecurring: true,
        recurringRule: updated._id,
      });

      createdCount += 1;
      rule.nextRunDate = updated.nextRunDate;
      rule.isActive = updated.isActive;
      iterations += 1;
    }
  }

  if (createdCount > 0) {
    emitUserUpdate(userId, 'transactions', 'recurring_generated', { createdCount });
  }

  return createdCount;
};

/**
 * Process due recurring rules across all users (used by background scheduler).
 */
const processAllDueRecurring = async () => {
  const now = new Date();
  const endOfToday = new Date(now);
  endOfToday.setUTCHours(23, 59, 59, 999);

  const userIds = await RecurringTransaction.distinct('user', {
    isActive: true,
    nextRunDate: { $lte: endOfToday },
  });

  let totalCreated = 0;
  for (const userId of userIds) {
    totalCreated += await processDueRecurringForUser(userId, now);
  }
  return totalCreated;
};

module.exports = {
  computeNextRunDate,
  processDueRecurringForUser,
  processAllDueRecurring,
};

