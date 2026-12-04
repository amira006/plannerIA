const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/projectController');
const { protect } = require('../middleware/auth');

router.use(protect);
router.route('/').get(ctrl.getProjects).post(ctrl.createProject);
router.route('/:id').get(ctrl.getProject).put(ctrl.updateProject).delete(ctrl.deleteProject);
router.post('/:id/members', ctrl.addMember);
router.delete('/:id/members/:userId', ctrl.removeMember);

module.exports = router;
