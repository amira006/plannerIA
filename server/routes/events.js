const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/eventController');
const { protect } = require('../middleware/auth');

router.use(protect);
router.route('/').get(ctrl.getEvents).post(ctrl.createEvent);
router.route('/:id').put(ctrl.updateEvent).delete(ctrl.deleteEvent);

module.exports = router;
