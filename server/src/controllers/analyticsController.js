const { asyncHandler } = require('../utils/errors');
const { getAnalytics } = require('../services/analyticsService');

const ALLOWED_RANGES = new Set(['week', 'month', '3months', 'year']);

const getAnalyticsOverview = asyncHandler(async (req, res) => {
  const requestedRange = req.query.range;
  const range = ALLOWED_RANGES.has(requestedRange) ? requestedRange : 'month';

  const data = await getAnalytics(req.user._id, range);
  res.status(200).json({
    success: true,
    data,
  });
});

module.exports = {
  getAnalyticsOverview,
};

