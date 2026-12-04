const Project = require('../models/Project');
const Task = require('../models/Task');
const asyncHandler = require('../middleware/asyncHandler');

// @route GET /api/dashboard/stats
exports.getStats = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const projects = await Project.find({
    $or: [{ owner: userId }, { 'members.user': userId }],
  });
  const projectIds = projects.map((p) => p._id);

  const tasks = await Task.find({ projectId: { $in: projectIds } })
    .populate('assignedTo', 'name avatar')
    .populate('projectId', 'title color');

  const now = new Date();
  const weekAgo = new Date(now.getTime() - 7 * 24 * 3600 * 1000);
  const completedThisWeek = tasks.filter(
    (t) => t.status === 'Completed' && t.updatedAt >= weekAgo
  ).length;

  const byStatus = ['Planning', 'In Progress', 'On Hold', 'Completed', 'Cancelled'].map((s) => ({
    name: s, value: projects.filter((p) => p.status === s).length,
  }));
  const tasksByStatus = ['To Do', 'In Progress', 'Review', 'Completed'].map((s) => ({
    name: s, value: tasks.filter((t) => t.status === s).length,
  }));
  const tasksByPriority = ['Low', 'Medium', 'High', 'Critical'].map((p) => ({
    name: p, value: tasks.filter((t) => t.priority === p).length,
  }));

  // Weekly productivity: tasks completed per day, last 7 days
  const weekly = [];
  for (let i = 6; i >= 0; i--) {
    const day = new Date(now.getTime() - i * 24 * 3600 * 1000);
    const dayStart = new Date(day.getFullYear(), day.getMonth(), day.getDate());
    const dayEnd = new Date(dayStart.getTime() + 24 * 3600 * 1000);
    weekly.push({
      day: dayStart.toLocaleDateString('en', { weekday: 'short' }),
      completed: tasks.filter((t) => t.status === 'Completed' && t.updatedAt >= dayStart && t.updatedAt < dayEnd).length,
    });
  }

  const overdueTasks = tasks
    .filter((t) => t.dueDate && t.dueDate < now && t.status !== 'Completed')
    .sort((a, b) => a.dueDate - b.dueDate);

  const upcoming = projects
    .filter((p) => p.deadline && p.status !== 'Completed' && p.status !== 'Cancelled')
    .sort((a, b) => a.deadline - b.deadline)
    .slice(0, 5);

  const overallProgress = projects.length
    ? Math.round(projects.reduce((sum, p) => sum + (p.progress || 0), 0) / projects.length)
    : 0;

  res.json({
    success: true,
    data: {
      totalProjects: projects.length,
      activeProjects: projects.filter((p) => p.status === 'In Progress').length,
      completedProjects: projects.filter((p) => p.status === 'Completed').length,
      overdueCount: overdueTasks.length,
      completedThisWeek,
      overallProgress,
      byStatus, tasksByStatus, tasksByPriority, weekly,
      recentProjects: [...projects].sort((a, b) => b.createdAt - a.createdAt).slice(0, 5),
      recentTasks: [...tasks].sort((a, b) => b.createdAt - a.createdAt).slice(0, 6),
      overdueTasks: overdueTasks.slice(0, 6),
      upcomingDeadlines: upcoming,
    },
  });
});
