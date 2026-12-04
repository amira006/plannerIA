const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/userController');
const { protect } = require('../middleware/auth');

router.use(protect);
router.get('/', ctrl.getUsers);
router.get('/:id', ctrl.getUserById);

module.exports = router;
