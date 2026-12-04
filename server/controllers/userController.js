const User = require('../models/User');
const asyncHandler = require('../middleware/asyncHandler');

// @route GET /api/users?q=   (for team search / assignment)
exports.getUsers = asyncHandler(async (req, res) => {
  const q = (req.query.q || '').trim();
  const filter = q ? { $or: [{ name: new RegExp(q, 'i') }, { email: new RegExp(q, 'i') }] } : {};
  const users = await User.find(filter).select('name email avatar').limit(20);
  res.json({ success: true, count: users.length, data: users });
});

// @route GET /api/users/:id
exports.getUserById = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id).select('name email avatar createdAt');
  if (!user) return res.status(404).json({ success: false, message: 'User not found' });
  res.json({ success: true, data: user });
});
