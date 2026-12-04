const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/commentController');
const { protect } = require('../middleware/auth');

router.use(protect);
router.route('/').get(ctrl.getComments).post(ctrl.createComment);
router.delete('/:id', ctrl.deleteComment);

module.exports = router;
