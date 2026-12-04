const Task = require('../models/Task');
const Project = require('../models/Project');
const asyncHandler = require('../middleware/asyncHandler');
const { createNotification, logActivity, recalcProgress, getRole } = require('../utils/helpers');

const checkAccess = async (projectId, userId) => {
  const project = await Project.findById(projectId);
  if (!project) {
    const e = new Error('Project not found');
    e.statusCode = 404;
    throw e;
  }
  if (!getRole(project, userId)) {
    const e = new Error('Not a member of this project');
    e.statusCode = 403;
    throw e;
  }
  return project;
};

// @route GET /api/tasks?projectId=&status=&priority=&assignedTo=&q=&sort=
exports.getTasks = asyncHandler(async (req, res) => {
  const { projectId, status, priority, assignedTo, q, dueBefore, sort = '-createdAt' } = req.query;
  const filter = {};
  if (projectId) filter.projectId = projectId;
  if (status) filter.status = status;
  if (priority) filter.priority = priority;
  if (assignedTo) filter.assignedTo = assignedTo;
  if (dueBefore) filter.dueDate = { ...filter.dueDate, $lte: new Date(dueBefore) };
  if (q) filter.$text = { $search: q };

  // Only tasks from projects the user belongs to
  const myProjects = await Project.find({
    $or: [{ owner: req.user._id }, { 'members.user': req.user._id }],
  }).select('_id');
  filter.projectId = { ...filter.projectId, $in: myProjects.map((p) => p._id) };

  const allowedSorts = ['-createdAt', 'createdAt', 'dueDate', '-dueDate', 'priority', 'title'];
  const tasks = await Task.find(filter)
    .populate('assignedTo', 'name avatar')
    .populate('projectId', 'title color')
    .sort(allowedSorts.includes(sort) ? sort : '-createdAt');
  res.json({ success: true, count: tasks.length, data: tasks });
});

// @route POST /api/tasks
exports.createTask = asyncHandler(async (req, res) => {
  const { title, description, priority, dueDate, assignedTo, projectId, status, estimatedHours } = req.body;
  if (!title || !projectId) {
    return res.status(400).json({ success: false, message: 'Title and project are required' });
  }
  await checkAccess(projectId, req.user._id);
  const task = await Task.create({
    title, description, priority, dueDate, assignedTo, projectId, status, estimatedHours,
    createdBy: req.user._id,
  });
  await logActivity(req.user._id, `created task "${task.title}"`, projectId);
  if (assignedTo && assignedTo !== req.user._id.toString()) {
    await createNotification(assignedTo, `${req.user.name} assigned you the task "${task.title}"`, 'task_assigned', `/projects/${projectId}`);
  }
  res.status(201).json({ success: true, data: task });
});

// @route PUT /api/tasks/:id  (status change triggers progress recalc + notifications)
exports.updateTask = asyncHandler(async (req, res) => {
  const task = await Task.findById(req.params.id);
  if (!task) return res.status(404).json({ success: false, message: 'Task not found' });
  await checkAccess(task.projectId, req.user._id);

  const oldStatus = task.status;
  ['title', 'description', 'status', 'priority', 'dueDate', 'assignedTo'].forEach((f) => {
    if (req.body[f] !== undefined) task[f] = req.body[f];
  });
  await task.save();

  if (oldStatus !== task.status) {
    await logActivity(req.user._id, `moved task "${task.title}" from ${oldStatus} to ${task.status}`, task.projectId);
    if (task.status === 'Completed' && task.createdBy.toString() !== req.user._id.toString()) {
      await createNotification(task.createdBy, `Task "${task.title}" was completed by ${req.user.name}`, 'task_completed', `/projects/${task.projectId}`);
    }
  }
  if (req.body.assignedTo && req.body.assignedTo !== req.user._id.toString()) {
    await createNotification(req.body.assignedTo, `${req.user.name} assigned you the task "${task.title}"`, 'task_assigned', `/projects/${task.projectId}`);
  }
  await recalcProgress(task.projectId);
  res.json({ success: true, data: task });
});

// @route DELETE /api/tasks/:id
exports.deleteTask = asyncHandler(async (req, res) => {
  const task = await Task.findById(req.params.id);
  if (!task) return res.status(404).json({ success: false, message: 'Task not found' });
  await checkAccess(task.projectId, req.user._id);
  await task.deleteOne();
  await logActivity(req.user._id, `deleted task "${task.title}"`, task.projectId);
  await recalcProgress(task.projectId);
  res.json({ success: true, message: 'Task deleted' });
});