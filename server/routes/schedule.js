const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/scheduleController');
const { protect } = require('../middleware/auth');

router.use(protect);
router.get('/', ctrl.getSchedule);
router.put('/slots', ctrl.saveSlots);
router.delete('/slots', ctrl.clearSlots);
router.post('/parse', ctrl.parseText);
router.post('/parse-image', ctrl.parseImage);
router.put('/settings', ctrl.updateSettings);
router.post('/generate', ctrl.generate);
router.post('/chat', ctrl.chat);

module.exports = router;