const Project = require('../models/Project');
const Task = require('../models/Task');
const Activity = require('../models/Activity');
const Comment = require('../models/Comment');
const asyncHandler = require('../middleware/asyncHandler');
const { createNotification, logActivity, getRole } = require('../utils/helpers');

const membershipFilter = (userId) => ({
  $or: [{ owner: userId }, { 'members.user': userId }],
});

// @route GET /api/projects?q=&status=&priority=&sort=
exports.getProjects = asyncHandler(async (req, res) => {
  const { q, status, priority, sort = '-createdAt' } = req.query;
  const filter = membershipFilter(req.user._id);
  if (status) filter.status = status;
  if (priority) filter.priority = priority;
  if (q) filter.$text = { $search: q };

  const allowedSorts = ['-createdAt', 'createdAt', 'deadline', '-deadline', 'priority', 'title'];
  const sortBy = allowedSorts.includes(sort) ? sort : '-createdAt';

  const projects = await Project.find(filter).populate('owner', 'name email avatar').sort(sortBy);
  res.json({ success: true, count: projects.length, data: projects });
});

// @route POST /api/projects
exports.createProject = asyncHandler(async (req, res) => {
  const { title, description, category, status, priority, startDate, deadline, color } = req.body;
  if (!title) return res.status(400).json({ success: false, message: 'Title is required' });
  const project = await Project.create({
    title, description, category, status, priority, startDate, deadline, color,
    owner: req.user._id,
    members: [{ user: req.user._id, role: 'Owner' }],
  });
  await logActivity(req.user._id, `created project "${project.title}"`, project._id);
  res.status(201).json({ success: true, data: project });
});

const loadProject = async (id) => {
  const project = await Project.findById(id).populate('owner', 'name email avatar').populate('members.user', 'name email avatar');
  if (!project) {
    const e = new Error('Project not found');
    e.statusCode = 404;
    throw e;
  }
  return project;
};

// @route GET /api/projects/:id  (details + task stats + activity)
exports.getProject = asyncHandler(async (req, res) => {
  const project = await loadProject(req.params.id);
  if (!getRole(project, req.user._id)) {
    return res.status(403).json({ success: false, message: 'Not a member of this project' });
  }
  const tasks = await Task.find({ projectId: project._id }).populate('assignedTo', 'name avatar');
  const now = new Date();
  const stats = {
    total: tasks.length,
    completed: tasks.filter((t) => t.status === 'Completed').length,
    pending: tasks.filter((t) => t.status !== 'Completed').length,
    overdue: tasks.filter((t) => t.dueDate && t.dueDate < now && t.status !== 'Completed').length,
    byStatus: ['To Do', 'In Progress', 'Review', 'Completed'].map((s) => ({
      status: s, count: tasks.filter((t) => t.status === s).length,
    })),
  };
  const activity = await Activity.find({ project: project._id })
    .populate('user', 'name avatar').sort('-createdAt').limit(30);
  const comments = await Comment.find({ project: project._id })
    .populate('author', 'name avatar').sort('-createdAt').limit(50);
  res.json({ success: true, data: { project, tasks, stats, activity, comments } });
});

// @route PUT /api/projects/:id
exports.updateProject = asyncHandler(async (req, res) => {
  const project = await loadProject(req.params.id);
  const role = getRole(project, req.user._id);
  if (!role || role === 'Member') {
    return res.status(403).json({ success: false, message: 'Only Owner or Manager can edit this project' });
  }
  const fields = ['title', 'description', 'category', 'status', 'priority', 'startDate', 'deadline', 'color'];
  fields.forEach((f) => { if (req.body[f] !== undefined) project[f] = req.body[f]; });
  if (req.body.status === 'Completed') project.progress = 100;
  await project.save();
  await logActivity(req.user._id, `updated project "${project.title}"`, project._id);
  res.json({ success: true, data: project });
});

// @route DELETE /api/projects/:id
exports.deleteProject = asyncHandler(async (req, res) => {
  const project = await loadProject(req.params.id);
  if (project.owner.toString() !== req.user._id.toString()) {
    return res.status(403).json({ success: false, message: 'Only the Owner can delete this project' });
  }
  await Task.deleteMany({ projectId: project._id });
  await Comment.deleteMany({ project: project._id });
  await Activity.deleteMany({ project: project._id });
  await project.deleteOne();
  res.json({ success: true, message: 'Project deleted' });
});

// @route POST /api/projects/:id/members  { email, role }
exports.addMember = asyncHandler(async (req, res) => {
  const project = await loadProject(req.params.id);
  const role = getRole(project, req.user._id);
  if (!role || role === 'Member') {
    return res.status(403).json({ success: false, message: 'Only Owner or Manager can add members' });
  }
  const User = require('../models/User');
  const user = await User.findOne({ email: req.body.email?.toLowerCase() });
  if (!user) return res.status(404).json({ success: false, message: 'No user with that email' });
  if (getRole(project, user._id)) {
    return res.status(409).json({ success: false, message: 'User is already a member' });
  }
  project.members.push({ user: user._id, role: req.body.role || 'Member' });
  await project.save();
  await createNotification(user._id, `${req.user.name} added you to project "${project.title}"`, 'project', `/projects/${project._id}`);
  await logActivity(req.user._id, `added ${user.name} to the project`, project._id);
  res.status(201).json({ success: true, data: project });
});

// @route DELETE /api/projects/:id/members/:userId
exports.removeMember = asyncHandler(async (req, res) => {
  const project = await loadProject(req.params.id);
  const myRole = getRole(project, req.user._id);
  const targetRole = getRole(project, req.params.userId);
  if (!myRole || (myRole === 'Member' && req.user._id.toString() !== req.params.userId)) {
    return res.status(403).json({ success: false, message: 'Not allowed' });
  }
  if (targetRole === 'Owner') {
    return res.status(400).json({ success: false, message: 'Cannot remove the Owner' });
  }
  project.members = project.members.filter((m) => m.user.toString() !== req.params.userId);
  await project.save();
  await logActivity(req.user._id, `removed a member from the project`, project._id);
  res.json({ success: true, data: project });
});
