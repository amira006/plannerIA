// Optional demo data: node seed.js
require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('./config/db');
const User = require('./models/User');
const Project = require('./models/Project');
const Task = require('./models/Task');

const run = async () => {
  await connectDB();
  await Promise.all([User.deleteMany({}), Project.deleteMany({}), Task.deleteMany({})]);

  const alice = await User.create({ name: 'Alice Martin', email: 'alice@demo.com', password: 'password123' });
  const bob = await User.create({ name: 'Bob Dupont', email: 'bob@demo.com', password: 'password123' });

  const project = await Project.create({
    title: 'Website Redesign',
    description: 'Redesign the corporate website with a new brand identity.',
    category: 'Design', status: 'In Progress', priority: 'High',
    deadline: new Date(Date.now() + 21 * 24 * 3600 * 1000),
    color: '#6366f1', owner: alice._id,
    members: [
      { user: alice._id, role: 'Owner' },
      { user: bob._id, role: 'Member' },
    ],
  });

  const taskData = [
    { title: 'Create wireframes', status: 'Completed', priority: 'High', assignedTo: alice._id },
    { title: 'Design homepage', status: 'In Progress', priority: 'Critical', assignedTo: bob._id },
    { title: 'Set up CI/CD', status: 'Review', priority: 'Medium', assignedTo: bob._id },
    { title: 'Write content', status: 'To Do', priority: 'Low', assignedTo: alice._id },
    { title: 'Accessibility audit', status: 'To Do', priority: 'Medium', assignedTo: bob._id, dueDate: new Date(Date.now() - 2 * 24 * 3600 * 1000) },
  ];
  for (const t of taskData) {
    await Task.create({ ...t, projectId: project._id, createdBy: alice._id });
  }
  const total = taskData.length;
  const done = taskData.filter((t) => t.status === 'Completed').length;
  await Project.findByIdAndUpdate(project._id, { progress: Math.round((done / total) * 100) });

  console.log('Seed complete. Login: alice@demo.com / password123');
  await mongoose.disconnect();
  process.exit(0);
};
run().catch((e) => { console.error(e); process.exit(1); });
