module.exports = (err, req, res, next) => {
  console.error(err);
  if (err.name === 'ValidationError') {
    const messages = Object.values(err.errors).map((e) => e.message);
    return res.status(400).json({ success: false, message: messages.join(', ') });
  }
  if (err.code === 11000) {
    return res.status(409).json({ success: false, message: 'Duplicate field value (email already used)' });
  }
  if (err.name === 'CastError') {
    return res.status(400).json({ success: false, message: 'Invalid ID format' });
  }
  const status = err.statusCode || 500;
  res.status(status).json({ success: false, message: err.message || 'Server error' });
};
