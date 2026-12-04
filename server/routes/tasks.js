const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/taskController');
const { protect } = require('../middleware/auth');

router.use(protect);
router.route('/').get(ctrl.getTasks).post(ctrl.createTask);
router.route('/:id').put(ctrl.updateTask).delete(ctrl.deleteTask);

module.exports = router;
