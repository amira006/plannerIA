const Notification = require('../models/Notification');
const Activity = require('../models/Activity');
const Task = require('../models/Task');
const Project = require('../models/Project');

const createNotification = async (userId, message, type = 'project', link = '') => {
  if (!userId) return;
  try {
    await Notification.create({ user: userId, message, type, link });
  } catch (e) {
    console.error('Notification error:', e.message);
  }
};

const logActivity = async (userId, action, projectId = null, details = '') => {
  try {
    await Activity.create({ user: userId, action, project: projectId, details });
  } catch (e) {
    console.error('Activity error:', e.message);
  }
};

// Recalculate project progress = % of completed tasks
const recalcProgress = async (projectId) => {
  const tasks = await Task.find({ projectId });
  const done = tasks.filter((t) => t.status === 'Completed').length;
  const progress = tasks.length ? Math.round((done / tasks.length) * 100) : 0;
  await Project.findByIdAndUpdate(projectId, { progress });
};

// Check whether a user belongs to a project; returns their role or null
const getRole = (project, userId) => {
  if (project.owner.toString() === userId.toString()) return 'Owner';
  const m = project.members.find((m) => m.user.toString() === userId.toString());
  return m ? m.role : null;
};

module.exports = { createNotification, logActivity, recalcProgress, getRole };
