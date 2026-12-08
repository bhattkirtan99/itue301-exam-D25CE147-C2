module.exports = (error, req, res, next) => {
  if (res.headersSent) return next(error);
  if (error.name === 'ValidationError') {
    const errors = Object.values(error.errors).map(field =>
      field.path === 'email' ? 'Provide a valid email address' : field.message);
    return res.status(400).json({ success: false, message: 'Validation failed', errors });
  }
  if (error.code === 11000) {
    const message = error.keyPattern?.email ? 'Email already registered' : 'A unique value already exists';
    return res.status(409).json({ success: false, message });
  }
  if (error.name === 'CastError') {
    return res.status(400).json({ success: false, message: 'Invalid database ID' });
  }
  if (error.status === 400) {
    return res.status(400).json({ success: false, message: 'Invalid request body' });
  }
  if (error.status === 413) {
    return res.status(413).json({ success: false, message: 'Request body is too large' });
  }
  console.error('[API]', error.name);
  res.status(500).json({ success: false, message: 'Internal server error' });
};
