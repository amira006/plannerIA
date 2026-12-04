const Comment = require('../models/Comment');
const Project = require('../models/Project');
const Task = require('../models/Task');
const asyncHandler = require('../middleware/asyncHandler');
const { createNotification } = require('../utils/helpers');

// @route GET /api/comments?project=&task=
exports.getComments = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.project) filter.project = req.query.project;
  if (req.query.task) filter.task = req.query.task;
  const comments = await Comment.find(filter).populate('author', 'name avatar').sort('-createdAt');
  res.json({ success: true, count: comments.length, data: comments });
});

// @route POST /api/comments  { content, project, task }
exports.createComment = asyncHandler(async (req, res) => {
  const { content, project, task } = req.body;
  if (!content || (!project && !task)) {
    return res.status(400).json({ success: false, message: 'Content and a project or task are required' });
  }
  const comment = await Comment.create({ content, author: req.user._id, project, task });

  // Notify relevant people
  if (task) {
    const t = await Task.findById(task);
    if (t && t.assignedTo && t.assignedTo.toString() !== req.user._id.toString()) {
      await createNotification(t.assignedTo, `${req.user.name} commented on your task "${t.title}"`, 'comment', `/projects/${t.projectId}`);
    }
  } else if (project) {
    const p = await Project.findById(project).populate('members.user', '_id');
    for (const m of p.members) {
      if (m.user._id.toString() !== req.user._id.toString()) {
        await createNotification(m.user._id, `${req.user.name} commented on project "${p.title}"`, 'comment', `/projects/${p._id}`);
      }
    }
  }
  const populated = await comment.populate('author', 'name avatar');
  res.status(201).json({ success: true, data: populated });
});

// @route DELETE /api/comments/:id
exports.deleteComment = asyncHandler(async (req, res) => {
  const comment = await Comment.findById(req.params.id);
  if (!comment) return res.status(404).json({ success: false, message: 'Comment not found' });
  if (comment.author.toString() !== req.user._id.toString()) {
    return res.status(403).json({ success: false, message: 'You can only delete your own comments' });
  }
  await comment.deleteOne();
  res.json({ success: true, message: 'Comment deleted' });
});
