const Event = require('../models/Event');
const asyncHandler = require('../middleware/asyncHandler');

// @route GET /api/events?month=YYYY-MM
exports.getEvents = asyncHandler(async (req, res) => {
  const filter = { user: req.user._id };
  if (req.query.month) {
    const [y, m] = req.query.month.split('-').map(Number);
    const start = new Date(y, m - 1, 1);
    const end = new Date(y, m, 1);
    filter.date = { $gte: start, $lt: end };
  }
  const events = await Event.find(filter).populate('project', 'title color').sort('date');
  res.json({ success: true, count: events.length, data: events });
});

// @route POST /api/events
exports.createEvent = asyncHandler(async (req, res) => {
  const { title, description, date, type, project } = req.body;
  if (!title || !date) return res.status(400).json({ success: false, message: 'Title and date are required' });
  const event = await Event.create({ title, description, date, type: type || 'Personal', project, user: req.user._id });
  res.status(201).json({ success: true, data: event });
});

// @route PUT /api/events/:id
exports.updateEvent = asyncHandler(async (req, res) => {
  const event = await Event.findOne({ _id: req.params.id, user: req.user._id });
  if (!event) return res.status(404).json({ success: false, message: 'Event not found' });
  ['title', 'description', 'date', 'type', 'project'].forEach((f) => {
    if (req.body[f] !== undefined) event[f] = req.body[f];
  });
  await event.save();
  res.json({ success: true, data: event });
});

// @route DELETE /api/events/:id
exports.deleteEvent = asyncHandler(async (req, res) => {
  const event = await Event.findOneAndDelete({ _id: req.params.id, user: req.user._id });
  if (!event) return res.status(404).json({ success: false, message: 'Event not found' });
  res.json({ success: true, message: 'Event deleted' });
});
