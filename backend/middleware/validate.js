const validate = (schema) => (req, res, next) => {
  const result = schema.safeParse(req.body);
  if (!result.success) {
    return next(result.error);
  }
  // Standardize the body by stripping unknown fields
  req.body = result.data;
  next();
};

module.exports = validate;
