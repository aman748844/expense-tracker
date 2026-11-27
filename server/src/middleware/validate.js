const { AppError } = require('../utils/errors');

/**
 * Validates req.body, req.query, and/or req.params using Zod schemas
 * and stores parsed, sanitized values in req.validated.
 */
const validate = ({ body, query, params } = {}) => (req, _res, next) => {
  req.validated = req.validated || {};

  if (body) {
    const result = body.safeParse(req.body);
    if (!result.success) {
      const details = result.error.issues.map((issue) => ({
        field: issue.path.join('.'),
        message: issue.message,
      }));
      return next(new AppError(details[0]?.message || 'Invalid request body', 400, details));
    }
    req.validated.body = result.data;
  }

  if (query) {
    const result = query.safeParse(req.query);
    if (!result.success) {
      const details = result.error.issues.map((issue) => ({
        field: issue.path.join('.'),
        message: issue.message,
      }));
      return next(new AppError(details[0]?.message || 'Invalid query parameters', 400, details));
    }
    req.validated.query = result.data;
  }

  if (params) {
    const result = params.safeParse(req.params);
    if (!result.success) {
      const details = result.error.issues.map((issue) => ({
        field: issue.path.join('.'),
        message: issue.message,
      }));
      return next(new AppError(details[0]?.message || 'Invalid route parameters', 400, details));
    }
    req.validated.params = result.data;
  }

  return next();
};

module.exports = { validate };

